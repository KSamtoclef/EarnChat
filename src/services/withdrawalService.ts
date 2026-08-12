import { isMissingBackendObject, supabase } from '../lib/supabase';
import type { WithdrawalReadiness } from '../types';

export async function loadWithdrawalReadiness(): Promise<WithdrawalReadiness | null> {
  const { data, error } = await supabase.rpc('earn_chat_v4_withdrawal_readiness');
  if (error) {
    if (!isMissingBackendObject(error)) console.warn('Withdrawal readiness load failed:', error.message);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  if (!row) return null;
  return {
    days: Boolean(row.days),
    balance: Boolean(row.balance),
    referrals: Boolean(row.referrals),
    kyc: Boolean(row.kyc),
    ready: Boolean(row.ready),
    currentDays: Number(row.current_days ?? 0),
    currentBalance: Number(row.current_balance ?? 0),
    currentReferrals: Number(row.current_referrals ?? 0),
    requiredDays: Number(row.required_days ?? 0),
    minimumBalance: Number(row.minimum_balance ?? 0),
    requiredReferrals: Number(row.required_referrals ?? 0)
  };
}

export async function requestWithdrawal(input: { bank: string; accountNumber: string; accountName: string; amount: number }) {
  return supabase.rpc('earn_chat_v4_request_withdrawal', {
    p_bank: input.bank,
    p_account_number: input.accountNumber,
    p_account_name: input.accountName,
    p_amount: input.amount
  });
}
