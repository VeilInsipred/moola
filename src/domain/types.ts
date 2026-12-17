export const CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Education',
  'Bills',
  'Leisure',
  'Health',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export type TransactionDirection = 'debit' | 'credit' | 'transfer' | 'refund' | 'unknown';
export type TransactionStatus = 'completed' | 'pending' | 'failed';
export type CategoryConfidence = 'high' | 'suggested' | 'unknown';
export type ReviewStatus = 'pending' | 'confirmed' | 'skipped';
export type DataMode = 'empty' | 'demo' | 'ephemeral';

export interface Transaction {
  id: string;
  userId: string;
  source: string;
  sourceMessageId: string | null;
  reference: string | null;
  amountMinor: number;
  currency: string;
  occurredAt: string;
  recipient: string;
  direction: TransactionDirection;
  status: TransactionStatus;
  category: Category | null;
  categoryConfidence: CategoryConfidence;
  reviewStatus: ReviewStatus;
  excluded: boolean;
  createdAt: string;
  feeMinor?: number | null;
  potentialDuplicateOf?: string | null;
  isInternalTransfer?: boolean;
  note?: string | null;
}

export interface MerchantRule {
  id: string;
  userId: string;
  normalizedMerchant: string;
  displayMerchant: string;
  category: Category;
  confirmationCount: number;
}

export interface WorldProgress {
  userId: string;
  reviewedUniqueIds: string[];
  unlockedItemIds: string[];
}

export interface Goal {
  id: string;
  userId: string;
  title: string;
  targetMinor: number;
  savedMinor: number;
  currency: string;
}

export interface ImportSession {
  id: string;
  source: 'demo' | 'paste' | 'file' | 'manual';
  dateRange: string;
  lastSync: string;
  parsedCount: number;
  skippedCount: number;
  errorCount: number;
}

export interface ParseResult {
  ok: boolean;
  reason?: string;
  warnings: string[];
  transaction?: Omit<Transaction, 'id' | 'userId' | 'createdAt'>;
  draft?: Partial<Omit<Transaction, 'id' | 'userId' | 'createdAt'>>;
}
