import type { EarningTask, GuidedSession, SiteConfig } from '../types';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'Earn Chat',
  supportEmail: 'support@earn-chat.com',
  communityUrl: '',
  siteUrl: 'https://earn-chat.com',
  currency: 'NGN',
  currencySymbol: '₦',
  signupBonus: 2000,
  minWithdrawal: 20000,
  requiredDays: 5,
  requiredReferrals: 5,
  kycRequired: true,
  kycUrl: 'https://omg10.com/4/10532479',
  dailyCapEnabled: false,
  dailyCap: 20000,
  enableSponsored: true,
  enableLeaderboard: true,
  heroTitle: 'Complete guided sessions. Finish available activities. Build your earnings.',
  heroSubtitle: 'Track your progress in one place and work toward withdrawal with clear requirements and real account status.'
};

export const DEFAULT_GUIDED_SESSIONS: GuidedSession[] = [
  {
    id: 'getting-started',
    title: 'Getting started',
    description: 'A short guided session that explains how Earn Chat works today.',
    category: 'onboarding',
    reward_amount: 1000,
    required_day: 1,
    repeatable: false,
    active: true,
    display_order: 1,
    steps: [
      { id: 'welcome', message: 'Welcome to Earn Chat. I’ll help you understand what to do, what counts toward your progress, and where your next earning opportunity is.', replies: ['Show me how it works'] },
      { id: 'earn', message: 'Your earnings come from eligible guided sessions and activities that are available to your account. Reward amounts can change when new activities are added.', replies: ['Got it'] },
      { id: 'days', message: 'Your first withdrawal journey requires active progress across the configured number of days. Right now, the default is five days.', replies: ['Continue'] },
      { id: 'referrals', message: 'Confirmed referrals are part of withdrawal readiness too. Your Referral Center shows exactly how many have qualified.', replies: ['Show me the last step'] },
      { id: 'finish', message: 'Use your dashboard as the source of truth. It shows your balance, day progress, referral progress, verification status and the best next action.', replies: ['Finish session'] }
    ]
  },
  {
    id: 'progress-check',
    title: 'Progress check',
    description: 'A quick session to help returning members understand what to complete next.',
    category: 'progress',
    reward_amount: 750,
    required_day: null,
    repeatable: true,
    active: true,
    display_order: 2,
    steps: [
      { id: 'one', message: 'Welcome back. The quickest way forward is to complete the next unfinished requirement shown on your dashboard.', replies: ['What should I focus on?'] },
      { id: 'two', message: 'Prioritize required activities first. Then check referrals and KYC before you reach withdrawal day so nothing delays you later.', replies: ['Understood'] },
      { id: 'three', message: 'You can return to the dashboard now and continue from the recommended next action.', replies: ['Finish session'] }
    ]
  }
];

export const DEFAULT_TASKS: EarningTask[] = [
  { id: 'daily-checkin', title: 'Daily check-in', description: 'Confirm today’s activity and keep your journey current.', reward_amount: 1500, task_type: 'internal', verification_type: 'server', required: true, active: true, display_order: 1 },
  { id: 'sponsored-video', title: 'Sponsored video', description: 'Open today’s sponsored video activity when it is available.', reward_amount: 2500, task_type: 'sponsored', destination_url: 'https://omg10.com/4/10532479', verification_type: 'return', required: false, active: true, display_order: 2 },
  { id: 'sponsored-offer', title: 'Sponsored activity', description: 'Review an available partner activity and follow its completion instructions.', reward_amount: 3500, task_type: 'sponsored', destination_url: 'https://www.effectivecpmnetwork.com/trxz4e2k9?key=e5fca8368b788c42dc7608d035de37f0', verification_type: 'return', required: false, active: true, display_order: 3 }
];
