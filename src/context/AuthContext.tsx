import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { registerReferral } from '../services/referralService';
import type { Profile } from '../types';

type AuthValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  signUp: (name: string, email: string, password: string, referrerId?: string | null) => Promise<{ error?: string }>;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

async function ensureProfile(user: User, fullName?: string) {
  const existing = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (existing.data) return existing.data as Profile;
  const payload = { id: user.id, full_name: fullName || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Member', email: user.email || '', balance: 2000, day: 1 };
  const created = await supabase.from('profiles').upsert(payload, { onConflict: 'id' }).select('*').single();
  if (created.error) throw created.error;
  return created.data as Profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const hydrate = async (nextSession: Session | null) => {
    setSession(nextSession);
    if (!nextSession?.user) {
      setProfile(null);
      setIsAdmin(false);
      setLoading(false);
      return;
    }
    try {
      const nextProfile = await ensureProfile(nextSession.user);
      setProfile(nextProfile);
      let admin = Boolean(nextProfile.is_admin);
      if (!admin) {
        const result = await supabase.rpc('is_current_user_admin');
        admin = result.data === true && !result.error;
      }
      setIsAdmin(admin);
    } catch (error) {
      console.error('Profile hydration failed', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => hydrate(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => { void hydrate(nextSession); });
    return () => data.subscription.unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (!session?.user) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (data) setProfile(data as Profile);
  };

  const signUp = async (name: string, email: string, password: string, referrerId?: string | null) => {
    const result = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { data: { full_name: name.trim() } } });
    if (result.error) return { error: result.error.message };
    if (result.data.user && result.data.session) {
      try { await ensureProfile(result.data.user, name); } catch (error) { console.error(error); }
      if (referrerId) await registerReferral(referrerId);
    }
    return {};
  };

  const signIn = async (email: string, password: string) => {
    const result = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    return result.error ? { error: 'Incorrect email or password. Please check and try again.' } : {};
  };

  const signOut = async () => { await supabase.auth.signOut(); };
  const value = useMemo<AuthValue>(() => ({ session, user: session?.user || null, profile, loading, isAdmin, signUp, signIn, signOut, refreshProfile }), [session, profile, loading, isAdmin]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
