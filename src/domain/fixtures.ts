import type { Goal, MerchantRule, Transaction, WorldProgress } from './types';

export interface SampleReceiptPreset {
  id: string;
  label: string;
  badge: string;
  rawText: string;
}

export const SAMPLE_RECEIPT_PRESETS: SampleReceiptPreset[] = [
  {
    id: 'gtb-food',
    label: 'GTBank Debit · Chicken Republic',
    badge: 'Known merchant',
    rawText: `GTBank Alert
Acct: 012***8901
Amt: NGN14,500.00 DR
Desc: POS/CHICKEN REPUBLIC LEKKI PH1
Avail Bal: NGN245,100.00
Date: 17-Dec-2026 13:42
Ref: GTB992831`,
  },
  {
    id: 'opay-unknown',
    label: 'OPay Transfer · Unknown Person',
    badge: 'Unknown purpose',
    rawText: `OPay Alert: Transfer of ₦7,500.00 to TUNDE ADEYEMI successful.
Fee: ₦10.00
Bal: ₦48,190.00
Date: 17-Dec-2026 15:10
Ref: OPY202612170041`,
  },
  {
    id: 'paystack-failed',
    label: 'Paystack · Failed Attempt',
    badge: 'Failed status',
    rawText: `Paystack Payment Receipt
Paid to: MedPlus Pharmacy Victoria Island
Amount: NGN 12,300.00
Status: Failed (Insufficient funds)
Reference: PSK_17dec_9021
Date: Dec 17, 2026 11:05 AM`,
  },
  {
    id: 'usd-saas',
    label: 'USD Card · Cloud Subscription',
    badge: 'Multi-currency',
    rawText: `Payment Receipt
Paid to: Vercel Pro Hosting
Amount: USD 20.00
Status: Successful
Reference: VCL-2026-1217
Date: Dec 17, 2026 09:20 AM`,
  },
];

export function createDemoState(): {
  transactions: Transaction[];
  merchantRules: MerchantRule[];
  worldProgress: WorldProgress;
  goal: Goal;
} {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  const transactions: Transaction[] = [
    {
      id: 'demo-tx-1',
      userId: 'demo-user',
      source: 'Paystack Receipt',
      sourceMessageId: 'msg-demo-1',
      reference: 'PSK_CHOW_8812',
      amountMinor: 845000, // ₦8,450
      currency: 'NGN',
      occurredAt: hoursAgo(2),
      recipient: 'Chowdeck Technologies',
      direction: 'debit',
      status: 'completed',
      category: 'Food',
      categoryConfidence: 'suggested',
      reviewStatus: 'pending',
      excluded: false,
      createdAt: hoursAgo(2),
    },
    {
      id: 'demo-tx-2',
      userId: 'demo-user',
      source: 'OPay Receipt',
      sourceMessageId: 'msg-demo-2',
      reference: 'OPY_BOLT_4410',
      amountMinor: 320000, // ₦3,200
      currency: 'NGN',
      occurredAt: hoursAgo(4),
      recipient: 'Bolt Ride Lagos',
      direction: 'debit',
      status: 'completed',
      category: 'Transport',
      categoryConfidence: 'suggested',
      reviewStatus: 'pending',
      excluded: false,
      createdAt: hoursAgo(4),
    },
    {
      id: 'demo-tx-3',
      userId: 'demo-user',
      source: 'GTBank Alert',
      sourceMessageId: 'msg-demo-3',
      reference: 'GTB_NIP_7741',
      amountMinor: 1500000, // ₦15,000
      currency: 'NGN',
      occurredAt: hoursAgo(6),
      recipient: 'Tunde Adeyemi',
      direction: 'debit',
      status: 'completed',
      category: null,
      categoryConfidence: 'unknown',
      reviewStatus: 'pending',
      excluded: false,
      createdAt: hoursAgo(6),
    },
    {
      id: 'demo-tx-4',
      userId: 'demo-user',
      source: 'Kuda Alert',
      sourceMessageId: 'msg-demo-4',
      reference: 'KDA_IKEDC_319',
      amountMinor: 1850000, // ₦18,500
      currency: 'NGN',
      occurredAt: hoursAgo(26),
      recipient: 'IKEDC Prepaid Power',
      direction: 'debit',
      status: 'completed',
      category: 'Bills',
      categoryConfidence: 'high',
      reviewStatus: 'confirmed',
      excluded: false,
      createdAt: hoursAgo(26),
    },
    {
      id: 'demo-tx-5',
      userId: 'demo-user',
      source: 'GTBank Alert',
      sourceMessageId: 'msg-demo-5',
      reference: 'GTB_BOOK_502',
      amountMinor: 1200000, // ₦12,000
      currency: 'NGN',
      occurredAt: hoursAgo(30),
      recipient: 'Rovingheights Bookshop',
      direction: 'debit',
      status: 'completed',
      category: 'Education',
      categoryConfidence: 'high',
      reviewStatus: 'confirmed',
      excluded: false,
      createdAt: hoursAgo(30),
    },
    {
      id: 'demo-tx-6',
      userId: 'demo-user',
      source: 'Access Bank Alert',
      sourceMessageId: 'msg-demo-6',
      reference: 'ACC_CR_9001',
      amountMinor: 14500000, // ₦145,000 income
      currency: 'NGN',
      occurredAt: hoursAgo(48),
      recipient: 'Design Retainer Inflow',
      direction: 'credit',
      status: 'completed',
      category: null,
      categoryConfidence: 'unknown',
      reviewStatus: 'confirmed',
      excluded: false,
      createdAt: hoursAgo(48),
    },
    {
      id: 'demo-tx-7',
      userId: 'demo-user',
      source: 'Paystack Receipt',
      sourceMessageId: 'msg-demo-7',
      reference: 'PSK_FAIL_118',
      amountMinor: 950000, // ₦9,500 failed
      currency: 'NGN',
      occurredAt: hoursAgo(50),
      recipient: 'Filmhouse Cinema IMAX',
      direction: 'debit',
      status: 'failed',
      category: null,
      categoryConfidence: 'unknown',
      reviewStatus: 'skipped',
      excluded: false,
      createdAt: hoursAgo(50),
    },
  ];

  const merchantRules: MerchantRule[] = [
    {
      id: 'rule-ikedc',
      userId: 'demo-user',
      normalizedMerchant: 'IKEDC PREPAID POWER',
      displayMerchant: 'IKEDC Prepaid Power',
      category: 'Bills',
      confirmationCount: 2,
    },
  ];

  const worldProgress: WorldProgress = {
    userId: 'demo-user',
    reviewedUniqueIds: ['demo-tx-4', 'demo-tx-5'],
    unlockedItemIds: ['building-bills', 'building-education', 'decor-trees'],
  };

  const goal: Goal = {
    id: 'demo-goal-1',
    userId: 'demo-user',
    title: 'Emergency Buffer',
    targetMinor: 10000000, // ₦100,000
    savedMinor: 3500000, // ₦35,000
    currency: 'NGN',
  };

  return { transactions, merchantRules, worldProgress, goal };
}
