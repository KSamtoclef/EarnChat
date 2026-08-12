import { BadgeCheck, Building2, CalendarDays, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ProgressBar } from '../components/ProgressBar';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../lib/format';
import { isMissingBackendObject } from '../lib/supabase';
import { loadReferralStats } from '../services/referralService';
import { loadWithdrawalReadiness, requestWithdrawal } from '../services/withdrawalService';
import type { ReferralStats, WithdrawalReadiness } from '../types';

const banks = ['Opay', 'Palmpay', 'GTBank', 'Access Bank', 'First Bank', 'Zenith Bank', 'UBA', 'Kuda Bank', 'Moniepoint', 'Sterling Bank'];

export default function WithdrawalPage() {
  const { profile, refreshProfile } = useAuth();
  const { config } = useAppConfig();
  const [referrals, setReferrals] = useState<ReferralStats>({ confirmed: 0, pending: 0, total: 0 });
  const [serverReadiness, setServerReadiness] = useState<WithdrawalReadiness | null>(null);
  const [bank, setBank] = useState(''); const [account, setAccount] = useState(''); const [accountName, setAccountName] = useState(''); const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');

  useEffect(() => {
    if (!profile?.id) return;
    void Promise.all([loadReferralStats(profile.id), loadWithdrawalReadiness()]).then(([nextReferrals, nextReadiness]) => {
      setReferrals(nextReferrals);
      setServerReadiness(nextReadiness);
    });
  }, [profile?.id]);

  const balance = Number(serverReadiness?.currentBalance ?? profile?.balance ?? 0);
  const day = Number(serverReadiness?.currentDays ?? profile?.active_days_count ?? profile?.day ?? 1);
  const requiredDays = Number(serverReadiness?.requiredDays || config.requiredDays);
  const requiredReferrals = Number(serverReadiness?.requiredReferrals ?? config.requiredReferrals);
  const minimumBalance = Number(serverReadiness?.minimumBalance || config.minWithdrawal);
  const countedReferrals = Number(serverReadiness?.currentReferrals ?? referrals.confirmed);

  const localChecks = useMemo(() => ({
    days: day >= requiredDays,
    balance: balance >= minimumBalance,
    referrals: countedReferrals >= requiredReferrals,
    kyc: !config.kycRequired || Boolean(profile?.kyc_done)
  }), [day, requiredDays, balance, minimumBalance, countedReferrals, requiredReferrals, config.kycRequired, profile?.kyc_done]);
  const checks = serverReadiness ? { days: serverReadiness.days, balance: serverReadiness.balance, referrals: serverReadiness.referrals, kyc: serverReadiness.kyc } : localChecks;
  const ready = serverReadiness ? serverReadiness.ready : Object.values(localChecks).every(Boolean);

  async function submit(event: FormEvent) {
    event.preventDefault(); setMessage('');
    if (!ready) return setMessage('Complete every withdrawal requirement before submitting a request.');
    if (!bank) return setMessage('Select your bank.');
    if (!/^\d{10}$/.test(account)) return setMessage('Enter a valid 10-digit account number.');
    if (accountName.trim().length < 2) return setMessage('Enter the account name.');
    const parsed = Number(amount); if (!Number.isFinite(parsed) || parsed < minimumBalance) return setMessage(`Enter at least ${money(minimumBalance, config.currencySymbol)}.`);
    if (parsed > balance) return setMessage('The amount cannot be greater than your available balance.');

    setBusy(true);
    const result = await requestWithdrawal({ bank, accountNumber: account, accountName: accountName.trim(), amount: parsed });
    setBusy(false);
    if (result.error) {
      if (isMissingBackendObject(result.error)) return setMessage('The professional withdrawal compatibility layer has not been installed yet. No request was submitted.');
      return setMessage(result.error.message);
    }
    setMessage('Withdrawal request submitted for admin review.');
    setAmount('');
    await refreshProfile();
    setServerReadiness(await loadWithdrawalReadiness());
  }

  return <div className="page-stack">
    <section className="page-intro"><div><span className="section-kicker">Withdrawal</span><h1>Check readiness before you request payment.</h1><p>The server validates every requirement again when the request is submitted.</p></div><WalletCards size={24} /></section>
    <section className="section-grid two-col withdrawal-grid">
      <div className="surface panel">
        <div className="panel-heading"><div><span className="section-kicker">Readiness</span><h2>{ready ? 'You meet the current requirements' : 'Complete the remaining requirements'}</h2></div><BadgeCheck size={22} /></div>
        <ProgressBar value={Math.min(day, requiredDays)} max={requiredDays} label="Active days" />
        <ProgressBar value={Math.min(countedReferrals, requiredReferrals)} max={Math.max(requiredReferrals, 1)} label="Referrals counted toward withdrawal" />
        <div className="check-cards">
          <div className={checks.balance ? 'done' : ''}><WalletCards size={18} /><span><strong>{money(minimumBalance, config.currencySymbol)} minimum</strong><small>Balance: {money(balance, config.currencySymbol)}</small></span></div>
          <div className={checks.days ? 'done' : ''}><CalendarDays size={18} /><span><strong>{requiredDays} active days</strong><small>Current: {day}</small></span></div>
          <div className={checks.referrals ? 'done' : ''}><UsersRound size={18} /><span><strong>{requiredReferrals} referrals</strong><small>Counted: {countedReferrals}</small></span></div>
          <div className={checks.kyc ? 'done' : ''}><ShieldCheck size={18} /><span><strong>Verification</strong><small>{checks.kyc ? 'Requirement complete' : 'KYC approval needed'}</small></span></div>
        </div>
      </div>
      <form className="surface panel withdrawal-form" onSubmit={submit}>
        <span className="section-kicker">Payment details</span><h2>Request withdrawal</h2>
        <label className="field"><span>Bank</span><select value={bank} onChange={(e) => setBank(e.target.value)}><option value="">Select bank</option>{banks.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="field"><span>Account number</span><input inputMode="numeric" maxLength={10} value={account} onChange={(e) => setAccount(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit account number" /></label>
        <label className="field"><span>Account name</span><input value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Name on the bank account" /></label>
        <label className="field"><span>Amount</span><input inputMode="numeric" type="number" min={minimumBalance} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(minimumBalance)} /></label>
        {message && <div className="info-banner" role="status">{message}</div>}
        <button className="button primary full" disabled={!ready || busy}>{busy ? 'Submitting…' : 'Request withdrawal'}</button>
        <div className="secure-note"><Building2 size={16} /> Requests are validated and recorded by the backend before admin review.</div>
      </form>
    </section>
  </div>;
}
