export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Profile {
  id: string;
  full_name?: string | null;
  email?: string | null;
  balance?: number | string | null;
  day?: number | null;
  active_days_count?: number | null;
  chats?: number | null;
  shares?: number | null;
  kyc_done?: boolean | null;
  kyc_pending?: boolean | null;
  kyc_status?: string | null;
  has_withdrawn?: boolean | null;
  is_admin?: boolean | null;
  referral_code?: string | null;
  last_login?: string | null;
  [key: string]: unknown;
}

export interface SiteConfig {
  brandName: string;
  supportEmail: string;
  communityUrl: string;
  siteUrl: string;
  currency: string;
  currencySymbol: string;
  signupBonus: number;
  minWithdrawal: number;
  requiredDays: number;
  requiredReferrals: number;
  kycRequired: boolean;
  kycUrl: string;
  dailyCapEnabled: boolean;
  dailyCap: number;
  enableSponsored: boolean;
  enableLeaderboard: boolean;
  heroTitle: string;
  heroSubtitle: string;
}

export interface GuidedStep {
  id: string;
  message: string;
  replies?: string[];
}

export interface GuidedSession {
  id: string;
  title: string;
  description: string;
  category: string;
  reward_amount: number;
  required_day: number | null;
  repeatable: boolean;
  active: boolean;
  display_order: number;
  steps: GuidedStep[];
}

export interface EarningTask {
  id: string;
  title: string;
  description: string;
  reward_amount: number;
  task_type: 'internal' | 'sponsored' | 'share' | 'other';
  destination_url?: string | null;
  verification_type?: string | null;
  required: boolean;
  active: boolean;
  display_order: number;
  minimum_seconds?: number | null;
}

export interface ReferralStats {
  confirmed: number;
  pending: number;
  total: number;
}

export interface WithdrawalReadiness {
  days: boolean;
  balance: boolean;
  referrals: boolean;
  kyc: boolean;
  ready: boolean;
  currentDays?: number;
  currentBalance?: number;
  currentReferrals?: number;
  requiredDays?: number;
  minimumBalance?: number;
  requiredReferrals?: number;
}
