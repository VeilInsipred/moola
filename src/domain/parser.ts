import { normalizeMerchantName, parseMajorStringToMinor } from './money';
import type {
  Category,
  CategoryConfidence,
  MerchantRule,
  ParseResult,
  TransactionDirection,
  TransactionStatus,
} from './types';

const MERCHANT_KEYWORD_RULES: Array<{ category: Category; keywords: string[] }> = [
  {
    category: 'Food',
    keywords: [
      'CHOWDECK',
      'CHICKEN REPUBLIC',
      'DOMINOS',
      'KILIMANJARO',
      'MEGA CHICKEN',
      'SHOPRITE',
      'SPAR',
      'COLD STONE',
      'BREADISH',
      'CAFE',
      'COFFEE',
      'RESTAURANT',
      'BISTRO',
      'SUYA',
      'AMALA',
      'JEVINIK',
      'THE PLACE',
      'GLOVO',
      'BAKERY',
      'PIZZA',
    ],
  },
  {
    category: 'Transport',
    keywords: [
      'BOLT',
      'UBER',
      'INDRIVE',
      'LAGOS FERRY',
      'BRT',
      'TOTALENERGIES',
      'MOBIL',
      'OANDO',
      'NNPC',
      'FUEL',
      'PETROL',
      'AIR PEACE',
      'ARIK',
      'IBOM AIR',
      'GIGM',
      'TRANSIT',
    ],
  },
  {
    category: 'Bills',
    keywords: [
      'IKEDC',
      'EKEDC',
      'AEDC',
      'IBEDC',
      'PHCN',
      'NEPA',
      'ELECTRICITY',
      'DSTV',
      'GOTV',
      'STARTIMES',
      'MTN',
      'AIRTEL',
      'GLO',
      '9MOBILE',
      'AIRTIME',
      'DATA',
      'SPECTRANET',
      'STARLINK',
      'NETFLIX',
      'ICLOUD',
      'AWS',
      'VERCEL',
    ],
  },
  {
    category: 'Education',
    keywords: [
      'UDEMY',
      'COURSERA',
      'EDX',
      'ROVINGHEIGHTS',
      'LATERNA',
      'BOOKSHOP',
      'TUITION',
      'UNIVERSITY',
      'SCHOOL',
      'BOOKS',
    ],
  },
  {
    category: 'Health',
    keywords: [
      'MEDPLUS',
      'HEALTHPLUS',
      'PHARMACY',
      'HOSPITAL',
      'CLINIC',
      'SYNLAB',
      'DENTAL',
      'OPTICAL',
    ],
  },
  {
    category: 'Leisure',
    keywords: [
      'FILMHOUSE',
      'GENESIS CINEMA',
      'IMAX',
      'CINEMA',
      'SPOTIFY',
      'APPLE MUSIC',
      'PLAYSTATION',
      'STEAM',
      'EVENTBRITE',
      'TICKET',
      'LOUNGE',
      'BOWLING',
    ],
  },
  {
    category: 'Shopping',
    keywords: [
      'JUMIA',
      'KONGA',
      'ZARA',
      'MINISO',
      'SLOT',
      'POINTTEK',
      'AMAZON',
      'ASOS',
      'SUPERMARKET',
      'MART',
    ],
  },
];

export function suggestCategory(
  recipient: string,
  direction: TransactionDirection,
  merchantRules: MerchantRule[] = []
): { category: Category | null; confidence: CategoryConfidence } {
  if (direction === 'credit' || direction === 'refund' || direction === 'transfer') {
    return { category: null, confidence: 'unknown' };
  }

  const normalized = normalizeMerchantName(recipient);
  if (!normalized) {
    return { category: null, confidence: 'unknown' };
  }

  const learned = merchantRules.find(
    (rule) =>
      rule.normalizedMerchant === normalized ||
      (normalized.length >= 4 && rule.normalizedMerchant.includes(normalized)) ||
      (rule.normalizedMerchant.length >= 4 && normalized.includes(rule.normalizedMerchant))
  );
  if (learned && learned.confirmationCount >= 1) {
    return { category: learned.category, confidence: 'high' };
  }

  for (const group of MERCHANT_KEYWORD_RULES) {
    for (const kw of group.keywords) {
      if (normalized.includes(kw)) {
        return { category: group.category, confidence: 'suggested' };
      }
    }
  }

  // Never guess a category for an unfamiliar person or opaque terminal code.
  return { category: null, confidence: 'unknown' };
}

