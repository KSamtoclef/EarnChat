import { ArrowUpRight, BadgeCheck, CircleDollarSign, ListTodo } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../lib/format';
import { loadEarningTasks } from '../services/contentService';
import { claimTaskReward } from '../services/rewardService';
import type { EarningTask } from '../types';

export default function ActivitiesPage() {
  const { config } = useAppConfig();
  const { refreshProfile } = useAuth();
  const [tasks, setTasks] = useState<EarningTask[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => { void loadEarningTasks().then(setTasks); }, []);

  async function run(task: EarningTask) {
    setMessage('');
    if (task.destination_url) {
      window.open(task.destination_url, '_blank', 'noopener,noreferrer');
      if (task.task_type === 'sponsored') { setMessage('The partner activity opened in a new tab. Reward credit must follow the configured verification method; opening a link alone does not automatically create money.'); return; }
    }
    if (task.verification_type === 'server' || task.task_type === 'internal') {
      setBusy(task.id);
      const result = await claimTaskReward(task.id);
      setBusy(null);
      if (result.persisted) { await refreshProfile(); setMessage(`${money(result.amount || task.reward_amount, config.currencySymbol)} was recorded.`); }
      else setMessage('The secure task-reward endpoint is waiting for the consolidated backend migration before production release.');
    }
  }

  return <div className="page-stack">
    <section className="page-intro"><div><span className="section-kicker">Available now</span><h1>Activities</h1><p>Reward amounts and availability are controlled by the platform. Required and optional activities are clearly separated.</p></div><ListTodo size={24} /></section>
    {message && <div className="info-banner" role="status">{message}</div>}
    <div className="card-list">
      {tasks.map((task) => <article className="surface list-card" key={task.id}>
        <div className="list-card-main"><div className="list-icon"><CircleDollarSign size={20} /></div><div><div className="title-row"><h2>{task.title}</h2>{task.required && <span className="status-pill small">Required</span>}</div><p>{task.description}</p><div className="list-meta"><span>{task.task_type === 'sponsored' ? 'Sponsored activity' : 'Earn Chat activity'}</span><span>{money(task.reward_amount, config.currencySymbol)} configured reward</span></div></div></div>
        <button className="button secondary compact" onClick={() => void run(task)} disabled={busy === task.id}>{busy === task.id ? 'Saving…' : task.destination_url ? <>Open <ArrowUpRight size={16} /></> : <>Complete <BadgeCheck size={16} /></>}</button>
      </article>)}
    </div>
  </div>;
}
