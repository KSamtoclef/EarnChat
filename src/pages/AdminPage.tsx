import { BadgeCheck, BarChart3, ListTodo, MessageCircle, Save, Settings, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../lib/format';
import { supabase } from '../lib/supabase';
import { saveSiteConfig } from '../services/configService';
import type { SiteConfig } from '../types';

type AdminStats = { users: number; pendingKyc: number; pendingWithdrawals: number; confirmedReferrals: number };

export default function AdminPage() {
  const { config, reload } = useAppConfig();
  const { profile } = useAuth();
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [tab, setTab] = useState<'overview' | 'settings'>('overview');
  const [message, setMessage] = useState('');
  const [stats, setStats] = useState<AdminStats>({ users: 0, pendingKyc: 0, pendingWithdrawals: 0, confirmedReferrals: 0 });
  useEffect(() => setDraft(config), [config]);
  useEffect(() => {
    void (async () => {
      const [users, withdrawals, referrals] = await Promise.all([
        supabase.from('profiles').select('id,kyc_done,kyc_pending', { count: 'exact' }),
        supabase.from('withdrawal_requests').select('id,status'),
        supabase.from('referrals').select('id,status')
      ]);
      const userRows = users.data || [];
      setStats({ users: users.count || userRows.length, pendingKyc: userRows.filter((u) => u.kyc_pending && !u.kyc_done).length, pendingWithdrawals: (withdrawals.data || []).filter((w) => w.status === 'pending').length, confirmedReferrals: (referrals.data || []).filter((r) => r.status === 'confirmed').length });
    })();
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault(); setMessage('Saving…');
    const result = await saveSiteConfig(draft);
    if (result.error) { setMessage(result.error.message.includes('app_settings') ? 'The professional settings table is not installed yet. Run the single consolidated Supabase migration when provided, then this page will save without source-code edits.' : result.error.message); return; }
    await reload(); setMessage('Configuration saved.');
  }

  const update = <K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) => setDraft((current) => ({ ...current, [key]: value }));

  return <div className="admin-layout">
    <aside className="admin-sidebar"><div className="admin-title"><span className="brand-dot" /><div><strong>Earn Chat Admin</strong><span>{profile?.email}</span></div></div><button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}><BarChart3 size={18} /> Overview</button><button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}><Settings size={18} /> Configuration</button><div className="admin-soon"><span>Next modules</span><small><MessageCircle size={15} /> Guided sessions</small><small><ListTodo size={15} /> Activities</small><small><UsersRound size={15} /> Referrals</small><small><WalletCards size={15} /> Withdrawals</small></div></aside>
    <section className="admin-content">
      {tab === 'overview' ? <>
        <div className="page-intro admin-intro"><div><span className="section-kicker">Operations</span><h1>Overview</h1><p>Important product and payment queues without tutorial-style dashboard copy.</p></div></div>
        <div className="metric-grid admin-metrics">
          <div className="metric-card"><UsersRound size={19} /><span>Users</span><strong>{stats.users.toLocaleString()}</strong><small>Registered profiles</small></div>
          <div className="metric-card"><ShieldCheck size={19} /><span>Pending KYC</span><strong>{stats.pendingKyc}</strong><small>Need review</small></div>
          <div className="metric-card"><WalletCards size={19} /><span>Pending withdrawals</span><strong>{stats.pendingWithdrawals}</strong><small>Need payment review</small></div>
          <div className="metric-card"><BadgeCheck size={19} /><span>Confirmed referrals</span><strong>{stats.confirmedReferrals}</strong><small>Tracked confirmations</small></div>
        </div>
        <div className="section-grid two-col"><div className="surface panel"><span className="section-kicker">Current defaults</span><h2>Withdrawal requirements</h2><div className="admin-summary"><span>Minimum<strong>{money(config.minWithdrawal, config.currencySymbol)}</strong></span><span>Days<strong>{config.requiredDays}</strong></span><span>Referrals<strong>{config.requiredReferrals}</strong></span><span>KYC<strong>{config.kycRequired ? 'Required' : 'Optional'}</strong></span></div></div><div className="surface panel"><span className="section-kicker">Architecture</span><h2>Professional rebuild branch</h2><p className="panel-copy">The public application is now separated into pages, services, contexts and reusable components. Security-sensitive reward and referral logic is being moved behind Supabase RPCs rather than trusting browser state.</p></div></div>
      </> : <form className="admin-settings" onSubmit={save}>
        <div className="page-intro admin-intro"><div><span className="section-kicker">Configuration</span><h1>Business settings</h1><p>These user-facing rules will be editable here after the consolidated Supabase settings migration is installed.</p></div><button className="button primary compact"><Save size={17} /> Save changes</button></div>
        {message && <div className="info-banner">{message}</div>}
        <section className="surface settings-section"><h2>General</h2><div className="settings-grid"><label className="field"><span>Brand name</span><input value={draft.brandName} onChange={(e) => update('brandName', e.target.value)} /></label><label className="field"><span>Support email</span><input type="email" value={draft.supportEmail} onChange={(e) => update('supportEmail', e.target.value)} /></label><label className="field"><span>Community URL</span><input value={draft.communityUrl} onChange={(e) => update('communityUrl', e.target.value)} placeholder="Optional" /></label><label className="field"><span>Site URL</span><input value={draft.siteUrl} onChange={(e) => update('siteUrl', e.target.value)} /></label></div></section>
        <section className="surface settings-section"><h2>Earnings & withdrawal</h2><div className="settings-grid"><label className="field"><span>Minimum withdrawal</span><input type="number" min="0" value={draft.minWithdrawal} onChange={(e) => update('minWithdrawal', Number(e.target.value))} /></label><label className="field"><span>Required active days</span><input type="number" min="1" value={draft.requiredDays} onChange={(e) => update('requiredDays', Math.max(1, Number(e.target.value)))} /></label><label className="field"><span>Required referrals</span><input type="number" min="0" value={draft.requiredReferrals} onChange={(e) => update('requiredReferrals', Math.max(0, Number(e.target.value)))} /></label><label className="field"><span>Signup reward</span><input type="number" min="0" value={draft.signupBonus} onChange={(e) => update('signupBonus', Math.max(0, Number(e.target.value)))} /></label></div><div className="toggle-row"><label><input type="checkbox" checked={draft.kycRequired} onChange={(e) => update('kycRequired', e.target.checked)} /><span>KYC required for withdrawal</span></label><label><input type="checkbox" checked={draft.dailyCapEnabled} onChange={(e) => update('dailyCapEnabled', e.target.checked)} /><span>Enable daily earning cap</span></label></div>{draft.dailyCapEnabled && <label className="field narrow"><span>Daily cap</span><input type="number" min="0" value={draft.dailyCap} onChange={(e) => update('dailyCap', Math.max(0, Number(e.target.value)))} /></label>}</section>
        <section className="surface settings-section"><h2>Landing page</h2><label className="field"><span>Hero title</span><input value={draft.heroTitle} onChange={(e) => update('heroTitle', e.target.value)} /></label><label className="field"><span>Hero description</span><textarea rows={3} value={draft.heroSubtitle} onChange={(e) => update('heroSubtitle', e.target.value)} /></label></section>
      </form>}
    </section>
  </div>;
}
