import { ArrowRight, BadgeCheck, CalendarDays, CheckCircle2, ShieldCheck, UsersRound, WalletCards } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppConfig } from '../context/AppConfigContext';
import { money } from '../lib/format';

const testimonials = [
  { name: 'Chioma A.', location: 'Lagos', amount: 52000, quote: 'The process was clear from the dashboard and my payout arrived after review.' },
  { name: 'Emeka O.', location: 'Abuja', amount: 58500, quote: 'I followed the daily requirements and tracked everything from my account.' },
  { name: 'Fatima B.', location: 'Kano', amount: 51000, quote: 'I liked being able to see my progress and what I still needed to complete.' }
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
        <div><CalendarDays size={19} /><span><strong>{config.requiredDays} days</strong> minimum journey</span></div>
        <div><UsersRound size={19} /><span><strong>{config.requiredReferrals} confirmed</strong> referrals</span></div>
        <div><WalletCards size={19} /><span><strong>{money(config.minWithdrawal, config.currencySymbol)}</strong> default withdrawal minimum</span></div>
      </div>
    </section>

    <section className="section-grid two-col">
      <div className="surface feature-copy">
        <span className="section-kicker">How it works</span>
        <h2>A clearer path from signup to withdrawal.</h2>
        <p>Earn Chat now uses guided sessions to explain the platform, available activities to build earnings, and a visible readiness checklist so you always know what comes next.</p>
        <div className="step-list">
          {[
            ['1', 'Join and start your progress'],
            ['2', 'Complete guided sessions and eligible activities'],
            ['3', `Reach ${config.requiredReferrals} confirmed referrals`],
            ['4', 'Complete verification when required'],
            ['5', 'Request withdrawal after all conditions are met']
          ].map(([n, text]) => <div className="step-row" key={n}><span>{n}</span><strong>{text}</strong></div>)}
        </div>
      </div>
      <div className="surface trust-panel">
        <ShieldCheck size={28} />
        <span className="section-kicker">Account-first design</span>
        <h2>Your dashboard is the source of truth.</h2>
        <p>Balance, day progress, confirmed referrals, KYC status and withdrawal readiness are shown from your account state instead of scattered instructions.</p>
        <div className="mini-checks">
          <span><CheckCircle2 size={16} /> Clear next action</span>
          <span><CheckCircle2 size={16} /> Progress tracking</span>
          <span><CheckCircle2 size={16} /> Secure withdrawal review</span>
        </div>
      </div>
    </section>

    <section className="landing-section">
      <div className="section-heading"><div><span className="section-kicker">Member records</span><h2>Recent member experiences</h2></div><BadgeCheck size={22} /></div>
      <div className="testimonial-grid">
        {testimonials.map((item) => <article className="surface testimonial" key={item.name}>
          <p>“{item.quote}”</p>
          <div><strong>{item.name}</strong><span>{item.location} · {money(item.amount, config.currencySymbol)} payout record</span></div>
        </article>)}
      </div>
    </section>

    <section className="final-cta surface">
      <div><span className="section-kicker">Ready when you are</span><h2>Start with the guided session, then follow your dashboard.</h2></div>
      <Link className="button primary" to="/register">Get started <ArrowRight size={18} /></Link>
    </section>
  </div>;
}
