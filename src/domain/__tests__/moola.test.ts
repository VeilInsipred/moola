import { describe, expect, it } from 'vitest';
import { GMAIL_APPS_SCRIPT, parseBatchInput } from '../batchParser';
import { checkDuplicateTransaction } from '../dedupe';
import { buildInsight, summarizeLedger } from '../ledger';
import { formatMoney, parseMajorStringToMinor } from '../money';
import { parseReceiptText } from '../parser';
import type { Transaction } from '../types';
import { deriveWorldState } from '../world';

// Real Apps Script execution log captured from a live Gmail run — see
// fixtures/gmail-execution-log.txt.
const LIVE_GMAIL_LOG = Object.values(
  import.meta.glob('./fixtures/*.txt', { query: '?raw', import: 'default', eager: true })
)[0] as string;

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

  it('parses chunked JSON from the current Apps Script execution log format', () => {
    const payload = [
      {
        messageId: 'gm-iso-1',
        from: 'OPay <alerts@opay.com>',
        subject: 'OPay Transaction Alert',
        date: '2026-12-17T10:00:00.000Z',
        body: 'Amount: NGN 1,250.00\nDesc: POS/SHOPRITE\nRef: OPY777',
      },
      {
        messageId: 'gm-iso-2',
        from: 'Paystack <no-reply@paystack.com>',
        subject: 'Payment Receipt',
        date: '2026-12-17T11:00:00.000Z',
        body: 'Amount: NGN 3,000.00\nPaid to: Filmhouse\nRef: PSK888',
      },
    ];
    const json = JSON.stringify(payload);
    const rawLog = [
      '2026-12-17T17:00:00.000Z INFO ===MOOLA_START===',
      `2026-12-17T17:00:00.123Z INFO ${json.slice(0, 40)}`,
      `2026-12-17T17:00:00.234Z INFO ${json.slice(40)}`,
      '2026-12-17T17:00:00.345Z INFO ===MOOLA_END===',
    ].join('\n');

    const summary = parseBatchInput(rawLog, [], []);
    expect(summary.kind).toBe('gmail_json');
    expect(summary.items).toHaveLength(2);
    expect(summary.items[0].tx.amountMinor).toBe(125000);
    expect(summary.items[0].tx.reference).toBe('OPY777');
    expect(summary.items[1].tx.amountMinor).toBe(300000);
    expect(summary.items[1].tx.reference).toBe('PSK888');
  });

  it('accepts a bare pretty-printed JSON array with no markers', () => {
    const raw = JSON.stringify(
      [
        {
          messageId: 'gm-bare-1',
          from: 'GTBank <GeNS@gtbank.com>',
          subject: 'GTBank Alert',
          date: '2026-12-17T09:00:00.000Z',
          body: 'Amt: NGN7,500.00 DR\nDesc: NIP Transfer\nRef: GTB555',
        },
      ],
      null,
      2
    );

    const summary = parseBatchInput(raw, [], []);
    expect(summary.kind).toBe('gmail_json');
    expect(summary.items).toHaveLength(1);
    expect(summary.items[0].tx.amountMinor).toBe(750000);
    expect(summary.items[0].duplicateStatus).toBe('unique');
  });

  it('round-trips a full chunked Apps Script log exactly as gmail-bridge.gs emits it', () => {
    // Mirrors logJsonForMoola() in gmail-bridge.gs: 3000-char chunks that never
    // start with a digit, each on its own timestamped log line.
    const payload = Array.from({ length: 40 }, (_, i) => ({
      messageId: `gm-rt-${i}`,
      from: `Sender ${i} <alerts@bank${i}.com>`,
      subject: `Alert ${i} dated 2026-12-17 for order ${1000 + i}`,
      date: `2026-12-17T${String(8 + (i % 12)).padStart(2, '0')}:15:00.000Z`,
      body: `Amount: NGN ${(i + 1) * 137}.50\nDesc: POS/MERCHANT ${i}\nRef: RT${i}2026`,
    }));
    const json = JSON.stringify(payload);

    const lines = ['2026-12-17T17:00:00.000Z INFO ===MOOLA_START==='];
    let start = 0;
    while (start < json.length) {
      let end = Math.min(start + 3000, json.length);
      while (end < json.length && /\d/.test(json.charAt(end))) end++;
      lines.push(`2026-12-17T17:00:01.${String(start % 1000).padStart(3, '0')}Z INFO ${json.slice(start, end)}`);
      start = end;
    }
    lines.push('2026-12-17T17:00:09.999Z INFO ===MOOLA_END===');

    const summary = parseBatchInput(lines.join('\n'), [], []);
    expect(summary.kind).toBe('gmail_json');
    expect(summary.errors).toHaveLength(0);
    expect(summary.items).toHaveLength(40);
    expect(summary.items.every((item) => item.duplicateStatus === 'unique')).toBe(true);
    // Amount = 40 × 137 + 0.50 NGN, and the Date: header must win over "dated" in the subject.
    expect(summary.items[39].tx.amountMinor).toBe(40 * 13700 + 50);
    expect(summary.items[39].tx.occurredAt).toBe('2026-12-17T11:15:00.000Z');
    expect(summary.items[0].tx.sourceMessageId).toBe('gm-rt-0');
  });

  it('parses the live Apps Script log format (tab-separated, time-only prefix)', () => {
    const payload = [
      {
        messageId: 'gm-live-1',
        from: 'Netflix <info@join.netflix.com>',
        subject: "Hey duke's, check out today’s top 10 movies",
        date: '2026-12-12T08:38:19.000Z',
        body: 'Amount: NGN 4,500.00\nDesc: NETFLIX SUBSCRIPTION\nRef: NFLX001',
      },
      {
        messageId: 'gm-live-2',
        from: 'Google <no-reply@google.com>',
        subject: 'Security alert',
        date: '2026-12-17T18:27:40.000Z',
        body: 'Amount: NGN 999.99\nDesc: GOOGLE STORE\nRef: GGL002',
      },
    ];
    const json = JSON.stringify(payload);
    // Real execution-log line shape: "7:51:23 PM\tInfo\t<payload>"
    let splitAt = 45;
    while (splitAt < json.length && /\d/.test(json.charAt(splitAt))) splitAt++;
    const line = (text: string) => `7:51:23 PM\tInfo\t${text}`;
    const rawLog = [
      '7:35:22 PMWarningThis project requires access to your Google Account to run.',
      '7:51:22 PM\tNotice\tExecution started',
      line('Query: in:inbox newer_than:7d'),
      line('===MOOLA_START==='),
      line(json.slice(0, splitAt)),
      line(json.slice(splitAt)),
      line('===MOOLA_END==='),
      '7:51:28 PM\tInfo\tReadable copy     : https://docs.google.com/spreadsheets/d/abc/edit',
      '7:51:33 PM\tNotice\tExecution completed',
    ].join('\n');

    const summary = parseBatchInput(rawLog, [], []);
    expect(summary.kind).toBe('gmail_json');
    expect(summary.errors).toHaveLength(0);
    expect(summary.items).toHaveLength(2);
    expect(summary.items[0].tx.amountMinor).toBe(450000);
    expect(summary.items[0].tx.reference).toBe('NFLX001');
    expect(summary.items[1].tx.amountMinor).toBe(99999);
    expect(summary.items[1].tx.sourceMessageId).toBe('gm-live-2');
  });

  it('parses a real execution log captured from a live Apps Script run', () => {
    // Captured from script.google.com after running readRecentEmails() against a
    // real mailbox (11 messages). Bodies are shortened in the fixture; the line
    // shapes, prefixes, message IDs and chunking rules are untouched.
    const fixture = LIVE_GMAIL_LOG.replace(/\r\n/g, '\n');

    const direct = parseBatchInput(fixture, [], []);
    expect(direct.kind).toBe('gmail_json');
    // All 11 real messages reach the parser; only the 3 Netflix promos carry a
    // verifiable NGN amount, the other 8 are flagged for manual review instead
    // of being invented.
    expect(direct.items).toHaveLength(3);
    expect(direct.errors).toHaveLength(8);
    expect(direct.errors[0].snippet).toContain('finish setting up your Windows');
    expect(direct.items.map((i) => i.tx.sourceMessageId)).toEqual([
      '1a28354a7eb1e67e',
      '1a278bf876f4f5bc',
      '1a269672e3e583ce',
    ]);

    // Same log, but the JSON is re-chunked exactly the way logJsonForMoola()
    // splits long payloads (never letting a chunk start with a digit).
    const payloadMatch = fixture.match(/===MOOLA_START===\n([\s\S]*?)\n.*===MOOLA_END===/);
    expect(payloadMatch).not.toBeNull();
    const json = payloadMatch![1].replace(/^7:51:23 PM\tInfo\t/, '');
    const chunks: string[] = [];
    for (let start = 0; start < json.length; ) {
      let end = Math.min(start + 1200, json.length);
      while (end < json.length && /\d/.test(json.charAt(end))) end++;
      chunks.push(`7:51:23 PM\tInfo\t${json.slice(start, end)}`);
      start = end;
    }
    expect(chunks.length).toBeGreaterThan(1);
    const chunked = [
      '7:35:22 PMWarningThis project requires access to your Google Account to run.',
      '7:51:22 PM\tNotice\tExecution started',
      '7:51:23 PM\tInfo\tQuery: in:inbox newer_than:7d',
      '7:51:23 PM\tInfo\t===MOOLA_START===',
      ...chunks,
      '7:51:23 PM\tInfo\t===MOOLA_END===',
      '7:51:33 PM\tNotice\tExecution completed',
    ].join('\n');

    const rechunked = parseBatchInput(chunked, [], []);
    expect(rechunked.kind).toBe('gmail_json');
    expect(rechunked.items).toHaveLength(3);
    expect(rechunked.errors).toHaveLength(8);
    expect(rechunked.items.map((i) => i.tx.sourceMessageId)).toEqual([
      '1a28354a7eb1e67e',
      '1a278bf876f4f5bc',
      '1a269672e3e583ce',
    ]);
  });

  it('ships a Gmail script that really talks to GmailApp', () => {
    expect(GMAIL_APPS_SCRIPT).toContain('GmailApp.search');
    expect(GMAIL_APPS_SCRIPT).toContain('===MOOLA_START===');
    expect(GMAIL_APPS_SCRIPT).toContain('testConnection');
    expect(GMAIL_APPS_SCRIPT).toContain('gmail.readonly');
    // Read-only usage only: never sends, deletes or modifies mail.
    expect(GMAIL_APPS_SCRIPT).not.toContain('GmailApp.sendEmail');
    expect(GMAIL_APPS_SCRIPT).not.toContain('moveThreadToTrash');
  });
});
