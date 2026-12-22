export function moneyToCents(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Enter a valid price.');
  }
  const scaled = value * 100;
  if (Math.abs(scaled - Math.round(scaled)) > 1e-6) {
    throw new Error('Prices use at most two decimal places.');
  }
  return Math.round(scaled);
}

export function lineAmountCents(quantity: number, unitAmountCents: number): number {
  if (Number.isInteger(quantity)) return quantity * unitAmountCents;
  return Math.round(quantity * unitAmountCents);
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

export function formatQty(quantity: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(quantity);
}