function stripEmlIfNeeded(raw: string): {
  body: string;
  messageId: string | null;
  subject: string | null;
  dateHeader: string | null;
  fromHeader: string | null;
} {
  const isEml =
    /^(From|Subject|Message-ID|Date|MIME-Version|Content-Type):/im.test(raw) &&
    raw.includes('\n\n');
  if (!isEml) {
    return { body: raw, messageId: null, subject: null, dateHeader: null, fromHeader: null };
  }

  const splitIdx = raw.indexOf('\n\n');
  const headers = raw.slice(0, splitIdx);
  let body = raw.slice(splitIdx + 2);

  const getHeader = (name: string) => {
    const m = headers.match(new RegExp(`^${name}:\\s*(.+)$`, 'im'));
    return m ? m[1].trim() : null;
  };

  // Safely strip HTML tags if email body has HTML (treat as untrusted plain text).
  if (/<[a-z][\s\S]*>/i.test(body)) {
    body = body
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&');
  }

  return {
    body: body.replace(/\s+\n/g, '\n').trim(),
    messageId: getHeader('Message-ID'),
    subject: getHeader('Subject'),
    dateHeader: getHeader('Date'),
    fromHeader: getHeader('From'),
  };
}

function detectSource(text: string, fromHeader: string | null): string {
  const combined = `${fromHeader ?? ''} ${text}`.toLowerCase();
  if (combined.includes('gtbank') || combined.includes('guaranty trust') || combined.includes('gtb')) {
    return 'GTBank Alert';
  }
  if (combined.includes('opay')) return 'OPay Receipt';
  if (combined.includes('kuda')) return 'Kuda Alert';
  if (combined.includes('palmpay')) return 'PalmPay Receipt';
  if (combined.includes('moniepoint')) return 'Moniepoint Alert';
  if (combined.includes('paystack')) return 'Paystack Receipt';
  if (combined.includes('flutterwave')) return 'Flutterwave Receipt';
  if (combined.includes('access bank') || combined.includes('accessbank')) return 'Access Bank Alert';
  if (combined.includes('zenith')) return 'Zenith Bank Alert';
  if (combined.includes('uba')) return 'UBA Alert';
  return 'Receipt Import';
}

function detectCurrency(token: string): string {
  const upper = token.toUpperCase().trim();
  if (upper === '₦' || upper === 'N' || upper === 'NGN') return 'NGN';
  if (upper === '$' || upper === 'USD') return 'USD';
  if (upper === '£' || upper === 'GBP') return 'GBP';
  if (upper === '€' || upper === 'EUR') return 'EUR';
  return 'NGN';
}

