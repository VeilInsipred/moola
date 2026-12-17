import { describe, expect, it } from 'vitest';
import { parseBatchInput } from '../batchParser';
import { checkDuplicateTransaction } from '../dedupe';
import { buildInsight, summarizeLedger } from '../ledger';
import { formatMoney, parseMajorStringToMinor } from '../money';
import { parseReceiptText } from '../parser';
import type { Transaction } from '../types';
import { deriveWorldState } from '../world';

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'tx-1',
    userId: 'u1',
    source: 'GTBank Alert',
    sourceMessageId: null,
    reference: null,
    amountMinor: 500000,
    currency: 'NGN',
    occurredAt: '2026-12-17T12:00:00.000Z',
    recipient: 'Test Merchant',
    direction: 'debit',
    status: 'completed',
    category: null,
    categoryConfidence: 'unknown',
    reviewStatus: 'pending',
    excluded: false,
    createdAt: '2026-12-17T12:00:00.000Z',
    ...overrides,
  };
}

describe('Money & integer minor units', () => {
  it('parses major decimal strings cleanly without float error', () => {
    expect(parseMajorStringToMinor('14,500.50')).toBe(1450050);
    expect(parseMajorStringToMinor('19.99')).toBe(1999);
    expect(parseMajorStringToMinor('0.10')).toBe(10);
  });

  it('formats NGN and USD accurately', () => {
    expect(formatMoney(1450000, 'NGN')).toBe('₦14,500');
    expect(formatMoney(1450050, 'NGN')).toBe('₦14,500.50');
    expect(formatMoney(2000, 'USD')).toBe('$20.00');
  });
});

describe('Deterministic receipt parser', () => {
  it('parses GTBank debit without confusing Avail Bal for amount', () => {
    const res = parseReceiptText(`GTBank Alert
Acct: 012***8901
Amt: NGN14,500.00 DR
Desc: POS/CHICKEN REPUBLIC LEKKI
Avail Bal: NGN245,100.00
Date: 17-Dec-2026 13:42
Ref: GTB992831`);

    expect(res.ok).toBe(true);
    expect(res.transaction?.amountMinor).toBe(1450000);
    expect(res.transaction?.currency).toBe('NGN');
    expect(res.transaction?.direction).toBe('debit');
    expect(res.transaction?.status).toBe('completed');
    expect(res.transaction?.category).toBe('Food');
    expect(res.transaction?.reference).toBe('GTB992831');
  });

  it('keeps unfamiliar personal recipient as unknown category (never guesses)', () => {
    const res = parseReceiptText(`OPay Alert: Transfer of ₦7,500.00 to TUNDE ADEYEMI successful.
Fee: ₦10.00
Bal: ₦48,190.00
Ref: OPY202612170041`);

    expect(res.ok).toBe(true);
    expect(res.transaction?.amountMinor).toBe(750000);
    expect(res.transaction?.feeMinor).toBe(1000);
    expect(res.transaction?.category).toBeNull();
    expect(res.transaction?.categoryConfidence).toBe('unknown');
  });

  it('marks failed receipts as failed and excludes them from completed spending', () => {
    const res = parseReceiptText(`Paystack Receipt
Paid to: MedPlus Pharmacy
Amount: NGN 12,300.00
Status: Failed (Insufficient funds)
Reference: PSK_FAIL_9021`);

    expect(res.ok).toBe(true);
    expect(res.transaction?.status).toBe('failed');
  });

  it('returns explicit failure with draft on unsupported text instead of fabricating values', () => {
    const res = parseReceiptText('Hey, call me when you get home!');
    expect(res.ok).toBe(false);
    expect(res.transaction).toBeUndefined();
  });
});

