import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { checkDuplicateTransaction } from '../domain/dedupe';
import { createDemoState } from '../domain/fixtures';
import { summarizeLedger, type LedgerSummary } from '../domain/ledger';
import { normalizeMerchantName } from '../domain/money';
import type {
  Category,
  DataMode,
  Goal,
  ImportSession,
  MerchantRule,
  Transaction,
  TransactionDirection,
  WorldProgress,
} from '../domain/types';
import { deriveWorldState } from '../domain/world';

export type AppTab = 'today' | 'review' | 'world' | 'insights';

interface UndoEntry {
  transactionId: string;
  prevCategory: Category | null;
  prevDirection: TransactionDirection;
  prevReviewStatus: Transaction['reviewStatus'];
  prevExcluded: boolean;
  wasNewlyReviewedUnique: boolean;
}

interface MoolaContextValue {
  hasCompletedOnboarding: boolean;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  dataMode: DataMode;
  transactions: Transaction[];
  merchantRules: MerchantRule[];
  worldProgress: WorldProgress;
  goal: Goal | null;
  importSession: ImportSession | null;
  reducedMotion: boolean;
  toggleReducedMotion: () => void;
  activeCurrency: string;
  setActiveCurrency: (curr: string) => void;
  ledgerSummary: LedgerSummary;
  worldState: ReturnType<typeof deriveWorldState>;
  pendingTransactions: Transaction[];
  sessionUnlocks: string[];
  canUndo: boolean;
  lastToast: string | null;
  clearToast: () => void;

  // Actions
  startDemoMode: () => void;
  startEmptyMode: () => void;
  resetDemoData: () => void;
  clearAllData: () => void;
  importTransaction: (
    draft: Omit<Transaction, 'id' | 'userId' | 'createdAt'>,
    sourceType: ImportSession['source']
  ) => { added: boolean; duplicateReason?: string; warning?: string };
  importBatchTransactions: (
    drafts: Array<Omit<Transaction, 'id' | 'userId' | 'createdAt'>>,
    sourceType: ImportSession['source']
  ) => { addedCount: number; skippedDuplicates: number; flaggedCount: number };
  confirmReview: (
    txId: string,
    category: Category | null,
    direction?: TransactionDirection
  ) => void;
  skipReview: (txId: string) => void;
  undoLastReview: () => void;
  updateTransaction: (
    txId: string,
    patch: Partial<Pick<Transaction, 'category' | 'direction' | 'excluded' | 'recipient' | 'reviewStatus'>>
  ) => void;
  deleteMerchantRule: (ruleId: string) => void;
  saveGoal: (goal: Omit<Goal, 'id' | 'userId'>) => void;
  clearGoal: () => void;
  completeOnboardingOnly: () => void;
}

const MoolaContext = createContext<MoolaContextValue | null>(null);

const PREF_REDUCED_MOTION_KEY = 'moola_pref_reduced_motion';

