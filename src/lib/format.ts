export function money(value: unknown, symbol = '₦') {
  const amount = Number(value || 0);
  return `${symbol}${Number.isFinite(amount) ? Math.floor(amount).toLocaleString() : '0'}`;
}

export function firstName(value?: string | null) {
  return String(value || 'Member').trim().split(/\s+/)[0] || 'Member';
}
