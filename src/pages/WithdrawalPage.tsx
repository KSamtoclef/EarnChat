import { BadgeCheck, Building2, CalendarDays, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ProgressBar } from '../components/ProgressBar';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../lib/format';
import { supabase } from '../lib/supabase';
import { loadReferralStats } from '../services/referralService';
import type { ReferralStats } from '../types';

const banks = ['Opay', 'Palmpay', 'GTBank', 'Access Bank', 'First Bank', 'Zenith Bank', 'UBA', 'Kuda Bank', 'Moniepoint', 'Sterling Bank'];

export default function WithdrawalPage() {
  const { profile, refreshProfile } = useAuth();
  const { config } = useAppConfig();
  const [referrals, setReferrals] = useState<ReferralStats>({ confirmed: 0, pending: 0, total: 0 });
  const [bank, setBank] = useState(''); const [account, setAccount] = useState(''); const [accountName, setAccountName] = useState(''); const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  useEffect(() => { if (profile?.id) void loadReferralStats(profile.id).then(setReferrals); }, [profile?.id]);
  const balance = Number(profile?.balance || 0); const day = Number(profile?.day || 1);
  const checks = useMemo(() => ({ days: day >= config.requiredDays, balance: balance >= config.minWithdrawal, referrals: referrals.confirmed >= config.requiredReferrals, kyc: !config.kycRequired || Boolean(profile?.kyc_done) }), [day, balance, referrals.confirmed, config, profile?.kyc_done]);
  const ready = Object.values(checks).every(Boolean);

  async function submit(event: FormEvent) {
    event.preventDefault(); setMessage('');
    if (!ready) return setMessage('Complete every withdrawal requirement before submitting a request.');
    if (!bank) return setMessage('Select your bank.');
    if (!/^\d{10}$/.test(account)) return setMessage('Enter a valid 10-digit account number.');
    if (accountName.trim().length < 2) return setMessage('Enter the account name.');
    const parsed = Number(amount); if (!Number.isFinite(parsed) || parsed < config.minWithdrawal) return setMessage(`Enter at least ${money(config.minWithdrawal, config.currencySymbol)}.`);
    if (parsed > balance) return setMessage('The amount cannot be greater than your available balance.');
    setBusy(true);
    const result = await supabase.rpc('request_withdrawal', { p_bank: bank, p_account_number: account, p_account_name: accountName.trim(), p_amount: parsed });
    setBusy(false);
    if (result.error) return setMessage(result.error.message);
    setMessage('Withdrawal request submitted for admin review.'); setAmount(''); await refreshProfile();
  }

  return <div className="page-stack">
    <section className="page-intro"><div><span className="section-kicker">Withdrawal</span><h1>Check readiness before you request payment.</h1><p>The secure backend validates your eligibility again when the request is submitted.</p></div><WalletCards size={24} /></section>
    <section className="section-grid two-col withdrawal-grid">
      <div className="surface panel">
        <div className="panel-heading"><div><span className="section-kicker">Readiness</span><h2>{ready ? 'You meet the current requirements' : 'Complete the remaining requirements'}</h2></div><BadgeCheck size={22} /></div>
        <ProgressBar value={Math.min(day, config.requiredDays)} max={config.requiredDays} label="Active days" />
        <ProgressBar value={Math.min(referrals.confirmed, config.requiredReferrals)} max={config.requiredReferrals} label="Confirmed referrals" />
        <div className="check-cards">
          <div className={checks.balance ? 'done' : ''}><WalletCards size={18} /><span><strong>{money(config.minWithdrawal, config.currencySymbol)} minimum</strong><small>Balance: {money(balance, config.currencySymbol)}</small></span></div>
          <div className={checks.days ? 'done' : ''}><CalendarDays size={18} /><span><strong>{config.requiredDays} active days</strong><small>Current: Day {day}</small></span></div>
          <div className={checks.referrals ? 'done' : ''}><UsersRound size={18} /><span><strong>{config.requiredReferrals} referrals</strong><small>Confirmed: {referrals.confirmed}</small></span></div>
          <div className={checks.kyc ? 'done' : ''}><ShieldCheck size={18} /><span><strong>Verification</strong><small>{checks.kyc ? 'Requirement complete' : 'KYC approval needed'}</small></span></div>
        </div>
      </div>
      <form className="surface panel withdrawal-form" onSubmit={submit}>
        <span className="section-kicker">Payment details</span><h2>Request withdrawal</h2>
        <label className="field"><span>Bank</span><select value={bank} onChange={(e) => setBank(e.target.value)}><option value="">Select bank</option>{banks.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="field"><span>Account number</span><input inputMode="numeric" maxLength={10} value={account} onChange={(e) => setAccount(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit account number" /></label>
        <label className="field"><span>Account name</span><input value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Name on the bank account" /></label>
        <label className="field"><span>Amount</span><input inputMode="numeric" type="number" min={config.minWithdrawal} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(config.minWithdrawal)} /></label>
        {message && <div className="info-banner" role="status">{message}</div>}
        <button className="button primary full" disabled={!ready || busy}>{busy ? 'Submitting…' : 'Request withdrawal'}</button>
        <div className="secure-note"><Building2 size={16} /> Requests are reviewed by an authorized administrator before payment status changes.</div>
      </form>
    </section>
  </div>;
}
