import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowRight, ArrowUp, Check, ChevronDown, FileText, FolderOpen, LayoutDashboard, Loader2, LogOut, MessageSquare, Plus, Search, ShieldCheck, Sparkles, Trash2, Upload, X, RefreshCw, PanelLeftClose } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Brand } from './brand';
import { supabase } from '@/integrations/supabase/client';
import { beginUpload, deleteDocument, failUpload, getSourceUrl, getWorkspace, processDocument } from '@/lib/documents.functions';
import { askQuestion, getMessages } from '@/lib/chat.functions';
import { validatePdf, type Citation } from '@/lib/document-rules';
import type { Tables } from '@/integrations/supabase/types';
const EMPTY = { documents: [], versions: [], conversations: [], displayName: '' };
type WorkspaceData = Awaited<ReturnType<typeof getWorkspace>>;
export function SignedInWorkspace({ email }: { email: string }) {
  const { data } = useSuspenseQuery({ queryKey: ['workspace'], queryFn: () => getWorkspace() });
  return <Workspace data={data} email={email} />;
}
export function Workspace({ data = EMPTY, email }: { data?: WorkspaceData; email?: string }) {
  const cache = useQueryClient();
  const [view, setView] = useState<'overview' | 'documents' | 'chat'>('overview');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [messages, setMessages] = useState<Tables<'messages'>[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Tables<'documents'> | null>(null);
  const [menu, setMenu] = useState(false);
  const [source, setSource] = useState<Citation | null>(null);
  const [replacing, setReplacing] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const begin = useServerFn(beginUpload), process = useServerFn(processDocument), remove = useServerFn(deleteDocument), fail = useServerFn(failUpload), ask = useServerFn(askQuestion), loadMessages = useServerFn(getMessages), sourceUrl = useServerFn(getSourceUrl);
  const ready = data.documents.filter(d => d.active_version_id && !d.deleting);
  const filtered = data.documents.filter(d => d.name.toLowerCase().includes(search.toLowerCase()));
  const refresh = () => cache.invalidateQueries({ queryKey: ['workspace'] });
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, busy]);
  function uploadClick(id?: string) { if (!email) { setError('Sign in to upload your documents.'); return; } setReplacing(id); fileInput.current?.click(); }
  async function upload(files: FileList | null) {
    if (!files || !email) return;
    setError('');
    for (const file of Array.from(files)) {
      let versionId: string | undefined;
      try {
        validatePdf(file.name, file.size, new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()));
        setUploading(`Uploading ${file.name}…`);
        const info = await begin({ data: { name: file.name, size: file.size, ...(replacing ? { documentId: replacing } : {}) } });
        versionId = info.versionId;
        const stored = await supabase.storage.from('documents').upload(info.path, file, { contentType: 'application/pdf', upsert: false });
        if (stored.error) throw new Error('PDF upload failed. Please try again.');
        await refresh();
        setUploading(`Reading pages and indexing ${file.name}…`);
        const result = await process({ data: { id: info.versionId } });
        if (!result.ok) setError(result.error ?? 'Processing failed.');
      } catch (e) { if (versionId) await fail({ data: { id: versionId } }); setError(e instanceof Error ? e.message : 'Upload failed.'); }
      await refresh();
    }
    setUploading(''); setReplacing(undefined); if (fileInput.current) fileInput.current.value = '';
  }
  async function openConversation(id: string) {
    setError(''); setView('chat'); setConversationId(id);
    const conversation = data.conversations.find(c => c.id === id);
    setSelected(conversation?.document_ids.filter(docId => ready.some(d => d.id === docId)) ?? []);
    try { setMessages(await loadMessages({ data: { id } })); } catch { setError('Could not load conversation.'); }
  }
  function newChat() { setView('chat'); setConversationId(undefined); setMessages([]); setQuestion(''); setError(''); }
  async function send(text = question) {
    if (!text.trim() || busy) return;
    if (!email) { setError('Sign in and upload a PDF to start chatting.'); return; }
    if (!ready.length) { setError('Upload a PDF first.'); return; }
    setBusy(true); setError('');
    try {
      const result = await ask({ data: { question: text, documentIds: selected, ...(conversationId ? { conversationId } : {}) } });
      setConversationId(result.conversationId);
      if (result.error) setError(result.error);
      else { setMessages(await loadMessages({ data: { id: result.conversationId } })); setQuestion(''); }
      await refresh();
    } catch { setError('The question could not be sent. Please try again.'); }
    finally { setBusy(false); }
  }
  async function download(version: string, page = 1) {
    try { const result = await sourceUrl({ data: { id: version } }); window.open(`${result.url}#page=${page}`, '_blank', 'noopener,noreferrer'); } catch { setError('This source is no longer available.'); }
  }
  return <div className="app-shell">
    <aside className={`sidebar ${menu ? 'sidebar-open' : ''}`}>
      <Link to="/" className="brand-link"><Brand /></Link>
      <div className="workspace-label"><span className="workspace-avatar">P</span><div>Personal workspace<small>Your private knowledge</small></div><ChevronDown size={15}/></div>
      <div className="nav-label">WORKSPACE</div>
      <nav><Button variant="ghost" className={`nav-item ${view === 'overview' ? 'active' : ''}`} onClick={() => { setView('overview'); setMenu(false); }}><LayoutDashboard/>Overview</Button><Button variant="ghost" className={`nav-item ${view === 'documents' ? 'active' : ''}`} onClick={() => { setView('documents'); setMenu(false); }}><FolderOpen/>My documents<span className="nav-count">{data.documents.length}</span></Button><Button variant="ghost" className={`nav-item ${view === 'chat' ? 'active' : ''}`} onClick={() => { setView('chat'); setMenu(false); }}><MessageSquare/>Chat with documents</Button></nav>
      <div className="recent-label"><span>RECENT CHATS</span><Button variant="ghost" size="icon" title="New conversation" onClick={newChat}><Plus/></Button></div>
      <div className="sidebar-chats">{data.conversations.slice(0, 6).map(c => <Button key={c.id} variant="ghost" className="recent-chat" onClick={() => openConversation(c.id)}><MessageSquare/><span>{c.title}</span></Button>)}{!data.conversations.length && <span className="subtle-small">Your conversations appear here.</span>}</div>
      <div className="sidebar-bottom"><div className="privacy-note"><ShieldCheck size={18}/><span>Private by design<small>Only you can access your documents.</small></span></div>{email ? <div className="account"><span className="account-avatar">{(data.displayName || email).slice(0, 1).toUpperCase()}</span><span>{data.displayName || 'My account'}<small>{email}</small></span><Button variant="ghost" size="icon" title="Sign out" onClick={async () => { await supabase.auth.signOut(); cache.clear(); }}><LogOut/></Button></div> : <Button asChild variant="outline" className="account-signin"><Link to="/auth">Sign in to your workspace<ArrowRight/></Link></Button>}</div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumbs"><Button className="mobile-menu" variant="ghost" size="icon" title="Toggle navigation" onClick={() => setMenu(!menu)}><PanelLeftClose/></Button><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{view === 'overview' ? 'Overview' : view === 'documents' ? 'My documents' : 'Chat with documents'}</strong></div><div className="topbar-right"><span className="private-pill"><ShieldCheck size={13}/>Private workspace</span>{!email && <Button asChild size="sm"><Link to="/auth">Sign in<ArrowRight/></Link></Button>}</div></header>
      <input ref={fileInput} type="file" accept="application/pdf,.pdf" multiple={!replacing} className="hidden" onChange={e => upload(e.target.files)}/>
      {error && <div role="alert" className="error-banner"><span>{error}</span><Button variant="ghost" size="icon" title="Dismiss error" onClick={() => setError('')}><X/></Button></div>}
      {uploading && <div role="status" className="processing-banner"><Loader2 className="animate-spin" size={17}/>{uploading}</div>}
      {view !== 'chat' ? <div className="page-content">
        <div className="page-heading"><div><div className="eyebrow">YOUR KNOWLEDGE, CONNECTED</div><h1>{view === 'overview' ? `Good to see you${data.displayName ? `, ${data.displayName.split(' ')[0]}` : ''}.` : 'My documents'}</h1><p>{view === 'overview' ? 'A little less searching. A lot more understanding.' : 'Your documents. Always the latest version.'}</p></div><Button onClick={() => uploadClick()} disabled={Boolean(uploading)}><Plus/>Upload documents</Button></div>
        {view === 'overview' && <section className="intro-band"><div className="intro-copy"><span className="intro-label"><Sparkles size={15}/>FROM DOCUMENTS TO ANSWERS</span><h2>Your next answer is<br/>already in your documents.</h2><p>Bring your PDFs together. Ask a question.<br/>Get a clear answer, with the sources to back it up.</p><Button onClick={newChat} variant="outline">Start a conversation<ArrowRight/></Button></div><div className="document-scene" aria-hidden="true"><div className="scene-paper back-paper"><div className="paper-icon"><FileText/></div><div className="paper-line"/><div className="paper-line short"/><div className="paper-line"/></div><div className="scene-paper front-paper"><div className="paper-top"><span className="paper-icon"><FileText/></span><span className="paper-pdf">PDF</span></div><div className="paper-line"/><div className="paper-line"/><div className="paper-highlight"/><div className="paper-line short"/><div className="paper-line"/></div><div className="scene-answer"><span className="answer-icon"><Sparkles size={16}/></span><div>Clarity, with every question.<small><Check size={12}/> Grounded in your sources</small></div></div></div></section>}
        <section className="documents-section"><div className="section-heading"><div><h2>Your documents <span className="count-badge">{data.documents.length}</span></h2><p>A home for everything you need to know.</p></div><label className="search-box"><Search size={16}/><input aria-label="Search documents" placeholder="Search documents…" value={search} onChange={e => setSearch(e.target.value)}/></label></div>
          {!data.documents.length ? <div className="upload-drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files); }}><div className="upload-icon"><Upload size={24}/></div><h3>Your knowledge starts here</h3><p>Drop your PDFs here, or choose a file to get started.</p><Button variant="outline" onClick={() => uploadClick()} disabled={Boolean(uploading)}><Plus/>Choose documents</Button><small>PDF files · Up to 20 MB each · Multiple files welcome</small></div> : <div className="document-table"><div className="table-header"><span>DOCUMENT NAME</span><span>STATUS</span><span>ADDED</span><span/></div>{filtered.map(d => {
            const latest = data.versions.find(v => v.document_id === d.id);
            const active = data.versions.find(v => v.id === d.active_version_id);
            return <div className="document-row" key={d.id}><div className="document-name"><span className="file-icon"><FileText size={21}/></span><div><strong>{d.name}</strong><small>{active ? `${active.page_count} pages · ${(active.size_bytes / 1048576).toFixed(1)} MB · Version ${data.versions.filter(v => v.document_id === d.id && v.created_at <= active.created_at).length}` : latest ? `${(latest.size_bytes / 1048576).toFixed(1)} MB` : 'Awaiting upload'}{latest?.error && <span className="document-error">{latest.error}</span>}</small></div></div><span className={`status-pill ${d.deleting || latest?.status === 'failed' ? 'status-failed' : ''}`}>{d.deleting ? 'Deleting' : latest?.status === 'failed' ? 'Upload failed' : latest?.status === 'processing' ? <><Loader2 size={12} className="animate-spin"/>Processing</> : <><Check size={12}/>Ready</>}</span><span className="date-cell">{new Date(d.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span><div className="row-actions"><Button variant="ghost" size="icon" title="Chat with this document" disabled={!active || d.deleting} onClick={() => { newChat(); setSelected([d.id]); }}><MessageSquare/></Button><Button variant="ghost" size="icon" title="Upload a new version" disabled={Boolean(uploading)} onClick={() => uploadClick(d.id)}><RefreshCw/></Button>{active && <Button variant="ghost" size="icon" title="Open PDF" onClick={() => download(active.id)}><ArrowDownToLine/></Button>}<Button variant="ghost" size="icon" title="Delete document" onClick={() => setConfirmDelete(d)}><Trash2/></Button></div></div>;
          })}{!filtered.length && <p className="no-results">No documents match “{search}”.</p>}</div>}
        </section>
        {view === 'overview' && <section className="conversations-section"><div className="section-heading"><div><h2>Recent conversations</h2><p>Pick up where your curiosity left off.</p></div><Button variant="ghost" onClick={newChat}>New conversation<ArrowRight/></Button></div>{data.conversations.length ? <div className="conversation-grid">{data.conversations.slice(0, 3).map(c => <Button variant="outline" className="conversation-card" key={c.id} onClick={() => openConversation(c.id)}><MessageSquare/><span><strong>{c.title}</strong><small>{new Date(c.created_at).toLocaleDateString()}</small></span><ArrowRight/></Button>)}</div> : <div className="empty-conversations"><span className="empty-chat-icon"><MessageSquare size={23}/></span><div><h3>A question is a great place to start.</h3><p>Your conversations will be saved here, ready when you are.</p></div><Button variant="ghost" onClick={newChat}>Let’s chat<ArrowRight/></Button></div>}</section>}
        <footer className="workspace-footer"><span><ShieldCheck size={14}/>Your documents stay yours. Always.</span><span>Built for answers you can trust.</span></footer>
      </div> : <div className="chat-layout"><aside className="chat-documents"><div className="chat-doc-heading"><h2>Sources</h2><Button variant="ghost" size="icon" title="Upload documents" onClick={() => uploadClick()}><Plus/></Button></div><p>{selected.length ? `${selected.length} selected` : 'All ready documents'}</p><Button variant="ghost" className={`source-selection ${!selected.length ? 'selected' : ''}`} onClick={() => setSelected([])}><FolderOpen/>All documents<span>{ready.length}</span></Button>{ready.map(d => <label className="source-checkbox" key={d.id}><input type="checkbox" checked={selected.includes(d.id)} onChange={e => setSelected(e.target.checked ? [...selected, d.id] : selected.filter(id => id !== d.id))}/><FileText size={17}/><span>{d.name}</span></label>)}{!ready.length && <div className="no-sources"><FileText/><p>No ready documents yet.</p><Button variant="outline" size="sm" onClick={() => uploadClick()}><Upload/>Upload a PDF</Button></div>}<div className="source-privacy"><ShieldCheck size={16}/>Only active document versions are searched.</div></aside><section className="chat-main"><div className="chat-toolbar"><div><MessageSquare size={18}/><strong>{data.conversations.find(c => c.id === conversationId)?.title ?? 'New conversation'}</strong></div><Button variant="ghost" size="sm" onClick={newChat}><Plus/>New chat</Button></div><div className="chat-messages">{!messages.length && <div className="chat-welcome"><span className="chat-spark"><Sparkles size={30}/></span><div className="eyebrow">A CONVERSATION WITH YOUR KNOWLEDGE</div><h1>What would you like to know?</h1><p>Good questions deserve grounded answers.</p><div className="suggestions">{['Summarize the key points', 'What are the important dates?', 'What should I pay attention to?'].map(s => <Button key={s} variant="outline" onClick={() => setQuestion(s)}>{s}<ArrowRight/></Button>)}</div></div>}{messages.map(m => <div className={`message ${m.role}`} key={m.id}><span className="message-avatar">{m.role === 'assistant' ? <Sparkles size={18}/> : (data.displayName || email || 'You').slice(0, 1).toUpperCase()}</span><div className="message-body"><strong>{m.role === 'assistant' ? 'ViralLens' : 'You'}</strong><p>{m.content}</p>{m.role === 'assistant' && Array.isArray(m.citations) && m.citations.length > 0 && <div className="citations">{m.citations.map((value, i) => {
            if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value['name'] !== 'string' || typeof value['page'] !== 'number' || typeof value['id'] !== 'string' || typeof value['document_id'] !== 'string' || typeof value['version_id'] !== 'string' || typeof value['content'] !== 'string') return null;
            const citation: Citation = { name: value['name'], page: value['page'], id: value['id'], document_id: value['document_id'], version_id: value['version_id'], content: value['content'] };
            return <Button key={i} variant="outline" size="sm" onClick={() => setSource(citation)}><FileText/>{citation.name}<span>p. {citation.page}</span></Button>;
          })}</div>}</div></div>)}{busy && <div className="answering"><Loader2 size={17} className="animate-spin"/>Searching your documents and preparing a cited answer…</div>}<div ref={chatEnd}/></div><form className="composer-area" onSubmit={e => { e.preventDefault(); send(); }}><div className="composer"><textarea aria-label="Ask your documents" placeholder="Ask a question about your documents…" value={question} maxLength={2000} onChange={e => setQuestion(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}/><Button type="submit" size="icon" title="Send question" disabled={busy || !question.trim()}>{busy ? <Loader2 className="animate-spin"/> : <ArrowUp/>}</Button></div><div className="composer-note"><span><ShieldCheck size={12}/>Answers grounded in your documents</span><span>Always verify important information.</span></div></form></section></div>}
    </main>
    {confirmDelete && <div className="modal-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="delete-title" className="modal"><span className="modal-icon"><Trash2/></span><h2 id="delete-title">Delete this document?</h2><p>“{confirmDelete.name}” and every version will be permanently removed. Answers using it will be removed too.</p><div className="modal-actions"><Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={async () => { setBusy(true); try { await remove({ data: { id: confirmDelete.id } }); setSelected(selected.filter(id => id !== confirmDelete.id)); setMessages([]); setConfirmDelete(null); await refresh(); } catch(e) { setError(e instanceof Error ? e.message : 'Deletion failed.'); setConfirmDelete(null); } finally { setBusy(false); } }}><Trash2/>Delete permanently</Button></div></section></div>}
    {source && <div className="modal-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="source-title" className="modal source-modal"><div className="source-modal-heading"><FileText/><Button variant="ghost" size="icon" title="Close source" onClick={() => setSource(null)}><X/></Button></div><h2 id="source-title">{source.name}</h2><span className="source-page">Page {source.page}</span><blockquote>{source.content}</blockquote><Button variant="outline" onClick={() => download(source.version_id, source.page)}>Open original PDF<ArrowRight/></Button></section></div>}
  </div>;
}
