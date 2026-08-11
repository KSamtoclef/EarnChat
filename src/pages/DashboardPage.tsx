import { ArrowRight, BadgeCheck, CalendarDays, CircleDollarSign, ListTodo, MessageCircle, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProgressBar } from '../components/ProgressBar';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { firstName, money } from '../lib/format';
import { loadReferralStats } from '../services/referralService';
import type { ReferralStats } from '../types';

export default function DashboardPage() {
  const { profile } = useAuth();
  const { config } = useAppConfig();
  const [referrals, setReferrals] = useState<ReferralStats>({ confirmed: 0, pending: 0, total: 0 });
  useEffect(() => { if (profile?.id) void loadReferralStats(profile.id).then(setReferrals); }, [profile?.id]);

  const day = Math.max(1, Number(profile?.day || 1));
  const balance = Number(profile?.balance || 0);
  const kycReady = !config.kycRequired || Boolean(profile?.kyc_done);
  const checks = useMemo(() => ({
    days: day >= config.requiredDays,
    balance: balance >= config.minWithdrawal,
    referrals: referrals.confirmed >= config.requiredReferrals,
    kyc: kycReady
  }), [day, balance, referrals.confirmed, config, kycReady]);
  const ready = Object.values(checks).every(Boolean);

  const next = !checks.days ? { to: '/guide', title: 'Complete a guided session', copy: 'Keep your daily progress moving and review what matters today.', Icon: MessageCircle }
    : !checks.referrals ? { to: '/referrals', title: 'Build confirmed referrals', copy: `${Math.max(0, config.requiredReferrals - referrals.confirmed)} more confirmed referral(s) needed.`, Icon: UsersRound }
    : !checks.kyc ? { to: '/profile', title: 'Complete verification', copy: 'Finish KYC before you reach the withdrawal stage.', Icon: ShieldCheck }
    : !checks.balance ? { to: '/activities', title: 'View available activities', copy: `You need ${money(Math.max(0, config.minWithdrawal - balance), config.currencySymbol)} more to reach the current minimum.`, Icon: ListTodo }
    : { to: '/withdraw', title: 'You are ready to request withdrawal', copy: 'All current readiness requirements are complete.', Icon: WalletCards };

  return <div className="page-stack dashboard-page">
    <section className="page-intro"><div><span className="section-kicker">Your account</span><h1>Welcome back, {firstName(profile?.full_name)}</h1><p>One place for your progress, earnings and next action.</p></div><span className={`status-pill ${ready ? 'success' : ''}`}>{ready ? 'Withdrawal ready' : `Day ${day} of ${config.requiredDays}`}</span></section>

    <section className="metric-grid">
      <div className="metric-card primary-metric"><CircleDollarSign size={20} /><span>Available balance</span><strong>{money(balance, config.currencySymbol)}</strong><small>Current account balance</small></div>
      <div className="metric-card"><CalendarDays size={20} /><span>Journey</span><strong>Day {day}</strong><small>{Math.max(0, config.requiredDays - day)} day(s) remaining</small></div>
      <div className="metric-card"><UsersRound size={20} /><span>Confirmed referrals</span><strong>{referrals.confirmed}</strong><small>{config.requiredReferrals} required</small></div>
      <div className="metric-card"><BadgeCheck size={20} /><span>Verification</span><strong>{profile?.kyc_done ? 'Approved' : profile?.kyc_pending ? 'Pending' : 'Not complete'}</strong><small>{config.kycRequired ? 'Required for withdrawal' : 'Currently optional'}</small></div>
    </section>

    <section className="surface next-action-card">
      <div className="next-icon"><next.Icon size={21} /></div>
      <div><span className="section-kicker">Recommended next action</span><h2>{next.title}</h2><p>{next.copy}</p></div>
      <Link to={next.to} className="button primary compact">Continue <ArrowRight size={17} /></Link>
    </section>

    <section className="section-grid two-col dashboard-grid">
      <div className="surface panel">
        <div className="panel-heading"><div><span className="section-kicker">Progress</span><h2>Withdrawal readiness</h2></div><WalletCards size={21} /></div>
        <ProgressBar value={Math.min(day, config.requiredDays)} max={config.requiredDays} label="Active days" />
        <ProgressBar value={Math.min(referrals.confirmed, config.requiredReferrals)} max={config.requiredReferrals} label="Confirmed referrals" />
        <div className="readiness-list">
          <span className={checks.balance ? 'done' : ''}>{checks.balance ? '✓' : '•'} Minimum balance · {money(config.minWithdrawal, config.currencySymbol)}</span>
          <span className={checks.kyc ? 'done' : ''}>{checks.kyc ? '✓' : '•'} {config.kycRequired ? 'KYC approved' : 'KYC not required'}</span>
        </div>
      </div>
      <div className="surface panel">
        <div className="panel-heading"><div><span className="section-kicker">Today</span><h2>Continue earning</h2></div><ListTodo size={21} /></div>
        <p className="panel-copy">Reward amounts depend on the activities currently available to your account. There is no need to guess which action counts.</p>
        <div className="quick-actions">
          <Link to="/guide"><MessageCircle size={18} /><span><strong>Guided session</strong><small>Learn, progress and complete eligible sessions</small></span><ArrowRight size={16} /></Link>
          <Link to="/activities"><ListTodo size={18} /><span><strong>Activities</strong><small>See active earning opportunities</small></span><ArrowRight size={16} /></Link>
          <Link to="/referrals"><UsersRound size={18} /><span><strong>Referral Center</strong><small>Track confirmed referrals</small></span><ArrowRight size={16} /></Link>
        </div>
      </div>
    </section>
  </div>;
}
