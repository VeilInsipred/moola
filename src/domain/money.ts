const CURRENCY_SYMBOLS: Record<string, string> = {
  NGN: '₦',
  USD: '$',
  GBP: '£',
  EUR: '€',
};

/**
 * Converts a decimal string like "14,500.50" into integer minor units (1450050)
 * without using floating-point multiplication.
 */
export function parseMajorStringToMinor(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, '').trim();
  if (!/^\d+(\.\d{1,4})?$/.test(cleaned)) {
    return null;
  }
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const whole = Number.parseInt(wholePart, 10);
  const minor = Number.parseInt(paddedFrac, 10);
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(minor)) {
    return null;
  }
  return whole * 100 + minor;
}

export function getCurrencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? `${currency.toUpperCase()} `;
}

export function formatMoney(
  amountMinor: number,
  currency = 'NGN',
  options: { showDecimalsWhenZero?: boolean; signed?: boolean; direction?: string } = {}
): string {
  const code = currency.toUpperCase();
  const absMinor = Math.abs(Math.trunc(amountMinor));
  const whole = Math.floor(absMinor / 100);
  const cents = absMinor % 100;
  const showDecimals = options.showDecimalsWhenZero ?? (cents !== 0 || code !== 'NGN');

  const formattedWhole = whole.toLocaleString('en-US');
  const symbol = getCurrencySymbol(code);
  const numberStr = showDecimals
    ? `${formattedWhole}.${String(cents).padStart(2, '0')}`
    : formattedWhole;

  let prefix = '';
  if (options.signed) {
    if (options.direction === 'credit' || options.direction === 'refund') {
      prefix = '+';
    } else if (amountMinor > 0 && options.direction === 'debit') {
      prefix = '-';
    }
  }

  return `${prefix}${symbol}${numberStr}`;
}

export function normalizeMerchantName(name: string): string {
  return name
    .toUpperCase()
    .replace(/^(POS\/|WEB\/|NIP\/|TRF\/|TRANSFER TO |PAID TO )/i, '')
    .replace(/[*_\-#\d]{3,}/g, ' ')
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
