import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Brand } from '@/components/brand';
import { supabase } from '@/integrations/supabase/client';
export const Route = createFileRoute('/auth')({ head: () => ({ meta: [{ title: 'Sign in – ViralLens' }, { name: 'description', content: 'Sign in or create a private ViralLens account to chat with your PDFs.' }, { property: 'og:title', content: 'Your private ViralLens account' }, { property: 'og:description', content: 'Secure access to your documents and conversations.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }), component: Auth });
function Auth() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [feedback, setFeedback] = useState(''), [failed, setFailed] = useState(false);
  async function submit() {
    setBusy(true); setFeedback(''); setFailed(false);
    try {
      if (mode === 'forgot') {
        const result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (result.error) throw result.error;
        setFeedback('If an account exists, you’ll receive a password-reset link by email.');
      } else if (mode === 'register') {
        const result = await supabase.auth.signUp({ email, password, options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin } });
        if (result.error) throw result.error;
        setFeedback('Check your email to confirm your account, then sign in.');
      } else {
        const result = await supabase.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        await navigate({ to: '/' });
      }
    } catch(e) { setFailed(true); setFeedback(e instanceof Error ? e.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  return <div className="auth-page"><aside className="auth-aside"><Link to="/"><Brand/></Link><div><div className="eyebrow">YOUR KNOWLEDGE, CONNECTED</div><h1>Your documents.<br/>Your questions.<br/>A clearer answer.</h1><p>A private space for your PDFs, thoughtful questions, and answers you can trace back to the source.</p></div><span className="auth-trust"><ShieldCheck size={18}/>Private by design. Built for trust.</span></aside><main className="auth-form-side"><form className="auth-form" onSubmit={e => { e.preventDefault(); submit(); }}><div className="auth-mobile-brand"><Brand/></div><h1>{mode === 'register' ? 'Create your workspace' : mode === 'forgot' ? 'Forgot your password?' : 'Welcome back.'}</h1><p className="auth-subtitle">{mode === 'register' ? 'Your next answer starts here.' : mode === 'forgot' ? 'We’ll send you a secure reset link.' : 'Your documents and conversations are waiting.'}</p>{feedback && <div role="status" className={`auth-feedback ${failed ? 'error' : ''}`}>{feedback}</div>}{mode === 'register' && <label className="auth-field">Display name<input required maxLength={80} autoComplete="name" placeholder="Jayalakshmi" value={name} onChange={e => setName(e.target.value)}/></label>}<label className="auth-field">Email address<input type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)}/></label>{mode !== 'forgot' && <label className="auth-field">Password<input type="password" required minLength={8} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder="At least 8 characters" value={password} onChange={e => setPassword(e.target.value)}/></label>}<Button type="submit" className="auth-submit" disabled={busy}>{busy ? <Loader2 className="animate-spin"/> : <>{mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}<ArrowRight/></>}</Button>{mode === 'login' && <div className="auth-switch"><Button variant="link" size="sm" onClick={() => { setMode('forgot'); setFeedback(''); }}>Forgot password?</Button></div>}<div className="auth-switch">{mode === 'register' ? 'Already have an account?' : mode === 'forgot' ? '' : 'New to ViralLens?'}<Button variant="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setFeedback(''); }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</Button></div><Link to="/" className="auth-back"><ArrowLeft size={13}/> Back to workspace</Link></form></main></div>;
}