export function MoolaProvider({ children }: { children: ReactNode }) {
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [dataMode, setDataMode] = useState<DataMode>('empty');

  // Real imported receipts stay strictly ephemeral in memory (never written to localStorage).
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [merchantRules, setMerchantRules] = useState<MerchantRule[]>([]);
  const [worldProgress, setWorldProgress] = useState<WorldProgress>({
    userId: 'local-user',
    reviewedUniqueIds: [],
    unlockedItemIds: [],
  });
  const [goal, setGoal] = useState<Goal | null>(null);
  const [importSession, setImportSession] = useState<ImportSession | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [sessionUnlocks, setSessionUnlocks] = useState<string[]>([]);
  const [lastToast, setLastToast] = useState<string | null>(null);
  const [preferredCurrency, setPreferredCurrency] = useState<string>('NGN');

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PREF_REDUCED_MOTION_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    } catch {
      return false;
    }
  });

  const toggleReducedMotion = useCallback(() => {
    setReducedMotion((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PREF_REDUCED_MOTION_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const clearToast = useCallback(() => setLastToast(null), []);

  const startDemoMode = useCallback(() => {
    const demo = createDemoState();
    setTransactions(demo.transactions);
    setMerchantRules(demo.merchantRules);
    setWorldProgress(demo.worldProgress);
    setGoal(demo.goal);
    setDataMode('demo');
    setImportSession({
      id: `sess-${Date.now()}`,
      source: 'demo',
      dateRange: 'Last 48 hours',
      lastSync: new Date().toISOString(),
      parsedCount: demo.transactions.length,
      skippedCount: 0,
      errorCount: 0,
    });
    setUndoStack([]);
    setSessionUnlocks([]);
    setHasCompletedOnboarding(true);
    setActiveTab('today');
    setLastToast('Loaded synthetic Nigerian demo receipts');
  }, []);

  const startEmptyMode = useCallback(() => {
    setTransactions([]);
    setMerchantRules([]);
    setWorldProgress({ userId: 'ephemeral-user', reviewedUniqueIds: [], unlockedItemIds: [] });
    setGoal(null);
    setImportSession(null);
    setUndoStack([]);
    setSessionUnlocks([]);
    setDataMode('ephemeral');
    setHasCompletedOnboarding(true);
    setActiveTab('today');
  }, []);

  const resetDemoData = useCallback(() => {
    startDemoMode();
  }, [startDemoMode]);

  const clearAllData = useCallback(() => {
    setTransactions([]);
    setMerchantRules([]);
    setWorldProgress({ userId: 'ephemeral-user', reviewedUniqueIds: [], unlockedItemIds: [] });
    setGoal(null);
    setImportSession(null);
    setUndoStack([]);
    setSessionUnlocks([]);
    setDataMode('empty');
    setLastToast('Cleared all imported session data');
  }, []);

  const completeOnboardingOnly = useCallback(() => {
    setHasCompletedOnboarding(true);
  }, []);

  const importTransaction = useCallback(
    (
      draft: Omit<Transaction, 'id' | 'userId' | 'createdAt'>,
      sourceType: ImportSession['source']
    ): { added: boolean; duplicateReason?: string; warning?: string } => {
      const dedupe = checkDuplicateTransaction(draft, transactions);
      if (dedupe.status === 'exact_duplicate') {
        setImportSession((prev) => ({
          id: prev?.id ?? `sess-${Date.now()}`,
          source: sourceType,
          dateRange: 'Current session',
          lastSync: new Date().toISOString(),
          parsedCount: prev?.parsedCount ?? 0,
          skippedCount: (prev?.skippedCount ?? 0) + 1,
          errorCount: prev?.errorCount ?? 0,
        }));
        return { added: false, duplicateReason: dedupe.reason };
      }

      const newTx: Transaction = {
        ...draft,
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: dataMode === 'demo' ? 'demo-user' : 'ephemeral-user',
        createdAt: new Date().toISOString(),
        potentialDuplicateOf:
          dedupe.status === 'potential_duplicate' ? dedupe.matchedId : null,
      };

      setTransactions((prev) => [newTx, ...prev]);
      if (dataMode === 'empty') {
        setDataMode('ephemeral');
      }
      setPreferredCurrency(newTx.currency.toUpperCase());
      setImportSession((prev) => ({
        id: `sess-${Date.now()}`,
        source: sourceType,
        dateRange: 'Current session',
        lastSync: new Date().toISOString(),
        parsedCount: (prev?.parsedCount ?? 0) + 1,
        skippedCount: prev?.skippedCount ?? 0,
        errorCount: prev?.errorCount ?? 0,
      }));
      setHasCompletedOnboarding(true);

      const warning =
        dedupe.status === 'potential_duplicate'
          ? `Flagged as possible duplicate (${dedupe.reason})`
          : undefined;
      setLastToast(warning ?? `Added ${newTx.recipient}`);
      return { added: true, warning };
    },
    [dataMode, transactions]
  );

  const importBatchTransactions = useCallback(
    (
      drafts: Array<Omit<Transaction, 'id' | 'userId' | 'createdAt'>>,
      sourceType: ImportSession['source']
    ): { addedCount: number; skippedDuplicates: number; flaggedCount: number } => {
      const running = [...transactions];
      const newOnes: Transaction[] = [];
      let skippedDuplicates = 0;
      let flaggedCount = 0;

      for (const draft of drafts) {
        const dedupe = checkDuplicateTransaction(draft, running);
        if (dedupe.status === 'exact_duplicate') {
          skippedDuplicates += 1;
          continue;
        }
        if (dedupe.status === 'potential_duplicate') {
          flaggedCount += 1;
        }
        const tx: Transaction = {
          ...draft,
          id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          userId: dataMode === 'demo' ? 'demo-user' : 'ephemeral-user',
          createdAt: new Date().toISOString(),
          potentialDuplicateOf:
            dedupe.status === 'potential_duplicate' ? dedupe.matchedId : null,
        };
        newOnes.push(tx);
        running.unshift(tx);
      }

      if (newOnes.length > 0) {
        setTransactions((prev) => [...newOnes, ...prev]);
        if (dataMode === 'empty') {
          setDataMode('ephemeral');
        }
        setPreferredCurrency(newOnes[0].currency.toUpperCase());
        setHasCompletedOnboarding(true);
      }

      setImportSession((prev) => ({
        id: `sess-${Date.now()}`,
        source: sourceType,
        dateRange: 'Gmail / Batch session',
        lastSync: new Date().toISOString(),
        parsedCount: (prev?.parsedCount ?? 0) + newOnes.length,
        skippedCount: (prev?.skippedCount ?? 0) + skippedDuplicates,
        errorCount: prev?.errorCount ?? 0,
      }));

      setLastToast(
        newOnes.length > 0
          ? `Imported ${newOnes.length} receipt(s)${skippedDuplicates > 0 ? ` (${skippedDuplicates} duplicate skipped)` : ''}`
          : `All ${skippedDuplicates} receipt(s) were already in your ledger`
      );

      return { addedCount: newOnes.length, skippedDuplicates, flaggedCount };
    },
    [dataMode, transactions]
  );

  const confirmReview = useCallback(
    (txId: string, category: Category | null, direction?: TransactionDirection) => {
      const target = transactions.find((t) => t.id === txId);
      if (!target) return;

      const nextDirection = direction ?? target.direction;
      const wasReviewedBefore = worldProgress.reviewedUniqueIds.includes(txId);

      setUndoStack((prev) => [
        ...prev,
        {
          transactionId: txId,
          prevCategory: target.category,
          prevDirection: target.direction,
          prevReviewStatus: target.reviewStatus,
          prevExcluded: target.excluded,
          wasNewlyReviewedUnique: !wasReviewedBefore,
        },
      ]);

      setTransactions((prev) =>
        prev.map((t) =>
          t.id === txId
            ? {
                ...t,
                category: nextDirection === 'debit' ? category : null,
                categoryConfidence:
                  nextDirection === 'debit' && category ? 'high' : t.categoryConfidence,
                direction: nextDirection,
                reviewStatus: 'confirmed',
                excluded: nextDirection === 'transfer' && t.isInternalTransfer ? true : t.excluded,
              }
            : t
        )
      );

      // Learn merchant rule when debit + category confirmed
      if (nextDirection === 'debit' && category) {
        const normalized = normalizeMerchantName(target.recipient);
        if (normalized.length >= 3) {
          setMerchantRules((prev) => {
            const existing = prev.find((r) => r.normalizedMerchant === normalized);
            if (existing) {
              return prev.map((r) =>
                r.id === existing.id
                  ? {
                      ...r,
                      category,
                      confirmationCount: r.confirmationCount + 1,
                    }
                  : r
              );
            }
            return [
              ...prev,
              {
                id: `rule-${Date.now()}`,
                userId: target.userId,
                normalizedMerchant: normalized,
                displayMerchant: target.recipient,
                category,
                confirmationCount: 1,
              },
            ];
          });
        }
      }

      // Deterministic unique review progress (never farms on repeat edits)
      if (!wasReviewedBefore) {
        const prevWorld = deriveWorldState(transactions, worldProgress, goal);
        const nextTransactions = transactions.map((t) =>
          t.id === txId
            ? {
                ...t,
                category: nextDirection === 'debit' ? category : null,
                reviewStatus: 'confirmed' as const,
                direction: nextDirection,
              }
            : t
        );
        const nextProgress: WorldProgress = {
          ...worldProgress,
          reviewedUniqueIds: [...worldProgress.reviewedUniqueIds, txId],
        };
        const nextWorld = deriveWorldState(nextTransactions, nextProgress, goal);

        const newlyUnlocked: string[] = [];
        nextWorld.buildings.forEach((b, i) => {
          if (b.unlocked && !prevWorld.buildings[i]?.unlocked) {
            newlyUnlocked.push(b.buildingName);
          }
        });
        nextWorld.decorations.forEach((d, i) => {
          if (d.unlocked && !prevWorld.decorations[i]?.unlocked) {
            newlyUnlocked.push(d.name);
          }
        });
        if (newlyUnlocked.length > 0) {
          setSessionUnlocks((prev) => Array.from(new Set([...prev, ...newlyUnlocked])));
        }

        setWorldProgress(nextProgress);
      }
    },
    [goal, transactions, worldProgress]
  );

  const skipReview = useCallback(
    (txId: string) => {
      const target = transactions.find((t) => t.id === txId);
      if (!target) return;

      setUndoStack((prev) => [
        ...prev,
        {
          transactionId: txId,
          prevCategory: target.category,
          prevDirection: target.direction,
          prevReviewStatus: target.reviewStatus,
          prevExcluded: target.excluded,
          wasNewlyReviewedUnique: false,
        },
      ]);

      // Skipped items keep no fabricated category and remain visible in totals.
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === txId
            ? {
                ...t,
                category: target.categoryConfidence === 'unknown' ? null : target.category,
                reviewStatus: 'skipped',
              }
            : t
        )
      );
    },
    [transactions]
  );

  const undoLastReview = useCallback(() => {
    const entry = undoStack[undoStack.length - 1];
    if (!entry) return;

    setUndoStack((prev) => prev.slice(0, -1));
    setTransactions((prev) =>
      prev.map((t) =>
        t.id === entry.transactionId
          ? {
              ...t,
              category: entry.prevCategory,
              direction: entry.prevDirection,
              reviewStatus: entry.prevReviewStatus,
              excluded: entry.prevExcluded,
            }
          : t
      )
    );
    if (entry.wasNewlyReviewedUnique) {
      setWorldProgress((prev) => ({
        ...prev,
        reviewedUniqueIds: prev.reviewedUniqueIds.filter((id) => id !== entry.transactionId),
      }));
    }
    setLastToast('Undid last review action');
  }, [undoStack]);

  const updateTransaction = useCallback(
    (
      txId: string,
      patch: Partial<Pick<Transaction, 'category' | 'direction' | 'excluded' | 'recipient' | 'reviewStatus'>>
    ) => {
      setTransactions((prev) =>
        prev.map((t) => (t.id === txId ? { ...t, ...patch } : t))
      );
    },
    []
  );

  const deleteMerchantRule = useCallback((ruleId: string) => {
    setMerchantRules((prev) => prev.filter((r) => r.id !== ruleId));
  }, []);

  const saveGoal = useCallback(
    (nextGoal: Omit<Goal, 'id' | 'userId'>) => {
      setGoal({
        ...nextGoal,
        id: goal?.id ?? `goal-${Date.now()}`,
        userId: dataMode === 'demo' ? 'demo-user' : 'ephemeral-user',
      });
      setLastToast('Updated self-reported savings goal');
    },
    [dataMode, goal?.id]
  );

  const clearGoal = useCallback(() => {
    setGoal(null);
  }, []);

  const ledgerSummary = useMemo(() => summarizeLedger(transactions), [transactions]);

  const activeCurrency = useMemo(() => {
    if (ledgerSummary.currencies.includes(preferredCurrency)) {
      return preferredCurrency;
    }
    return ledgerSummary.currencies[0] ?? 'NGN';
  }, [ledgerSummary.currencies, preferredCurrency]);

  const pendingTransactions = useMemo(
    () =>
      transactions.filter(
        (t) => t.reviewStatus === 'pending' && !t.excluded && t.status !== 'failed'
      ),
    [transactions]
  );

  const worldState = useMemo(
    () => deriveWorldState(transactions, worldProgress, goal),
    [transactions, worldProgress, goal]
  );

  const value: MoolaContextValue = {
    hasCompletedOnboarding,
    activeTab,
    setActiveTab,
    dataMode,
    transactions,
    merchantRules,
    worldProgress,
    goal,
    importSession,
    reducedMotion,
    toggleReducedMotion,
    activeCurrency,
    setActiveCurrency: setPreferredCurrency,
    ledgerSummary,
    worldState,
    pendingTransactions,
    sessionUnlocks,
    canUndo: undoStack.length > 0,
    lastToast,
    clearToast,
    startDemoMode,
    startEmptyMode,
    resetDemoData,
    clearAllData,
    importTransaction,
    importBatchTransactions,
    confirmReview,
    skipReview,
    undoLastReview,
    updateTransaction,
    deleteMerchantRule,
    saveGoal,
    clearGoal,
    completeOnboardingOnly,
  };

  return <MoolaContext.Provider value={value}>{children}</MoolaContext.Provider>;
}

export function useMoola() {
  const ctx = useContext(MoolaContext);
  if (!ctx) throw new Error('useMoola must be used within MoolaProvider');
  return ctx;
}
