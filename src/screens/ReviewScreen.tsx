import { motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  RotateCcw,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { buildInsight } from '../domain/ledger';
import { formatMoney } from '../domain/money';
import {
  CATEGORIES,
  type Category,
  type Transaction,
  type TransactionDirection,
} from '../domain/types';
import { useMoola } from '../state/MoolaContext';

const TYPE_OPTIONS: Array<{ id: TransactionDirection; label: string }> = [
  { id: 'debit', label: 'Expense' },
  { id: 'credit', label: 'Income' },
  { id: 'transfer', label: 'Transfer' },
  { id: 'refund', label: 'Refund' },
];

export function ReviewScreen({ onOpenImport }: { onOpenImport: () => void }) {
  const {
    pendingTransactions,
    confirmReview,
    skipReview,
    undoLastReview,
    canUndo,
    reducedMotion,
    worldState,
    sessionUnlocks,
    ledgerSummary,
    activeCurrency,
    setActiveTab,
  } = useMoola();

  const currentTx = pendingTransactions[0] ?? null;
  const nextTx = pendingTransactions[1] ?? null;

  // Reset per card: only pre-select if parser had a supported suggestion or rule; unknown stays null!
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedDirection, setSelectedDirection] = useState<TransactionDirection>('debit');
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [initialQueueSize, setInitialQueueSize] = useState<number>(pendingTransactions.length);

  useEffect(() => {
    if (pendingTransactions.length > initialQueueSize) {
      setInitialQueueSize(pendingTransactions.length);
    }
    if (pendingTransactions.length === 0) {
      setInitialQueueSize(0);
    }
  }, [pendingTransactions.length, initialQueueSize]);

  useEffect(() => {
    if (currentTx) {
      setSelectedCategory(currentTx.category);
      setSelectedDirection(currentTx.direction);
      setHintMessage(null);
    }
  }, [currentTx?.id]);

  const canConfirm =
    currentTx !== null &&
    (selectedDirection !== 'debit' || selectedCategory !== null);

  const handleConfirm = useCallback(() => {
    if (!currentTx) return;
    if (selectedDirection === 'debit' && !selectedCategory) {
      setHintMessage('Pick a category chip below first, or skip this item.');
      return;
    }
    try {
      navigator.vibrate?.(12);
    } catch {
      // ignore unsupported vibration
    }
    confirmReview(currentTx.id, selectedCategory, selectedDirection);
  }, [confirmReview, currentTx, selectedCategory, selectedDirection]);

  const handleSkip = useCallback(() => {
    if (!currentTx) return;
    try {
      navigator.vibrate?.(8);
    } catch {
      // ignore
    }
    skipReview(currentTx.id);
  }, [currentTx, skipReview]);

  // Keyboard shortcuts: Left = Skip, Right = Confirm, 1-8 = Category chips
  useEffect(() => {
    if (!currentTx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // Never hijack keys from form controls or while a sheet/modal is open —
      // arrows inside the import sheet must not review cards behind it.
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable ||
        target.closest('[role="dialog"]')
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleConfirm();
      } else if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        if (CATEGORIES[idx]) {
          setSelectedDirection('debit');
          setSelectedCategory(CATEGORIES[idx]);
          setHintMessage(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTx, handleConfirm, handleSkip]);

  const completedInSession = Math.max(0, initialQueueSize - pendingTransactions.length);
  const progressPct =
    initialQueueSize > 0
      ? Math.round((completedInSession / initialQueueSize) * 100)
      : 100;

  const insight = useMemo(
    () => buildInsight(ledgerSummary, activeCurrency, formatMoney),
    [ledgerSummary, activeCurrency]
  );

  return (
    <div
      className="screen-scroll"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        color: '#FFFFFF',
      }}
    >
      {/* Top Bar */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 className="page-heading" style={{ color: '#FFFFFF' }}>
            Review
          </h1>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#DDE8D3' }}>
            {pendingTransactions.length > 0
              ? `${pendingTransactions.length} left · Swipe or tap to clarify`
              : 'All caught up'}
          </p>
        </div>

        <button
          type="button"
          className="pill-chip"
          disabled={!canUndo}
          onClick={undoLastReview}
          style={{
            background: 'rgba(255,255,255,0.12)',
            color: '#FFFFFF',
            borderColor: 'rgba(255,255,255,0.2)',
            opacity: canUndo ? 1 : 0.4,
          }}
        >
          <RotateCcw size={14} /> Undo
        </button>
      </header>

      {/* Progress Bar */}
      {initialQueueSize > 0 && (
        <div
          aria-label={`Review progress ${progressPct}%`}
          style={{
            height: 6,
            borderRadius: 9999,
            background: 'rgba(255, 255, 255, 0.16)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${Math.max(8, progressPct)}%`,
              background: 'var(--brand-accent)',
              borderRadius: 9999,
              transition: reducedMotion ? 'none' : 'width 240ms ease',
            }}
          />
        </div>
      )}

      {/* Active Swipe Stack */}
      {currentTx ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
          <div style={{ position: 'relative', minHeight: 230 }}>
            {nextTx && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: '10px 10px -8px 10px',
                  background: 'var(--surface-muted)',
                  borderRadius: 24,
                  opacity: 0.72,
                  transform: 'scale(0.96)',
                }}
              />
            )}

            <SwipeReceiptCard
              key={currentTx.id}
              tx={currentTx}
              selectedCategory={selectedCategory}
              selectedDirection={selectedDirection}
              canConfirm={canConfirm}
              reducedMotion={reducedMotion}
              onSwipeLeft={handleSkip}
              onSwipeRight={handleConfirm}
              onRejectedConfirm={() =>
                setHintMessage('Pick a category chip below first, or swipe left to skip.')
              }
            />
          </div>

          {hintMessage && (
            <div
              role="status"
              style={{
                padding: '8px 12px',
                borderRadius: 12,
                background: 'rgba(245, 213, 120, 0.18)',
                border: '1px solid rgba(245, 213, 120, 0.45)',
                color: 'var(--brand-reward)',
                fontSize: 12.5,
                fontWeight: 600,
                textAlign: 'center',
              }}
            >
              {hintMessage}
            </div>
          )}

          {/* Transaction Type Row */}
          <div className="h-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
            {TYPE_OPTIONS.map((opt) => {
              const active = selectedDirection === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className="pill-chip"
                  onClick={() => {
                    setSelectedDirection(opt.id);
                    setHintMessage(null);
                  }}
                  style={{
                    minHeight: 34,
                    fontSize: 12,
                    background: active ? '#DDE8D3' : 'rgba(255,255,255,0.1)',
                    color: active ? '#19231E' : '#FFFFFF',
                    borderColor: active ? '#DDE8D3' : 'rgba(255,255,255,0.18)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Explicit Category Picker Chips */}
          {selectedDirection === 'debit' && (
            <div>
              <div
                style={{
                  fontSize: 12,
                  color: '#DDE8D3',
                  marginBottom: 8,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>Select category</span>
                <span className="kbd-hint">Keys 1–8 · ← Skip · → Confirm</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 8,
                }}
              >
                {CATEGORIES.map((cat) => {
                  const isSelected = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setHintMessage(null);
                      }}
                      style={{
                        minHeight: 54,
                        borderRadius: 14,
                        padding: '6px 4px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        fontSize: 11.5,
                        fontWeight: 700,
                        background: isSelected
                          ? 'var(--brand-accent)'
                          : 'rgba(255, 255, 255, 0.1)',
                        color: isSelected ? 'var(--text-primary)' : '#FFFFFF',
                        border: isSelected
                          ? '1.5px solid #FFFFFF'
                          : '1px solid rgba(255,255,255,0.15)',
                        transition: 'transform 100ms ease, background-color 120ms ease',
                      }}
                    >
                      <CategoryIcon category={cat} size={16} />
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tap Alternatives (Required 44px+) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 10, marginTop: 4 }}>
            <button
              type="button"
              className="pill-btn"
              onClick={handleSkip}
              style={{
                background: 'rgba(255,255,255,0.12)',
                color: '#FFFFFF',
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              <ArrowLeft size={16} /> Skip
            </button>
            <button
              type="button"
              className="pill-btn pill-btn-lime"
              onClick={handleConfirm}
              style={{
                opacity: canConfirm ? 1 : 0.6,
              }}
            >
              <Check size={17} strokeWidth={2.5} /> Confirm <ArrowRight size={16} />
            </button>
          </div>
        </div>
      ) : (
        /* Completion / Empty State */
        <div
          className="card"
          style={{
            background: 'var(--background)',
            color: 'var(--text-primary)',
            padding: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            marginTop: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                background: 'var(--brand-accent)',
                color: 'var(--brand-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={22} />
            </div>
            <div>
              <h2 className="section-heading">Review queue clear</h2>
              <p className="caption" style={{ margin: 0 }}>
                Town Level {worldState.level} · {worldState.reviewedUniqueCount} unique receipts reviewed
              </p>
            </div>
          </div>

          <div className="card-sage" style={{ padding: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{insight.headline}</div>
            <div className="caption" style={{ fontSize: 13 }}>{insight.detail}</div>
          </div>

          {sessionUnlocks.length > 0 && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 16,
                background: 'var(--surface-warning)',
                border: '1px solid var(--brand-reward)',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-warning)', marginBottom: 6 }}>
                New in your 3D city from this review:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {sessionUnlocks.map((label) => (
                  <span
                    key={label}
                    className="pill-chip"
                    style={{ minHeight: 26, fontSize: 12, background: '#FFFFFF' }}
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              className="pill-btn pill-btn-primary"
              onClick={() => setActiveTab('world')}
            >
              <Building2 size={17} /> See your 3D World
            </button>
            <button
              type="button"
              className="pill-btn pill-btn-outline"
              onClick={onOpenImport}
            >
              <SkipForward size={16} /> Import another receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SwipeReceiptCard({
  tx,
  selectedCategory,
  selectedDirection,
  canConfirm,
  reducedMotion,
  onSwipeLeft,
  onSwipeRight,
  onRejectedConfirm,
}: {
  tx: Transaction;
  selectedCategory: Category | null;
  selectedDirection: TransactionDirection;
  canConfirm: boolean;
  reducedMotion: boolean;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onRejectedConfirm: () => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-180, 0, 180], [-8, 0, 8]);
  const confirmOpacity = useTransform(x, [25, 110], [0, 1]);
  const skipOpacity = useTransform(x, [-110, -25], [1, 0]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const swipeRight = info.offset.x > 95 || info.velocity.x > 520;
    const swipeLeft = info.offset.x < -95 || info.velocity.x < -520;

    if (swipeLeft) {
      onSwipeLeft();
      return;
    }
    if (swipeRight) {
      if (canConfirm) {
        onSwipeRight();
      } else {
        onRejectedConfirm();
      }
    }
  };

  const formattedDate = new Date(tx.occurredAt).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <motion.div
      drag={reducedMotion ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.5}
      style={{
        x: reducedMotion ? 0 : x,
        rotate: reducedMotion ? 0 : rotate,
        background: '#FFFFFF',
        color: 'var(--text-primary)',
        borderRadius: 24,
        padding: 20,
        minHeight: 224,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxShadow: '0 18px 40px rgba(0, 0, 0, 0.22)',
        position: 'relative',
        cursor: reducedMotion ? 'default' : 'grab',
        touchAction: 'pan-y',
      }}
      whileDrag={{ cursor: 'grabbing', scale: 1.01 }}
      onDragEnd={handleDragEnd}
      initial={reducedMotion ? { opacity: 0 } : { scale: 0.96, y: 12, opacity: 0 }}
      animate={reducedMotion ? { opacity: 1 } : { scale: 1, y: 0, opacity: 1 }}
      transition={{ type: 'spring', damping: 24, stiffness: 300 }}
    >
      {/* Directional drag badges */}
      {!reducedMotion && (
        <>
          <motion.span
            style={{
              opacity: confirmOpacity,
              position: 'absolute',
              top: 16,
              right: 16,
              padding: '4px 10px',
              borderRadius: 9999,
              background: canConfirm ? 'var(--brand-accent)' : 'var(--surface-caution)',
              color: 'var(--text-primary)',
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            {canConfirm ? 'Confirm' : 'Pick category'}
          </motion.span>
          <motion.span
            style={{
              opacity: skipOpacity,
              position: 'absolute',
              top: 16,
              left: 16,
              padding: '4px 10px',
              borderRadius: 9999,
              background: 'var(--surface-error)',
              color: 'var(--ink-error)',
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            Skip
          </motion.span>
        </>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span
          className="pill-chip"
          style={{ minHeight: 28, fontSize: 11.5, background: 'var(--surface-muted)' }}
        >
          {tx.source}
        </span>
        <span className="caption">{formattedDate}</span>
      </div>

      <div style={{ margin: '16px 0' }}>
        <div className="hero-amount" style={{ color: 'var(--brand-primary)' }}>
          {formatMoney(tx.amountMinor, tx.currency)}
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 6 }}>{tx.recipient}</div>
        {tx.reference && (
          <div className="caption" style={{ marginTop: 2 }}>
            Ref: {tx.reference}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 12,
          borderTop: '1px solid var(--border)',
        }}
      >
        {selectedDirection !== 'debit' ? (
          <span
            className="pill-chip"
            style={{ minHeight: 30, fontSize: 12, background: 'var(--brand-secondary)' }}
          >
            Marked as {selectedDirection}
          </span>
        ) : selectedCategory ? (
          <span
            className="pill-chip lime-active"
            style={{ minHeight: 30, fontSize: 12 }}
          >
            <CategoryIcon category={selectedCategory} size={14} />
            {selectedCategory}
            {tx.categoryConfidence === 'suggested' && tx.category === selectedCategory
              ? ' (suggested)'
              : tx.categoryConfidence === 'high' && tx.category === selectedCategory
                ? ' (learned)'
                : ''}
          </span>
        ) : (
          <span
            className="pill-chip"
            style={{
              minHeight: 30,
              fontSize: 12,
              background: 'var(--surface-warning)',
              borderColor: 'var(--brand-reward)',
              color: 'var(--ink-warning)',
            }}
          >
            Unknown purpose · choose below
          </span>
        )}
      </div>
    </motion.div>
  );
}
