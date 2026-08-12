import { ArrowLeft, ArrowRight, BadgeCheck, Gift, ListTodo, UsersRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../lib/format';
import { loadGuidedSessions } from '../services/contentService';
import { claimGuidedSessionReward } from '../services/rewardService';
import type { GuidedSession } from '../types';

export default function GuidedPage() {
  const { profile, refreshProfile } = useAuth();
  const { config } = useAppConfig();
  const [sessions, setSessions] = useState<GuidedSession[]>([]);
  const [selected, setSelected] = useState<GuidedSession | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [history, setHistory] = useState<{ side: 'guide' | 'member'; text: string }[]>([]);
  const [complete, setComplete] = useState(false);
  const [reward, setReward] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { void loadGuidedSessions().then(setSessions); }, []);
  const eligible = useMemo(() => sessions.filter((item) => !item.required_day || Number(profile?.day || 1) >= item.required_day), [sessions, profile?.day]);

  function start(session: GuidedSession) {
    setSelected(session); setStepIndex(0); setComplete(false); setReward(null);
    setHistory([{ side: 'guide', text: session.steps[0]?.message || session.description }]);
  }

  async function respond(text: string) {
    if (!selected || busy) return;
    setHistory((items) => [...items, { side: 'member', text }]);
    const nextIndex = stepIndex + 1;
    if (nextIndex < selected.steps.length) {
      setStepIndex(nextIndex);
      window.setTimeout(() => setHistory((items) => [...items, { side: 'guide', text: selected.steps[nextIndex].message }]), 250);
      return;
    }
    setBusy(true);
    const result = await claimGuidedSessionReward(selected.id);
    if (result.persisted) { setReward(result.amount || selected.reward_amount); await refreshProfile(); }
    setBusy(false);
    setComplete(true);
  }

  if (!selected) return <div className="page-stack">
    <section className="page-intro"><div><span className="section-kicker">Guided Earn Sessions</span><h1>Short sessions that explain, guide and motivate.</h1><p>These are structured Earn Chat guides — not people pretending to be live foreign chat partners.</p></div></section>
    <div className="card-list">
      {eligible.map((session) => <article className="surface list-card" key={session.id}>
        <div className="list-card-main"><div className="list-icon"><BadgeCheck size={20} /></div><div><h2>{session.title}</h2><p>{session.description}</p><div className="list-meta"><span>{session.steps.length} steps</span><span>{money(session.reward_amount, config.currencySymbol)} configured reward</span></div></div></div>
        <button className="button primary compact" onClick={() => start(session)}>Start <ArrowRight size={16} /></button>
      </article>)}
    </div>
  </div>;

  if (complete) return <div className="completion-wrap">
    <div className="surface completion-card">
      <div className="completion-icon"><Gift size={27} /></div>
      <span className="section-kicker">Session complete</span>
      <h1>{selected.title} completed</h1>
      <p>{reward !== null ? `${money(reward, config.currencySymbol)} was recorded from this eligible guided session.` : 'Your session is complete. The secure reward endpoint will activate with the consolidated backend upgrade before this branch reaches production.'}</p>
      <div className="completion-actions">
        <Link className="button primary" to="/activities"><ListTodo size={17} /> View activities</Link>
        <Link className="button secondary" to="/referrals"><UsersRound size={17} /> Referral Center</Link>
        <Link className="button ghost" to="/dashboard">Return home</Link>
      </div>
    </div>
  </div>;

  const step = selected.steps[stepIndex];
  return <div className="guided-shell">
    <div className="guided-header"><button className="icon-button" onClick={() => setSelected(null)} aria-label="Back"><ArrowLeft size={18} /></button><div><strong>{selected.title}</strong><span>Step {Math.min(stepIndex + 1, selected.steps.length)} of {selected.steps.length}</span></div><span className="reward-chip">{money(selected.reward_amount, config.currencySymbol)}</span></div>
    <div className="guided-messages">
      {history.map((item, index) => <div className={`guided-message ${item.side}`} key={`${item.side}-${index}`}><span>{item.text}</span></div>)}
    </div>
    <div className="guided-replies">
      {(step?.replies?.length ? step.replies : ['Continue']).map((reply) => <button key={reply} onClick={() => void respond(reply)} disabled={busy}>{busy ? 'Saving…' : reply}<ArrowRight size={16} /></button>)}
    </div>
  </div>;
}
