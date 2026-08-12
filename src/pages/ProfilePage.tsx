import { BadgeCheck, ExternalLink, LifeBuoy, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { firstName, money } from '../lib/format';

export default function ProfilePage() {
  const { profile, signOut } = useAuth();
  const { config } = useAppConfig();
  return <div className="page-stack">
    <section className="profile-hero surface"><div className="profile-avatar"><UserRound size={26} /></div><div><span className="section-kicker">Account</span><h1>{profile?.full_name || firstName(profile?.full_name)}</h1><p>{profile?.email}</p></div><div className="profile-balance"><span>Balance</span><strong>{money(profile?.balance, config.currencySymbol)}</strong></div></section>
    <section className="section-grid two-col">
      <div className="surface panel"><div className="panel-heading"><div><span className="section-kicker">Verification</span><h2>{profile?.kyc_done ? 'KYC approved' : profile?.kyc_pending ? 'KYC under review' : 'Verification not completed'}</h2></div>{profile?.kyc_done ? <BadgeCheck size={22} /> : <ShieldCheck size={22} />}</div><p className="panel-copy">{profile?.kyc_done ? 'Your account verification requirement is complete.' : 'Complete verification before withdrawal if it is required by the current platform configuration.'}</p>{!profile?.kyc_done && !profile?.kyc_pending && config.kycUrl && <a className="button secondary compact" href={config.kycUrl} target="_blank" rel="noopener noreferrer">Open verification <ExternalLink size={16} /></a>}</div>
      <div className="surface panel"><div className="panel-heading"><div><span className="section-kicker">Support</span><h2>Need help?</h2></div><LifeBuoy size={22} /></div><p className="panel-copy">Contact the configured Earn Chat support address for account assistance.</p><a className="support-link" href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a>{config.communityUrl && <a className="button secondary compact" href={config.communityUrl} target="_blank" rel="noopener noreferrer">Open community <ExternalLink size={16} /></a>}</div>
    </section>
    <button className="button danger logout-button" onClick={() => void signOut()}><LogOut size={17} /> Sign out</button>
  </div>;
}
