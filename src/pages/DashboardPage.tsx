import { ArrowRight, BadgeCheck, CalendarDays, CircleDollarSign, ListTodo, MessageCircle, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProgressBar } from '../components/ProgressBar';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { firstName, money } from '../lib/format';
import { loadReferralStats } from '../services/referralService';
import { loadWithdrawalReadiness } from '../services/withdrawalService';
import type { ReferralStats, WithdrawalReadiness } from '../types';

export default function DashboardPage() {
  const { profile } = useAuth();
  const { config } = useAppConfig();
  const [referrals, setReferrals] = useState<ReferralStats>({ confirmed: 0, pending: 0, total: 0 });
  const [serverReadiness, setServerReadiness] = useState<WithdrawalReadiness | null>(null);

  useEffect(() => {
    if (!profile?.id) return;
    void Promise.all([loadReferralStats(profile.id), loadWithdrawalReadiness()]).then(([nextReferrals, nextReadiness]) => {
      setReferrals(nextReferrals);
      setServerReadiness(nextReadiness);
    });
  }, [profile?.id]);

  const day = Math.max(1, Number(serverReadiness?.currentDays ?? profile?.active_days_count ?? profile?.day ?? 1));
  const balance = Number(serverReadiness?.currentBalance ?? profile?.balance ?? 0);
  const requiredDays = Number(serverReadiness?.requiredDays || config.requiredDays);
  const requiredReferrals = Number(serverReadiness?.requiredReferrals ?? config.requiredReferrals);
  const minimumBalance = Number(serverReadiness?.minimumBalance || config.minWithdrawal);
  const countedReferrals = Number(serverReadiness?.currentReferrals ?? referrals.confirmed);
  const kycReady = !config.kycRequired || Boolean(profile?.kyc_done);

  const localChecks = useMemo(() => ({
    days: day >= requiredDays,
    balance: balance >= minimumBalance,
    referrals: countedReferrals >= requiredReferrals,
    kyc: kycReady
  }), [day, requiredDays, balance, minimumBalance, countedReferrals, requiredReferrals, kycReady]);
  const checks = serverReadiness ? { days: serverReadiness.days, balance: serverReadiness.balance, referrals: serverReadiness.referrals, kyc: serverReadiness.kyc } : localChecks;
  const ready = serverReadiness ? serverReadiness.ready : Object.values(localChecks).every(Boolean);

  const next = !checks.days ? { to: '/guide', title: 'Continue today’s guided progress', copy: `Complete active days until you reach ${requiredDays}.`, Icon: MessageCircle }
    : !checks.referrals ? { to: '/referrals', title: 'Complete your referral requirement', copy: `${Math.max(0, requiredReferrals - countedReferrals)} more referral(s) currently needed.`, Icon: UsersRound }
    : !checks.kyc ? { to: '/profile', title: 'Complete verification', copy: 'Finish KYC before requesting a withdrawal.', Icon: ShieldCheck }
    : !checks.balance ? { to: '/activities', title: 'View available activities', copy: `You need ${money(Math.max(0, minimumBalance - balance), config.currencySymbol)} more to reach the current minimum.`, Icon: ListTodo }
    : { to: '/withdraw', title: 'You can request a withdrawal', copy: 'Your current readiness requirements are complete.', Icon: WalletCards };

  return <div className="page-stack dashboard-page">
    <section className="page-intro"><div><span className="section-kicker">Your account</span><h1>Welcome back, {firstName(profile?.full_name)}</h1><p>Progress, earnings and your next useful action in one place.</p></div><span className={`status-pill ${ready ? 'success' : ''}`}>{ready ? 'Withdrawal ready' : `${day} of ${requiredDays} active days`}</span></section>

    <section className="metric-grid">
      <div className="metric-card primary-metric"><CircleDollarSign size={20} /><span>Available balance</span><strong>{money(balance, config.currencySymbol)}</strong><small>Current account balance</small></div>
      <div className="metric-card"><CalendarDays size={20} /><span>Active days</span><strong>{day}</strong><small>{Math.max(0, requiredDays - day)} remaining</small></div>
      <div className="metric-card"><UsersRound size={20} /><span>Referrals counted</span><strong>{countedReferrals}</strong><small>{requiredReferrals} required</small></div>
      <div className="metric-card"><BadgeCheck size={20} /><span>Verification</span><strong>{profile?.kyc_done ? 'Approved' : profile?.kyc_pending ? 'Pending' : 'Not complete'}</strong><small>{config.kycRequired ? 'Required for withdrawal' : 'Currently optional'}</small></div>
    </section>

    <section className="surface next-action-card">
      <div className="next-icon"><next.Icon size={21} /></div>
      <div><span className="section-kicker">Next action</span><h2>{next.title}</h2><p>{next.copy}</p></div>
      <Link to={next.to} className="button primary compact">Continue <ArrowRight size={17} /></Link>
    </section>

    <section className="section-grid two-col dashboard-grid">
      <div className="surface panel">
        <div className="panel-heading"><div><span className="section-kicker">Progress</span><h2>Withdrawal readiness</h2></div><WalletCards size={21} /></div>
        <ProgressBar value={Math.min(day, requiredDays)} max={requiredDays} label="Active days" />
        <ProgressBar value={Math.min(countedReferrals, requiredReferrals)} max={Math.max(requiredReferrals, 1)} label="Referrals counted toward withdrawal" />
        <div className="readiness-list">
          <span className={checks.balance ? 'done' : ''}>{checks.balance ? '✓' : '•'} Minimum balance · {money(minimumBalance, config.currencySymbol)}</span>
          <span className={checks.kyc ? 'done' : ''}>{checks.kyc ? '✓' : '•'} {config.kycRequired ? 'KYC approved' : 'KYC not required'}</span>
        </div>
      </div>
      <div className="surface panel">
        <div className="panel-heading"><div><span className="section-kicker">Available now</span><h2>Continue earning</h2></div><ListTodo size={21} /></div>
        <p className="panel-copy">Your earnings depend on activities that are actually available to your account. Rewards are recorded by the backend, not calculated from browser clicks.</p>
        <div className="quick-actions">
          <Link to="/guide"><MessageCircle size={18} /><span><strong>Guided session</strong><small>Learn how the system works and complete eligible sessions</small></span><ArrowRight size={16} /></Link>
          <Link to="/activities"><ListTodo size={18} /><span><strong>Activities</strong><small>See currently available earning opportunities</small></span><ArrowRight size={16} /></Link>
          <Link to="/referrals"><UsersRound size={18} /><span><strong>Referral Center</strong><small>Track referrals connected to your code</small></span><ArrowRight size={16} /></Link>
        </div>
      </div>
    </section>
  </div>;
}
