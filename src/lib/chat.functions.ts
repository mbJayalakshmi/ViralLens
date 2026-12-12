import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { answerMessages } from './chat-messages';
export const getMessages = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  const result = await context.supabase.from('messages').select('*').eq('conversation_id', data.id).order('created_at');
  if (result.error) throw new Error('Could not load this conversation.');
  return result.data ?? [];
});
export const askQuestion = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ question: z.string().trim().min(1).max(2000), documentIds: z.array(z.string().uuid()).max(50), conversationId: z.string().uuid().optional() })).handler(async ({ context, data }) => {
  const { embedTexts, answerQuestion, safeFailure } = await import('./ai.server');
  let conversationId = data.conversationId;
  if (conversationId) {
    const owned = await context.supabase.from('conversations').select('id').eq('id', conversationId).eq('user_id', context.userId).single();
    if (owned.error) throw new Error('Conversation unavailable.');
  } else {
    const created = await context.supabase.from('conversations').insert({ user_id: context.userId, title: data.question.slice(0, 70), document_ids: data.documentIds }).select('id').single();
    if (created.error || !created.data) throw new Error('Could not start conversation.');
    conversationId = created.data.id;
  }
  try {
    const history = await context.supabase.from('messages').select('role,content').eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(6);
    if (history.error) throw new Error('Could not read conversation.');
    const previous = (history.data ?? []).reverse();
    const retrievalQuery = previous.length ? `${previous.filter(m => m.role === 'user').map(m => m.content).join('\n')}\n${data.question}` : data.question;
    const embedding = (await embedTexts([retrievalQuery]))[0];
    if (!embedding) throw new Error('No question embedding.');
    const matches = await context.supabase.rpc('match_chunks', { query_embedding: embedding, selected_ids: data.documentIds });
    if (matches.error) throw new Error('Could not search documents.');
    const sources = (matches.data ?? []).map(m => ({ id: m.id, document_id: m.document_id, version_id: m.version_id, name: m.name, page: m.page, content: m.content }));
    const result = await answerQuestion(data.question, sources, previous);
    // Recheck after inference: deletion or replacement during a question invalidates its evidence.
    const current = await context.supabase.from('documents').select('id,active_version_id,deleting').in('id', sources.map(s => s.document_id));
    if (sources.some(s => !current.data?.some(d => d.id === s.document_id && d.active_version_id === s.version_id && !d.deleting))) throw new Error('A source changed while answering. Please ask again.');
    const saved = await context.supabase.from('messages').insert(answerMessages(conversationId, data.question, result.answer, result.citations));
    if (saved.error) {
      console.error('Answer persistence failed', { code: saved.error.code, message: saved.error.message });
      throw new Error('Could not save the answer.');
    }
    return { conversationId, error: null };
  } catch (error) {
    return { conversationId, error: safeFailure(error, error instanceof Error && error.message.startsWith('A source changed') ? error.message : 'Could not answer your question. Please try again later.') };
  }
});
