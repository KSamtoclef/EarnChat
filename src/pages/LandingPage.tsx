import { ArrowRight, BadgeCheck, CalendarDays, CheckCircle2, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppConfig } from '../context/AppConfigContext';
import { money } from '../lib/format';

// Preserved from the existing production records supplied with Earn Chat.
// These are intentionally kept separate from the current programme rules because
// some testimonials describe an earlier version of the earning journey.
const memberRecords = [
  { name: 'Emeka O.', location: 'Abuja', amount: 58000, quote: 'I told my brother and he thought I was joking. Now he is on Day 2 himself. The money is real.' },
  { name: 'Ngozi C.', location: 'Enugu', amount: 50500, quote: 'I had tried so many sites before. This one is different. I did not miss a day and it paid off.' },
  { name: 'Bola F.', location: 'Delta', amount: 53500, quote: 'My cousin sent me proof of payment first. Best decision I made this month to join.' }
];

const payoutRecords = [
  { name: 'Chioma A.', location: 'Lagos', amount: 52000, method: 'Opay' },
  { name: 'Emeka O.', location: 'Abuja', amount: 58500, method: 'GTBank' },
  { name: 'Fatima B.', location: 'Kano', amount: 51000, method: 'Palmpay' },
  { name: 'Tunde M.', location: 'Ibadan', amount: 55000, method: 'Access Bank' }
];

export default function LandingPage() {
  const { config } = useAppConfig();
  return <div className="landing">
    <section className="hero-section">
      <div className="eyebrow"><span className="live-dot" /> Guided earning platform</div>
      <h1>{config.heroTitle}</h1>
      <p className="hero-copy">{config.heroSubtitle}</p>
      <div className="hero-actions">
        <Link className="button primary" to="/register">Create free account <ArrowRight size={18} /></Link>
        <Link className="button secondary" to="/login">Sign in</Link>
      </div>
      <div className="hero-facts">
        <div><CalendarDays size={19} /><span><strong>{config.requiredDays} days</strong> before first withdrawal</span></div>
        <div><UsersRound size={19} /><span><strong>{config.requiredReferrals} referrals</strong> required by current settings</span></div>
        <div><WalletCards size={19} /><span><strong>{money(config.minWithdrawal, config.currencySymbol)}</strong> current minimum</span></div>
      </div>
    </section>

    <section className="section-grid two-col">
      <div className="surface feature-copy">
        <span className="section-kicker">How it works</span>
        <h2>A clear path from signup to withdrawal.</h2>
        <p>Guided sessions explain the platform, available activities build your earnings, and your dashboard shows exactly what is still required before a withdrawal can be requested.</p>
        <div className="step-list">
          {[
            ['1', 'Create your account and open your dashboard'],
            ['2', 'Complete eligible guided sessions and activities'],
            ['3', `Build your referral progress toward the current ${config.requiredReferrals}-referral requirement`],
            ['4', 'Complete verification when required'],
            ['5', 'Request withdrawal after every requirement is complete']
          ].map(([n, text]) => <div className="step-row" key={n}><span>{n}</span><strong>{text}</strong></div>)}
        </div>
      </div>
      <div className="surface trust-panel">
        <ShieldCheck size={28} />
        <span className="section-kicker">Account-first design</span>
        <h2>Your account state determines what happens next.</h2>
        <p>Balance, active-day progress, referral progress, verification and withdrawal readiness are kept together instead of being spread across unrelated instructions.</p>
        <div className="mini-checks">
          <span><CheckCircle2 size={16} /> Clear next action</span>
          <span><CheckCircle2 size={16} /> Server-backed progress</span>
          <span><CheckCircle2 size={16} /> Reviewed withdrawals</span>
        </div>
      </div>
    </section>

    <section className="landing-section">
      <div className="section-heading"><div><span className="section-kicker">Member records</span><h2>Experiences already recorded on Earn Chat</h2></div><BadgeCheck size={22} /></div>
      <p className="section-note">Some records come from an earlier programme version, so their timing or requirements may differ from the current rules shown in your dashboard.</p>
      <div className="testimonial-grid">
        {memberRecords.map((item) => <article className="surface testimonial" key={`${item.name}-${item.location}`}>
          <p>“{item.quote}”</p>
          <div><strong>{item.name}</strong><span>{item.location} · {money(item.amount, config.currencySymbol)} recorded payout</span></div>
        </article>)}
      </div>
    </section>

    <section className="landing-section">
      <div className="section-heading"><div><span className="section-kicker">Payout records</span><h2>Recent records preserved from the existing site</h2></div><WalletCards size={22} /></div>
      <div className="payout-record-grid">
        {payoutRecords.map((item) => <div className="surface payout-record" key={`${item.name}-${item.method}`}><div><strong>{item.name}</strong><span>{item.location} · {item.method}</span></div><b>{money(item.amount, config.currencySymbol)}</b></div>)}
      </div>
    </section>

    <section className="final-cta surface">
      <div><span className="section-kicker">Ready when you are</span><h2>Start with the guided session, then follow your dashboard.</h2></div>
      <Link className="button primary" to="/register">Get started <ArrowRight size={18} /></Link>
    </section>
  </div>;
}
