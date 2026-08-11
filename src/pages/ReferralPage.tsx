import { CheckCircle2, Copy, Share2, UsersRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ProgressBar } from '../components/ProgressBar';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { loadReferralStats } from '../services/referralService';
import type { ReferralStats } from '../types';

export default function ReferralPage() {
  const { profile } = useAuth();
  const { config } = useAppConfig();
  const [stats, setStats] = useState<ReferralStats>({ confirmed: 0, pending: 0, total: 0 });
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (profile?.id) void loadReferralStats(profile.id).then(setStats); }, [profile?.id]);

  const referralCode = String(profile?.referral_code || '').trim();
  const url = useMemo(() => referralCode ? `${config.siteUrl.replace(/\/$/, '')}/register?ref=${encodeURIComponent(referralCode)}` : '', [config.siteUrl, referralCode]);
  const remaining = Math.max(0, config.requiredReferrals - stats.confirmed);

  async function copy() {
    if (!url) return;
    await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 1800);
  }
  function shareWhatsApp() {
    if (!url) return;
    const text = encodeURIComponent(`Join me on ${config.brandName}. Create your account here: ${url}`);
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  }

  return <div className="page-stack">
    <section className="page-intro"><div><span className="section-kicker">Referral Center</span><h1>Invite people. Track real registrations.</h1><p>Your personal referral link identifies the referrer when a new member creates an account. Sharing the link by itself does not increase the count.</p></div><UsersRound size={24} /></section>
    <section className="section-grid two-col">
      <div className="surface panel">
        <span className="section-kicker">Withdrawal progress</span><h2>{stats.confirmed} of {config.requiredReferrals} counted</h2>
        <ProgressBar value={Math.min(stats.confirmed, config.requiredReferrals)} max={config.requiredReferrals} label="Referrals counted toward withdrawal" />
        <div className="referral-stats"><span><strong>{stats.pending}</strong> awaiting eligibility</span><span><strong>{stats.total}</strong> total tracked</span><span><strong>{remaining}</strong> remaining</span></div>
      </div>
      <div className="surface panel">
        <span className="section-kicker">Your referral link</span><h2>Share your personal link</h2><p className="panel-copy">The code belongs to your account and is recorded during registration. It is not based on how many times a share button is tapped.</p>
        {url ? <><div className="copy-field"><input readOnly value={url} /><button onClick={() => void copy()} aria-label="Copy referral link"><Copy size={17} /></button></div>
        <div className="button-row"><button className="button primary" onClick={shareWhatsApp}><Share2 size={17} /> Share on WhatsApp</button><button className="button secondary" onClick={() => void copy()}>{copied ? <><CheckCircle2 size={17} /> Copied</> : 'Copy link'}</button></div></> : <div className="info-banner" role="status">Your referral code is being prepared from your account. Refresh this page after your profile finishes loading.</div>}
      </div>
    </section>
  </div>;
}