function extractAmountAndCurrency(text: string): {
  amountMinor: number | null;
  currency: string;
  feeMinor: number | null;
} {
  // Remove balance lines and fee lines into separate matching so we never confuse Avail Bal or Fee with transaction amount.
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  let feeMinor: number | null = null;
  const feeMatch = text.match(/(?:fee|charge|vat|commission)\s*[:\-]?\s*(NGN|USD|GBP|EUR|₦|\$|£|€|N)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (feeMatch) {
    feeMinor = parseMajorStringToMinor(feeMatch[2]);
  }

  // Priority 1: Explicit amount labels (Amt:, Amount:, Transaction Amount:, Paid:, Debit:, Credit:)
  for (const line of lines) {
    if (/avail(?:able)?\s*bal|current\s*bal|\bbal(?:ance)?\b|^fee\b/i.test(line)) {
      continue;
    }
    const labeled = line.match(
      /(?:amt|amount|transaction\s*amount|total\s*paid|debit\s*amount|credit\s*amount|transfer\s*of|you\s*(?:spent|paid|sent|received))\s*[:\-]?\s*(NGN|USD|GBP|EUR|₦|\$|£|€|N)?\s*([\d,]+(?:\.\d{1,2})?)/i
    );
    if (labeled) {
      const amountMinor = parseMajorStringToMinor(labeled[2]);
      if (amountMinor !== null && amountMinor > 0) {
        return {
          amountMinor,
          currency: detectCurrency(labeled[1] || 'NGN'),
          feeMinor,
        };
      }
    }
  }

  // Priority 2: Currency-prefixed figure outside balance/fee lines
  const filteredText = lines
    .filter((line) => !/avail(?:able)?\s*bal|current\s*bal|\bbal(?:ance)?\b|fee\s*:/i.test(line))
    .join('\n');

  const currencyPattern = filteredText.match(
    /(NGN|USD|GBP|EUR|₦|\$|£|€)\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (currencyPattern) {
    const amountMinor = parseMajorStringToMinor(currencyPattern[2]);
    if (amountMinor !== null && amountMinor > 0) {
      return {
        amountMinor,
        currency: detectCurrency(currencyPattern[1]),
        feeMinor,
      };
    }
  }

  return { amountMinor: null, currency: 'NGN', feeMinor };
}

function detectStatus(text: string): TransactionStatus {
  const lower = text.toLowerCase();
  if (/\b(failed|declined|unsuccessful|insufficient\s*funds|error|rejected)\b/.test(lower)) {
    return 'failed';
  }
  if (/\b(pending|processing|awaiting|in\s*progress)\b/.test(lower)) {
    return 'pending';
  }
  return 'completed';
}

function detectDirection(text: string): {
  direction: TransactionDirection;
  isInternalTransfer: boolean;
} {
  const lower = text.toLowerCase();

  if (/\b(refund|reversal|reversed|cashback)\b/.test(lower)) {
    return { direction: 'refund', isInternalTransfer: false };
  }

  const isInternalTransfer =
    /\b(self\s*transfer|own\s*account|internal\s*transfer|to\s*my\s*(?:savings|stash|piggyvest|cowrywise|vault))\b/.test(
      lower
    );

  if (/\b(credit|cr\b|credited|received\s+(?:from|₦|ngn|\$)|inflow|deposit)\b/.test(lower)) {
    return { direction: 'credit', isInternalTransfer: false };
  }

  if (
    isInternalTransfer ||
    /\b(transfer\s*to|sent\s*to|nip\s*transfer|outward\s*transfer)\b/.test(lower)
  ) {
    // Bank transfer to a person/business vs internal transfer
    if (isInternalTransfer) {
      return { direction: 'transfer', isInternalTransfer: true };
    }
    // Uncertain transfer to a recipient: flag as transfer if explicitly self-like or generic transfer without merchant
    if (/\b(internal|self|own\s*acct)\b/.test(lower)) {
      return { direction: 'transfer', isInternalTransfer: true };
    }
    return { direction: 'debit', isInternalTransfer: false };
  }

  if (/\b(debit|dr\b|debited|paid\s*to|spent|pos\/|web\/|purchase|payment\s*(?:to|for|successful))\b/.test(lower)) {
    return { direction: 'debit', isInternalTransfer: false };
  }

  return { direction: 'debit', isInternalTransfer: false };
}

function extractRecipient(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  for (const line of lines) {
    const descMatch = line.match(
      /(?:desc|description|narration|paid\s*to|merchant|beneficiary|recipient|to)\s*[:\-]\s*(.+)$/i
    );
    if (descMatch && descMatch[1].trim().length >= 2) {
      return cleanRecipient(descMatch[1]);
    }
  }

  const inlineMatch = text.match(
    /(?:transfer\s+of\s+(?:[^\s]+)\s+to|you\s+spent\s+(?:[^\s]+)\s+at|paid\s+(?:[^\s]+)\s+to|payment\s+to)\s+([A-Za-z0-9\s*&.'\-\/]{2,48}?)(?:\s+(?:successful|completed|failed|pending|on|ref|reference|fee|bal)|[.,\n]|$)/i
  );
  if (inlineMatch) {
    return cleanRecipient(inlineMatch[1]);
  }

  const posMatch = text.match(/\b((?:POS|WEB|NIP)\/[A-Za-z0-9\s*&.\-\/]{3,40})/i);
  if (posMatch) {
    return cleanRecipient(posMatch[1]);
  }

  return '';
}

function cleanRecipient(raw: string): string {
  return raw
    .replace(/\b(?:successful|completed|via\s+paystack|via\s+opay)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

function extractReference(text: string): string | null {
  const refMatch = text.match(
    /(?:ref(?:erence)?|trans(?:action)?\s*id|session\s*id|rrn)\s*[:\-#]?\s*([A-Za-z0-9_\-]{5,40})/i
  );
  return refMatch ? refMatch[1].trim() : null;
}

function extractDate(text: string, dateHeader: string | null): string {
  const explicitDate = text.match(
    /(?:date|time|occurred(?:\s*at)?)\s*[:\-]?\s*([A-Za-z0-9,\s:\-\/]+(?:AM|PM)?)/i
  );
  // Try the in-body timestamp first, then the email Date: header. A body match
  // can be a false positive ("Alert 39 dated 2026-12-17..."), so fall through
  // to the header instead of stamping the message with the current time.
  const candidates = [explicitDate?.[1]?.trim(), dateHeader];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const parsed = Date.parse(candidate);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return new Date().toISOString();
}

export function parseReceiptText(
  rawInput: string,
  merchantRules: MerchantRule[] = []
): ParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: 'Paste a receipt or upload a .txt / .eml file to extract a transaction.',
      warnings: [],
    };
  }

  const { body, messageId, subject, dateHeader, fromHeader } = stripEmlIfNeeded(trimmed);
  const fullText = [subject, body].filter(Boolean).join('\n');

  const source = detectSource(fullText, fromHeader);
  const { amountMinor, currency, feeMinor } = extractAmountAndCurrency(fullText);
  const status = detectStatus(fullText);
  const { direction, isInternalTransfer } = detectDirection(fullText);
  const recipient = extractRecipient(fullText);
  const reference = extractReference(fullText);
  const occurredAt = extractDate(fullText, dateHeader);

  const warnings: string[] = [];
  if (status === 'failed') {
    warnings.push('Detected failed/declined status — excluded from completed spending.');
  } else if (status === 'pending') {
    warnings.push('Detected pending status — excluded from completed spending until settled.');
  }
  if (isInternalTransfer) {
    warnings.push('Detected likely internal transfer — excluded from spending by default.');
  }
  if (direction === 'refund') {
    warnings.push('Detected refund/reversal — tracked separately from expenses.');
  }

  if (amountMinor === null) {
    return {
      ok: false,
      reason:
        'Could not verify a clear transaction amount from this text. Review and enter the fields manually below.',
      warnings,
      draft: {
        source,
        sourceMessageId: messageId,
        reference,
        currency,
        occurredAt,
        recipient: recipient || 'Unknown recipient',
        direction,
        status,
        feeMinor,
      },
    };
  }

  const finalRecipient = recipient || 'Unlisted recipient';
  if (!recipient) {
    warnings.push('Recipient was not clearly labeled — please confirm or edit before saving.');
  }

  const suggestion = suggestCategory(finalRecipient, direction, merchantRules);

  return {
    ok: true,
    warnings,
    transaction: {
      source,
      sourceMessageId: messageId,
      reference,
      amountMinor,
      currency,
      occurredAt,
      recipient: finalRecipient,
      direction,
      status,
      category: suggestion.category,
      categoryConfidence: suggestion.confidence,
      reviewStatus: 'pending',
      excluded: isInternalTransfer,
      feeMinor,
      potentialDuplicateOf: null,
      isInternalTransfer,
      note: null,
    },
  };
}
