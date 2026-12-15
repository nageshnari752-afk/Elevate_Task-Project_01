export const MAX_AMOUNT_MINOR = 100_000_000; // ₹10,00,000 in paise (1,000,000 * 100)
export const MIN_AMOUNT_MINOR = 100; // ₹1 in paise
export const CURRENCY = 'INR';

export function assertValidMinorAmount(amountMinor, fieldName = 'amountMinor') {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error(`${fieldName} must be an integer amount in paise.`);
  }
  if (amountMinor < MIN_AMOUNT_MINOR) {
    throw new Error(`${fieldName} must be at least ${MIN_AMOUNT_MINOR} paise (₹1).`);
  }
  if (amountMinor > MAX_AMOUNT_MINOR) {
    throw new Error(`${fieldName} cannot exceed ${MAX_AMOUNT_MINOR} paise (₹10,00,000).`);
  }
  return amountMinor;
}

export function rupeesToPaise(rupeesInput) {
  const num = typeof rupeesInput === 'string' ? Number(rupeesInput.trim()) : Number(rupeesInput);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  const paise = Math.round(num * 100);
  if (!Number.isSafeInteger(paise) || paise < MIN_AMOUNT_MINOR || paise > MAX_AMOUNT_MINOR) {
    return null;
  }
  return paise;
}

export function formatInrFromPaise(amountMinor) {
  if (!Number.isSafeInteger(amountMinor)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
  }).format(amountMinor / 100);
}
