import { CATEGORIES, type Category, type Transaction } from './types';

export interface CurrencyTotals {
  currency: string;
  recordedSpendingMinor: number;
  recordedIncomeMinor: number;
  refundsMinor: number;
  pendingMinor: number;
  failedCount: number;
  excludedCount: number;
  byCategory: Record<Category, number>;
  uncategorizedSpendingMinor: number;
  uncategorizedCount: number;
  confirmedSpendingMinor: number;
}

export interface LedgerSummary {
  currencies: string[];
  totalsByCurrency: Record<string, CurrencyTotals>;
  pendingReviewCount: number;
  totalTransactions: number;
  dateRangeLabel: string;
  sources: string[];
}

function emptyCategoryMap(): Record<Category, number> {
  return CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat] = 0;
      return acc;
    },
    {} as Record<Category, number>
  );
}

export function summarizeLedger(transactions: Transaction[]): LedgerSummary {
  const totalsByCurrency: Record<string, CurrencyTotals> = {};
  const sourceSet = new Set<string>();
  let pendingReviewCount = 0;

  let minTs = Number.POSITIVE_INFINITY;
  let maxTs = Number.NEGATIVE_INFINITY;

  for (const tx of transactions) {
    sourceSet.add(tx.source);

    const ts = Date.parse(tx.occurredAt);
    if (!Number.isNaN(ts)) {
      if (ts < minTs) minTs = ts;
      if (ts > maxTs) maxTs = ts;
    }

    if (tx.reviewStatus === 'pending' && !tx.excluded && tx.status !== 'failed') {
      pendingReviewCount += 1;
    }

    const curr = tx.currency.toUpperCase();
    if (!totalsByCurrency[curr]) {
      totalsByCurrency[curr] = {
        currency: curr,
        recordedSpendingMinor: 0,
        recordedIncomeMinor: 0,
        refundsMinor: 0,
        pendingMinor: 0,
        failedCount: 0,
        excludedCount: 0,
        byCategory: emptyCategoryMap(),
        uncategorizedSpendingMinor: 0,
        uncategorizedCount: 0,
        confirmedSpendingMinor: 0,
      };
    }

    const bucket = totalsByCurrency[curr];

    if (tx.excluded) {
      bucket.excludedCount += 1;
      continue;
    }

    if (tx.status === 'failed') {
      bucket.failedCount += 1;
      continue;
    }

    if (tx.status === 'pending') {
      if (tx.direction === 'debit') {
        bucket.pendingMinor += tx.amountMinor;
      }
      continue;
    }

    if (tx.direction === 'credit') {
      bucket.recordedIncomeMinor += tx.amountMinor;
      continue;
    }

    if (tx.direction === 'refund') {
      bucket.refundsMinor += tx.amountMinor;
      continue;
    }

    if (tx.direction === 'transfer') {
      // Unconfirmed transfers are visible in list, excluded from spending until marked debit.
      bucket.excludedCount += 1;
      continue;
    }

    // Completed, non-excluded debit
    bucket.recordedSpendingMinor += tx.amountMinor;

    if (tx.category && tx.reviewStatus === 'confirmed') {
      bucket.byCategory[tx.category] += tx.amountMinor;
      bucket.confirmedSpendingMinor += tx.amountMinor;
    } else if (tx.category && tx.reviewStatus === 'pending') {
      // Suggested but not yet confirmed — still counted in unconfirmed/uncategorized until confirmed
      bucket.uncategorizedSpendingMinor += tx.amountMinor;
      bucket.uncategorizedCount += 1;
    } else {
      bucket.uncategorizedSpendingMinor += tx.amountMinor;
      bucket.uncategorizedCount += 1;
    }
  }

  const currencies = Object.keys(totalsByCurrency);
  let dateRangeLabel = 'No receipts yet';
  if (minTs !== Number.POSITIVE_INFINITY && maxTs !== Number.NEGATIVE_INFINITY) {
    const fmt = (ms: number) =>
      new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const startStr = fmt(minTs);
    const endStr = fmt(maxTs);
    dateRangeLabel = startStr === endStr ? startStr : `${startStr} – ${endStr}`;
  }

  return {
    currencies,
    totalsByCurrency,
    pendingReviewCount,
    totalTransactions: transactions.length,
    dateRangeLabel,
    sources: Array.from(sourceSet),
  };
}

export interface EvidenceInsight {
  headline: string;
  detail: string;
  tone: 'positive' | 'neutral' | 'attention';
  topCategory: Category | null;
}

export function buildInsight(
  summary: LedgerSummary,
  activeCurrency: string,
  formatAmount: (minor: number, currency: string) => string
): EvidenceInsight {
  const bucket = summary.totalsByCurrency[activeCurrency];
  if (!bucket || (bucket.recordedSpendingMinor === 0 && bucket.recordedIncomeMinor === 0)) {
    if (summary.pendingReviewCount > 0) {
      return {
        headline: `${summary.pendingReviewCount} receipts waiting for clarity`,
        detail: 'Confirm or skip pending items to unlock verified category insights.',
        tone: 'attention',
        topCategory: null,
      };
    }
    return {
      headline: 'Import your first receipt to begin',
      detail: 'Moola summarizes confirmed receipts without guessing unfamiliar recipients.',
      tone: 'neutral',
      topCategory: null,
    };
  }

  const ranked = CATEGORIES.map((cat) => ({
    category: cat,
    amountMinor: bucket.byCategory[cat],
  }))
    .filter((entry) => entry.amountMinor > 0)
    .sort((a, b) => b.amountMinor - a.amountMinor);

  if (ranked.length === 0) {
    return {
      headline: `${formatAmount(bucket.uncategorizedSpendingMinor, activeCurrency)} uncategorized`,
      detail: 'Swipe through Review so Moola only reports patterns you have actually confirmed.',
      tone: 'attention',
      topCategory: null,
    };
  }

  const top = ranked[0];
  const pct =
    bucket.confirmedSpendingMinor > 0
      ? Math.round((top.amountMinor / bucket.confirmedSpendingMinor) * 100)
      : 0;

  if (bucket.uncategorizedCount > 0) {
    return {
      headline: `${top.category} leads confirmed spend (${pct}%)`,
      detail: `${formatAmount(top.amountMinor, activeCurrency)} confirmed in ${top.category}. ${bucket.uncategorizedCount} item(s) still uncategorized.`,
      tone: 'positive',
      topCategory: top.category,
    };
  }

  return {
    headline: `${top.category} is ${pct}% of confirmed spend`,
    detail: `${formatAmount(top.amountMinor, activeCurrency)} verified across your ${top.category.toLowerCase()} receipts.`,
    tone: 'positive',
    topCategory: top.category,
  };
}
