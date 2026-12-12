import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { MAX_PDF_BYTES } from './document-rules';
const idSchema = z.object({ id: z.string().uuid() });
export const getWorkspace = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const [documents, versions, conversations, profile] = await Promise.all([
    context.supabase.from('documents').select('*').order('created_at', { ascending: false }),
    context.supabase.from('document_versions').select('*').order('created_at', { ascending: false }),
    context.supabase.from('conversations').select('*').order('created_at', { ascending: false }),
    context.supabase.from('profiles').select('display_name').eq('id', context.userId).maybeSingle(),
  ]);
  if (documents.error || versions.error || conversations.error || profile.error) throw new Error('Your workspace could not be loaded. Please refresh.');
  return { documents: documents.data ?? [], versions: versions.data ?? [], conversations: conversations.data ?? [], displayName: profile.data?.display_name ?? '' };
});
export const beginUpload = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ name: z.string().min(1).max(200), size: z.number().int().positive().max(MAX_PDF_BYTES), documentId: z.string().uuid().optional() })).handler(async ({ context, data }) => {
  if (!data.name.toLowerCase().endsWith('.pdf')) throw new Error('Only PDF files are supported.');
  let documentId = data.documentId;
  if (documentId) {
    const owned = await context.supabase.from('documents').select('id').eq('id', documentId).eq('user_id', context.userId).eq('deleting', false).single();
    if (owned.error) throw new Error('Document unavailable.');
  } else {
    const created = await context.supabase.from('documents').insert({ user_id: context.userId, name: data.name }).select('id').single();
    if (created.error || !created.data) throw new Error('Could not create document.');
    documentId = created.data.id;
  }
  const versionId = crypto.randomUUID();
  const path = `${context.userId}/${documentId}/${versionId}.pdf`;
  const version = await context.supabase.from('document_versions').insert({ id: versionId, document_id: documentId, storage_path: path, size_bytes: data.size });
  if (version.error) throw new Error('Could not prepare upload.');
  return { documentId, versionId, path };
});
export const failUpload = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(idSchema).handler(async ({ context, data }) => {
  await context.supabase.from('document_versions').update({ status: 'failed', error: 'File upload failed. Please upload again.' }).eq('id', data.id).eq('status', 'processing');
  return { ok: true };
});
export const processDocument = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(idSchema).handler(async ({ context, data }) => {
  const { data: version, error } = await context.supabase.from('document_versions').select('*').eq('id', data.id).single();
  if (error || !version) throw new Error('Document unavailable.');
  if (version.status !== 'processing') throw new Error('This version has already been processed.');
  const { parsePdf } = await import('./pdf.server');
  const { embedTexts, safeFailure } = await import('./ai.server');
  try {
    const stored = await context.supabase.storage.from('documents').download(version.storage_path);
    if (stored.error || !stored.data) throw new Error('The uploaded PDF could not be read.');
    const file = new File([stored.data], 'document.pdf', { type: 'application/pdf' });
    const { chunks, totalPages } = await parsePdf(file);
    for (let offset = 0; offset < chunks.length; offset += 16) {
      const batch = chunks.slice(offset, offset + 16);
      const embeddings = await embedTexts(batch.map(chunk => chunk.content));
      const rows = batch.map((chunk, index) => {
        const embedding = embeddings[index];
        if (!embedding) throw new Error('Missing embedding.');
        return { ...chunk, embedding, version_id: version.id, document_id: version.document_id };
      });
      const inserted = await context.supabase.from('document_chunks').insert(rows);
      if (inserted.error) throw new Error('Could not save searchable document content.');
    }
    const updated = await context.supabase.from('document_versions').update({ page_count: totalPages }).eq('id', version.id);
    if (updated.error) throw new Error('Could not save document details.');
    const activated = await context.supabase.rpc('activate_version', { target_document: version.document_id, target_version: version.id });
    if (activated.error) throw new Error('Could not activate this version. The previous version is unchanged.');
    return { ok: true, error: null };
  } catch (failure) {
    const message = failure instanceof Error && /Scanned|500 pages|too much text|valid PDF|20 MB/.test(failure.message) ? failure.message : safeFailure(failure, 'Document processing failed. Please upload the PDF again.');
    await context.supabase.from('document_chunks').delete().eq('version_id', version.id);
    await context.supabase.from('document_versions').update({ status: 'failed', error: message }).eq('id', version.id);
    return { ok: false, error: message };
  }
});
export const deleteDocument = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(idSchema).handler(async ({ context, data }) => {
  const owned = await context.supabase.from('documents').update({ deleting: true }).eq('id', data.id).eq('user_id', context.userId).select('id').single();
  if (owned.error) throw new Error('Document unavailable.');
  const versions = await context.supabase.from('document_versions').select('storage_path').eq('document_id', data.id);
  if (versions.error) throw new Error('Could not read document files. Try deletion again.');
  const paths = (versions.data ?? []).map(v => v.storage_path);
  if (paths.length) {
    const removed = await context.supabase.storage.from('documents').remove(paths);
    if (removed.error) throw new Error('File deletion failed. The document is excluded from search; try deletion again.');
  }
  const removed = await context.supabase.from('documents').delete().eq('id', data.id);
  if (removed.error) throw new Error('Could not finish deletion. Try again.');
  // Historical answers containing this document must not retain deleted content.
  const history = await context.supabase.from('conversations').select('id').eq('user_id', context.userId);
  for (const conversation of history.data ?? []) {
    const messages = await context.supabase.from('messages').select('id,citations').eq('conversation_id', conversation.id);
    const ids = (messages.data ?? []).filter(m => JSON.stringify(m.citations).includes(data.id)).map(m => m.id);
    if (ids.length) {
      const scrubbed = await context.supabase.from('messages').update({ content: 'This answer was removed because a source document was deleted.', citations: [] }).in('id', ids);
      if (scrubbed.error) throw new Error('The document is deleted, but answer cleanup failed.');
    }
  }
  return { ok: true };
});
export const getSourceUrl = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(idSchema).handler(async ({ context, data }) => {
  const version = await context.supabase.from('document_versions').select('storage_path').eq('id', data.id).single();
  if (version.error || !version.data) throw new Error('Source unavailable.');
  const signed = await context.supabase.storage.from('documents').createSignedUrl(version.data.storage_path, 60);
  if (signed.error || !signed.data) throw new Error('Could not open PDF.');
  return { url: signed.data.signedUrl };
});
