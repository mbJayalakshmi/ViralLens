import { createFileRoute } from '@tanstack/react-router';
import { Suspense, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { SignedInWorkspace, Workspace } from '@/components/workspace';
export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'ViralLens – Your document workspace' }, { name: 'description', content: 'Private document search and conversations with answers grounded in your PDFs and verifiable page citations.' }, { property: 'og:title', content: 'ViralLens – Chat With Your Documents' }, { property: 'og:description', content: 'Your private knowledge, connected. Upload PDFs and get answers with sources.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Index,
});
function Index() {
  const [user, setUser] = useState<User | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => { if (alive) { setUser(data.user); setLoaded(true); } });
    const { data } = supabase.auth.onAuthStateChange((event, session) => { if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') { setUser(session?.user ?? null); setLoaded(true); } });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  if (!loaded) return <Workspace/>;
  return user ? <Suspense fallback={<div className="loading-workspace"><Loader2 className="animate-spin" size={28}/></div>}><SignedInWorkspace email={user.email ?? ''}/></Suspense> : <Workspace/>;
}
