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
  signUp: (name: string, email: string, password: string, referralCode?: string | null) => Promise<{ error?: string }>;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);
const pendingReferralKey = 'earn_chat_pending_referral_code_v4';

function keepReferralCode(code?: string | null) {
  if (!code) return;
  try { localStorage.setItem(pendingReferralKey, code.trim().toUpperCase()); } catch { /* non-critical */ }
}

function takeReferralCode() {
  try { return localStorage.getItem(pendingReferralKey); } catch { return null; }
}

function clearReferralCode() {
  try { localStorage.removeItem(pendingReferralKey); } catch { /* non-critical */ }
}

async function fetchProfile(userId: string) {
  const result = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (result.error) throw result.error;
  return result.data as Profile | null;
}

async function ensureProfile(user: User, fullName?: string) {
  const existing = await fetchProfile(user.id);
  if (existing) return existing;

  // The existing production database already exposes this secured RPC and owns
  // signup-bonus/profile bootstrap logic. Do not recreate financial state in the browser.
  const ensured = await supabase.rpc('ensure_my_profile', { p_full_name: fullName || user.user_metadata?.full_name || null });
  if (ensured.error) throw ensured.error;

  const created = await fetchProfile(user.id);
  if (!created) throw new Error('Your account profile could not be prepared.');
  return created;
}

async function applyPendingReferral() {
  const code = takeReferralCode();
  if (!code) return;
  const result = await registerReferral(code);
  if (!result.error) clearReferralCode();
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
      await applyPendingReferral();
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
    const data = await fetchProfile(session.user.id);
    if (data) setProfile(data);
  };

  const signUp = async (name: string, email: string, password: string, referralCode?: string | null) => {
    keepReferralCode(referralCode);
    const result = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: name.trim() } }
    });
    if (result.error) return { error: result.error.message };
    if (result.data.user && result.data.session) {
      try {
        await ensureProfile(result.data.user, name);
        await applyPendingReferral();
      } catch (error) {
        console.error(error);
      }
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
