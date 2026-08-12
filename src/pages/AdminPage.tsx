import { BadgeCheck, BarChart3, CircleDot, ListTodo, MessageCircle, Plus, Save, Settings, ShieldCheck, Trash2, UsersRound, WalletCards } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../lib/format';
import { deleteAdminGuidedSession, loadAdminGuidedSessions, loadAdminOverview, saveAdminGuidedSession, type AdminOverview } from '../services/adminService';
import { saveSiteConfig } from '../services/configService';
import type { GuidedSession, SiteConfig } from '../types';

const blankSession = (): GuidedSession => ({
  id: '', title: '', description: '', category: 'General', reward_amount: 0,
  required_day: null, repeatable: false, active: true, display_order: 100,
  steps: [{ id: crypto.randomUUID(), message: '', replies: ['Continue'] }]
});

export default function AdminPage() {
  const { config, reload } = useAppConfig();
  const { profile } = useAuth();
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [tab, setTab] = useState<'overview' | 'settings' | 'guided'>('overview');
  const [message, setMessage] = useState('');
  const [stats, setStats] = useState<AdminOverview>({ users: 0, pendingKyc: 0, pendingWithdrawals: 0, referrals: 0, onlineNow: 0 });
  const [sessions, setSessions] = useState<GuidedSession[]>([]);
  const [sessionDraft, setSessionDraft] = useState<GuidedSession | null>(null);

  useEffect(() => setDraft(config), [config]);
  useEffect(() => { void loadAdminOverview().then(setStats); }, []);
  useEffect(() => { if (tab === 'guided') void loadAdminGuidedSessions().then(setSessions); }, [tab]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setMessage('Saving…');
    const result = await saveSiteConfig(draft);
    if (result.error) {
      setMessage(result.error.message.toLowerCase().includes('earn_chat_v4') || result.error.message.toLowerCase().includes('could not find the function')
        ? 'The consolidated professional backend layer has not been installed yet. No production setting was changed.'
        : result.error.message);
      return;
    }
    await reload();
    setMessage('Configuration saved.');
  }

  async function saveSession(event: FormEvent) {
    event.preventDefault();
    if (!sessionDraft) return;
    setMessage('Saving guided session…');
    const result = await saveAdminGuidedSession(sessionDraft);
    if (result.error) { setMessage(result.error.message); return; }
    setSessions(await loadAdminGuidedSessions());
    setSessionDraft(null);
    setMessage('Guided session saved.');
  }

  async function removeSession(id: string) {
    if (!window.confirm('Remove this guided session? Completed sessions will be archived instead of destroying history.')) return;
    const result = await deleteAdminGuidedSession(id);
    if (result.error) { setMessage(result.error.message); return; }
    setSessions(await loadAdminGuidedSessions());
    setMessage('Guided session updated.');
  }

  const update = <K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) => setDraft((current) => ({ ...current, [key]: value }));

  return <div className="admin-layout">
    <aside className="admin-sidebar">
      <div className="admin-title"><span className="brand-dot" /><div><strong>Earn Chat Admin</strong><span>{profile?.email}</span></div></div>
      <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}><BarChart3 size={18} /> Overview</button>
      <button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}><Settings size={18} /> Configuration</button>
      <button className={tab === 'guided' ? 'active' : ''} onClick={() => setTab('guided')}><MessageCircle size={18} /> Guided sessions</button>
      <div className="admin-soon"><span>Existing backend modules</span><small><ListTodo size={15} /> Activities & tasks</small><small><UsersRound size={15} /> Referrals</small><small><WalletCards size={15} /> Withdrawals</small><small><ShieldCheck size={15} /> KYC review</small></div>
    </aside>

    <section className="admin-content">
      {message && <div className="info-banner" role="status">{message}</div>}

      {tab === 'overview' && <>
        <div className="page-intro admin-intro"><div><span className="section-kicker">Operations</span><h1>Overview</h1><p>Live account and payment queues, without explanatory dashboard filler.</p></div></div>
        <div className="metric-grid admin-metrics">
          <div className="metric-card"><CircleDot size={19} /><span>Online now</span><strong>{stats.onlineNow}</strong><small>Recently active sessions</small></div>
          <div className="metric-card"><UsersRound size={19} /><span>Users</span><strong>{stats.users.toLocaleString()}</strong><small>Registered profiles</small></div>
          <div className="metric-card"><ShieldCheck size={19} /><span>Pending KYC</span><strong>{stats.pendingKyc}</strong><small>Need review</small></div>
          <div className="metric-card"><WalletCards size={19} /><span>Pending withdrawals</span><strong>{stats.pendingWithdrawals}</strong><small>Need payment review</small></div>
          <div className="metric-card"><BadgeCheck size={19} /><span>Tracked referrals</span><strong>{stats.referrals}</strong><small>Referral records</small></div>
        </div>
        <div className="section-grid two-col">
          <div className="surface panel"><span className="section-kicker">Current rules</span><h2>Withdrawal requirements</h2><div className="admin-summary"><span>Minimum<strong>{money(config.minWithdrawal, config.currencySymbol)}</strong></span><span>Days<strong>{config.requiredDays}</strong></span><span>Referrals<strong>{config.requiredReferrals}</strong></span><span>KYC<strong>{config.kycRequired ? 'Required' : 'Optional'}</strong></span></div></div>
          <div className="surface panel"><span className="section-kicker">System state</span><h2>Production-compatible rebuild</h2><p className="panel-copy">The preview uses the existing secured profile, earning, referral, task and withdrawal contracts. New product controls are additive instead of replacing working production tables.</p></div>
        </div>
      </>}

      {tab === 'settings' && <form className="admin-settings" onSubmit={save}>
        <div className="page-intro admin-intro"><div><span className="section-kicker">Configuration</span><h1>Business settings</h1><p>Change user-facing business rules without editing source code.</p></div><button className="button primary compact"><Save size={17} /> Save changes</button></div>
        <section className="surface settings-section"><h2>General</h2><div className="settings-grid"><label className="field"><span>Brand name</span><input value={draft.brandName} onChange={(e) => update('brandName', e.target.value)} /></label><label className="field"><span>Support email</span><input type="email" value={draft.supportEmail} onChange={(e) => update('supportEmail', e.target.value)} /></label><label className="field"><span>Community URL</span><input value={draft.communityUrl} onChange={(e) => update('communityUrl', e.target.value)} placeholder="Optional" /></label><label className="field"><span>Site URL</span><input value={draft.siteUrl} onChange={(e) => update('siteUrl', e.target.value)} /></label></div></section>
        <section className="surface settings-section"><h2>Earnings & withdrawal</h2><div className="settings-grid"><label className="field"><span>Minimum withdrawal</span><input type="number" min="0" value={draft.minWithdrawal} onChange={(e) => update('minWithdrawal', Math.max(0, Number(e.target.value)))} /></label><label className="field"><span>Required active days</span><input type="number" min="1" value={draft.requiredDays} onChange={(e) => update('requiredDays', Math.max(1, Number(e.target.value)))} /></label><label className="field"><span>Required referrals</span><input type="number" min="0" value={draft.requiredReferrals} onChange={(e) => update('requiredReferrals', Math.max(0, Number(e.target.value)))} /></label><label className="field"><span>Signup reward</span><input type="number" min="0" value={draft.signupBonus} onChange={(e) => update('signupBonus', Math.max(0, Number(e.target.value)))} /></label></div><div className="toggle-row"><label><input type="checkbox" checked={draft.kycRequired} onChange={(e) => update('kycRequired', e.target.checked)} /><span>KYC required for withdrawal</span></label><label><input type="checkbox" checked={draft.dailyCapEnabled} onChange={(e) => update('dailyCapEnabled', e.target.checked)} /><span>Enable daily earning cap</span></label><label><input type="checkbox" checked={draft.enableSponsored} onChange={(e) => update('enableSponsored', e.target.checked)} /><span>Sponsored activities enabled</span></label><label><input type="checkbox" checked={draft.enableLeaderboard} onChange={(e) => update('enableLeaderboard', e.target.checked)} /><span>Leaderboard enabled</span></label></div>{draft.dailyCapEnabled && <label className="field narrow"><span>Daily cap</span><input type="number" min="0" value={draft.dailyCap} onChange={(e) => update('dailyCap', Math.max(0, Number(e.target.value)))} /></label>}</section>
        <section className="surface settings-section"><h2>Landing page</h2><label className="field"><span>Hero title</span><input value={draft.heroTitle} onChange={(e) => update('heroTitle', e.target.value)} /></label><label className="field"><span>Hero description</span><textarea rows={3} value={draft.heroSubtitle} onChange={(e) => update('heroSubtitle', e.target.value)} /></label></section>
      </form>}

      {tab === 'guided' && <div className="admin-settings">
        <div className="page-intro admin-intro"><div><span className="section-kicker">Content & earnings</span><h1>Guided sessions</h1><p>Create structured teaching, motivation and platform guidance without pretending users are chatting with live strangers.</p></div><button className="button primary compact" onClick={() => setSessionDraft(blankSession())}><Plus size={17} /> New session</button></div>
        <div className="card-list">
          {sessions.map((session) => <article className="surface list-card" key={session.id}><div className="list-card-main"><div className="list-icon"><MessageCircle size={20} /></div><div><div className="title-row"><h2>{session.title}</h2><span className={`status-pill small ${session.active ? 'success' : ''}`}>{session.active ? 'Active' : 'Paused'}</span></div><p>{session.description}</p><div className="list-meta"><span>{session.steps.length} steps</span><span>{money(session.reward_amount, config.currencySymbol)}</span><span>{session.required_day ? `Day ${session.required_day}+` : 'Any day'}</span></div></div></div><div className="inline-actions"><button className="button secondary compact" onClick={() => setSessionDraft(session)}>Edit</button><button className="icon-button danger" onClick={() => void removeSession(session.id)} aria-label={`Remove ${session.title}`}><Trash2 size={17} /></button></div></article>)}
        </div>

        {sessionDraft && <form className="surface settings-section" onSubmit={saveSession}>
          <div className="section-heading"><div><span className="section-kicker">Session editor</span><h2>{sessionDraft.id ? 'Edit guided session' : 'New guided session'}</h2></div><button type="button" className="button ghost compact" onClick={() => setSessionDraft(null)}>Cancel</button></div>
          <div className="settings-grid"><label className="field"><span>Title</span><input required value={sessionDraft.title} onChange={(e) => setSessionDraft({ ...sessionDraft, title: e.target.value })} /></label><label className="field"><span>Category</span><input value={sessionDraft.category} onChange={(e) => setSessionDraft({ ...sessionDraft, category: e.target.value })} /></label><label className="field"><span>Reward amount</span><input type="number" min="0" value={sessionDraft.reward_amount} onChange={(e) => setSessionDraft({ ...sessionDraft, reward_amount: Math.max(0, Number(e.target.value)) })} /></label><label className="field"><span>Required day</span><input type="number" min="1" value={sessionDraft.required_day ?? ''} onChange={(e) => setSessionDraft({ ...sessionDraft, required_day: e.target.value ? Math.max(1, Number(e.target.value)) : null })} /></label></div>
          <label className="field"><span>Description</span><textarea rows={2} value={sessionDraft.description} onChange={(e) => setSessionDraft({ ...sessionDraft, description: e.target.value })} /></label>
          <div className="toggle-row"><label><input type="checkbox" checked={sessionDraft.active} onChange={(e) => setSessionDraft({ ...sessionDraft, active: e.target.checked })} /><span>Active</span></label><label><input type="checkbox" checked={sessionDraft.repeatable} onChange={(e) => setSessionDraft({ ...sessionDraft, repeatable: e.target.checked })} /><span>Repeatable daily</span></label></div>
          <div className="guided-editor-steps">
            <div className="section-heading"><h3>Conversation steps</h3><button type="button" className="button secondary compact" onClick={() => setSessionDraft({ ...sessionDraft, steps: [...sessionDraft.steps, { id: crypto.randomUUID(), message: '', replies: ['Continue'] }] })}><Plus size={15} /> Add step</button></div>
            {sessionDraft.steps.map((step, index) => <div className="surface inset-panel" key={step.id}><div className="field"><span>Step {index + 1} message</span><textarea required rows={2} value={step.message} onChange={(e) => { const steps = [...sessionDraft.steps]; steps[index] = { ...step, message: e.target.value }; setSessionDraft({ ...sessionDraft, steps }); }} /></div><label className="field"><span>Reply buttons (comma separated)</span><input value={(step.replies || []).join(', ')} onChange={(e) => { const steps = [...sessionDraft.steps]; steps[index] = { ...step, replies: e.target.value.split(',').map((item) => item.trim()).filter(Boolean) }; setSessionDraft({ ...sessionDraft, steps }); }} /></label>{sessionDraft.steps.length > 1 && <button type="button" className="button ghost compact danger-text" onClick={() => setSessionDraft({ ...sessionDraft, steps: sessionDraft.steps.filter((_, i) => i !== index) })}>Remove step</button>}</div>)}
          </div>
          <button className="button primary"><Save size={17} /> Save guided session</button>
        </form>}
      </div>}
    </section>
  </div>;
}