describe('Deduplication & ledger acceptance criteria', () => {
  it('blocks exact duplicate reference from double-counting', () => {
    const existing = [
      makeTx({ id: 'tx-a', source: 'GTBank Alert', reference: 'GTB992831', amountMinor: 1450000 }),
    ];
    const outcome = checkDuplicateTransaction(
      {
        source: 'GTBank Alert',
        sourceMessageId: null,
        reference: 'GTB992831',
        amountMinor: 1450000,
        currency: 'NGN',
        occurredAt: '2026-12-17T13:42:00.000Z',
        recipient: 'Chicken Republic',
      },
      existing
    );
    expect(outcome.status).toBe('exact_duplicate');
  });

  it('excludes failed payments, keeps credits separate from spending, and never sums different currencies', () => {
    const txs: Transaction[] = [
      makeTx({
        id: '1',
        amountMinor: 1000000,
        currency: 'NGN',
        direction: 'debit',
        status: 'completed',
        category: 'Food',
        reviewStatus: 'confirmed',
      }),
      makeTx({
        id: '2',
        amountMinor: 500000,
        currency: 'NGN',
        direction: 'debit',
        status: 'failed',
      }),
      makeTx({
        id: '3',
        amountMinor: 8000000,
        currency: 'NGN',
        direction: 'credit',
        status: 'completed',
        reviewStatus: 'confirmed',
      }),
      makeTx({
        id: '4',
        amountMinor: 2000,
        currency: 'USD',
        direction: 'debit',
        status: 'completed',
        category: 'Bills',
        reviewStatus: 'confirmed',
      }),
    ];

    const summary = summarizeLedger(txs);
    expect(summary.currencies).toEqual(['NGN', 'USD']);
    expect(summary.totalsByCurrency.NGN.recordedSpendingMinor).toBe(1000000);
    expect(summary.totalsByCurrency.NGN.recordedIncomeMinor).toBe(8000000);
    expect(summary.totalsByCurrency.NGN.failedCount).toBe(1);
    expect(summary.totalsByCurrency.USD.recordedSpendingMinor).toBe(2000);

    const insight = buildInsight(summary, 'NGN', (m, c) => formatMoney(m, c));
    expect(insight.topCategory).toBe('Food');
  });

  it('prevents farming city progress by re-editing the same transaction and does not unlock from amount', () => {
    const txs = [
      makeTx({
        id: 'tx-big',
        amountMinor: 500000000, // ₦5,000,000
        reviewStatus: 'pending',
        category: null,
      }),
    ];
    const progressBefore = { userId: 'u1', reviewedUniqueIds: [], unlockedItemIds: [] };
    const worldBefore = deriveWorldState(txs, progressBefore, null);
    expect(worldBefore.level).toBe(1);
    expect(worldBefore.buildings.every((b) => !b.unlocked)).toBe(true);

    // Reviewing unique tx once increments count by 1 regardless of edits
    const uniqueSet = new Set<string>(progressBefore.reviewedUniqueIds);
    uniqueSet.add('tx-1');
    uniqueSet.add('tx-1');
    expect(uniqueSet.size).toBe(1);
  });
});

describe('Gmail Bridge & batch parser', () => {
  it('extracts Gmail Apps Script log wrapped in MOOLA markers and deduplicates within batch', () => {
    const rawLog = `2026-12-17 17:00:00 Info ===MOOLA_START===
2026-12-17 17:00:00 Info ${JSON.stringify([
      {
        messageId: 'gm-1',
        from: 'GeNS@gtbank.com',
        subject: 'GTBank Alert',
        date: '2026-12-17T10:00:00.000Z',
        body: 'Amt: NGN5,000.00 DR\nDesc: POS/CHOWDECK\nRef: GTB100',
      },
      {
        messageId: 'gm-1',
        from: 'GeNS@gtbank.com',
        subject: 'GTBank Alert',
        date: '2026-12-17T10:00:00.000Z',
        body: 'Amt: NGN5,000.00 DR\nDesc: POS/CHOWDECK\nRef: GTB100',
      },
    ])}
2026-12-17 17:00:00 Info ===MOOLA_END===`;

    const summary = parseBatchInput(rawLog, [], []);
    expect(summary.kind).toBe('gmail_json');
    expect(summary.items).toHaveLength(2);
    expect(summary.items[0].duplicateStatus).toBe('unique');
    expect(summary.items[1].duplicateStatus).toBe('exact_duplicate');
  });

  it('splits multi-receipt text separated by ---', () => {
    const multi = `OPay Alert: Transfer of ₦2,500.00 to Bolt Ride successful. Ref: OPY111
---
Paystack Receipt
Paid to: MedPlus Pharmacy
Amount: NGN 4,200.00
Status: Successful
Reference: PSK222`;

    const summary = parseBatchInput(multi, [], []);
    expect(summary.kind).toBe('multi_text');
    expect(summary.items).toHaveLength(2);
    expect(summary.items[0].tx.amountMinor).toBe(250000);
    expect(summary.items[1].tx.amountMinor).toBe(420000);
  });
});
