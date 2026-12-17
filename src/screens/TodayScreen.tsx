import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  EyeOff,
  FilePlus2,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { buildInsight } from '../domain/ledger';
import { formatMoney } from '../domain/money';
import { CATEGORIES, type Category, type Transaction, type TransactionDirection } from '../domain/types';
import { useMoola } from '../state/MoolaContext';

export function TodayScreen({ onOpenImport }: { onOpenImport: () => void }) {
  const {
    dataMode,
    transactions,
    ledgerSummary,
    activeCurrency,
    setActiveCurrency,
    pendingTransactions,
    worldState,
    setActiveTab,
    updateTransaction,
    resetDemoData,
    clearAllData,
    reducedMotion,
    toggleReducedMotion,
    importSession,
  } = useMoola();

  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [showPrivacySheet, setShowPrivacySheet] = useState(false);
  const [activityFilter, setActivityFilter] = useState<
    'all' | 'pending' | 'expenses' | 'income' | 'excluded'
  >('all');

  // Sheets are dismissible with Escape, like the import modal
  useEffect(() => {
    if (!selectedTx && !showPrivacySheet) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedTx(null);
        setShowPrivacySheet(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedTx, showPrivacySheet]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (activityFilter === 'pending') {
        return tx.reviewStatus === 'pending' && !tx.excluded && tx.status !== 'failed';
      }
      if (activityFilter === 'expenses') {
        return tx.direction === 'debit' && tx.status === 'completed' && !tx.excluded;
      }
      if (activityFilter === 'income') {
        return tx.direction === 'credit' || tx.direction === 'refund';
      }
      if (activityFilter === 'excluded') {
        return tx.excluded || tx.status === 'failed' || tx.status === 'pending';
      }
      return true;
    });
  }, [activityFilter, transactions]);

  const bucket = ledgerSummary.totalsByCurrency[activeCurrency];
  const insight = buildInsight(ledgerSummary, activeCurrency, formatMoney);

  const recordedSpending = bucket?.recordedSpendingMinor ?? 0;
  const recordedIncome = bucket?.recordedIncomeMinor ?? 0;
  const pendingAmount = bucket?.pendingMinor ?? 0;

  return (
    <div className="screen-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Escape-inspired clean top header */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="wordmark">moola.</span>
            <span
              className="pill-chip"
              style={{
                minHeight: 24,
                padding: '0 9px',
                fontSize: 11,
                background:
                  dataMode === 'demo' ? 'var(--brand-secondary)' : 'var(--surface)',
              }}
            >
              {dataMode === 'demo'
                ? 'Demo receipts'
                : dataMode === 'ephemeral'
                  ? 'Session import'
                  : 'Empty'}
            </span>
          </div>
          <p className="caption" style={{ margin: '4px 0 0' }}>
            {importSession
              ? `${ledgerSummary.dateRangeLabel} · ${ledgerSummary.sources.length} source(s)`
              : 'Ready for receipts'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPrivacySheet(true)}
          aria-label="Privacy, demo controls, and accessibility settings"
          style={{
            width: 44,
            height: 44,
            borderRadius: 9999,
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SlidersHorizontal size={18} />
        </button>
      </header>

      {/* Currency pills if multiple currencies exist (never summed together) */}
      {ledgerSummary.currencies.length > 1 && (
        <div className="h-scroll" style={{ display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto' }}>
          <span className="caption">Currency:</span>
          {ledgerSummary.currencies.map((curr) => (
            <button
              key={curr}
              type="button"
              className={`pill-chip ${curr === activeCurrency ? 'active' : ''}`}
              style={{ minHeight: 30, fontSize: 12 }}
              onClick={() => setActiveCurrency(curr)}
            >
              {curr}
            </button>
          ))}
        </div>
      )}

      {/* Forest Financial Hero */}
      <section className="card-forest" aria-label="Recorded spending summary">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: '#DDE8D3' }}>
            Recorded spending ({activeCurrency})
          </span>
          <span style={{ fontSize: 11.5, color: 'rgba(221, 232, 211, 0.85)' }}>
            Not bank balance
          </span>
        </div>

        <div className="hero-amount" style={{ marginBottom: 10 }}>
          {formatMoney(recordedSpending, activeCurrency)}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: 12.5,
            color: '#DDE8D3',
            marginBottom: pendingTransactions.length > 0 ? 14 : 0,
          }}
        >
          <span>
            Income: <strong className="tabular">{formatMoney(recordedIncome, activeCurrency)}</strong>
          </span>
          {pendingAmount > 0 && (
            <span>
              Pending: <strong className="tabular">{formatMoney(pendingAmount, activeCurrency)}</strong>
            </span>
          )}
          {bucket && bucket.failedCount > 0 && (
            <span>{bucket.failedCount} failed excluded</span>
          )}
        </div>

        {pendingTransactions.length > 0 ? (
          <button
            type="button"
            className="pill-btn pill-btn-lime"
            style={{ width: '100%' }}
            onClick={() => setActiveTab('review')}
          >
            Review {pendingTransactions.length} pending{' '}
            {pendingTransactions.length === 1 ? 'receipt' : 'receipts'}
            <ArrowRight size={17} />
          </button>
        ) : (
          transactions.length > 0 && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                fontWeight: 600,
                color: '#D5F77A',
                marginTop: 4,
              }}
            >
              <CheckCircle2 size={15} /> All imported receipts reviewed
            </div>
          )
        )}
      </section>

      {/* Honest Empty State */}
      {transactions.length === 0 && (
        <section className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
          <h2 className="section-heading" style={{ marginBottom: 6 }}>
            No receipts in this session yet
          </h2>
          <p className="caption" style={{ maxWidth: 290, margin: '0 auto 16px', fontSize: 13.5 }}>
            Paste a Nigerian bank/fintech alert, upload an <code>.eml</code> file, or load the
            synthetic demo pack.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="pill-btn pill-btn-primary"
              style={{ flex: 1 }}
              onClick={onOpenImport}
            >
              <FilePlus2 size={16} /> Import receipt
            </button>
            <button
              type="button"
              className="pill-btn pill-btn-outline"
              onClick={resetDemoData}
            >
              Try demo
            </button>
          </div>
        </section>
      )}

      {/* Sage Interactive City Preview */}
      <section className="card-sage">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 15,
                background: 'var(--brand-primary)',
                color: 'var(--brand-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Building2 size={22} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>
                Town Level {worldState.level}
              </div>
              <div className="caption">
                {worldState.reviewedUniqueCount} reviewed ·{' '}
                {worldState.buildings.filter((b) => b.unlocked).length} buildings unlocked
              </div>
            </div>
          </div>

          <button
            type="button"
            className="pill-chip"
            style={{ background: '#FFFFFF' }}
            onClick={() => setActiveTab('world')}
          >
            Open World <ArrowRight size={14} />
          </button>
        </div>
      </section>

      {/* Evidence-based Insight Card */}
      <section className="card" aria-label="Evidence-based insight">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background:
                insight.tone === 'attention' ? 'var(--surface-caution)' : 'var(--brand-secondary)',
              color: 'var(--brand-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Sparkles size={17} />
          </div>
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 2 }}>
              {insight.headline}
            </div>
            <p className="caption" style={{ margin: 0, fontSize: 13 }}>
              {insight.detail}
            </p>
          </div>
        </div>
      </section>

      {/* Recent Transactions */}
      {transactions.length > 0 && (
        <section>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <h2 className="section-heading">
              Recent activity
            </h2>
            <span className="caption">{filteredTransactions.length} shown</span>
          </div>

          <div className="h-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 10, paddingBottom: 2 }}>
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Needs review' },
                { id: 'expenses', label: 'Expenses' },
                { id: 'income', label: 'Income' },
                { id: 'excluded', label: 'Excluded / Failed' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={`pill-chip ${activityFilter === f.id ? 'active' : ''}`}
                style={{ minHeight: 30, fontSize: 12, padding: '0 12px' }}
                onClick={() => setActivityFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredTransactions.map((tx) => {
              const isCredit = tx.direction === 'credit' || tx.direction === 'refund';
              const dimmed = tx.excluded || tx.status === 'failed';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="card"
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    opacity: dimmed ? 0.65 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 13,
                        background:
                          tx.reviewStatus === 'pending'
                            ? 'var(--surface-caution)'
                            : 'var(--surface-muted)',
                        color: 'var(--brand-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <CategoryIcon category={tx.category} size={18} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 14.5,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {tx.recipient}
                      </div>
                      <div
                        className="caption"
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <span>{tx.source}</span>
                        <span>·</span>
                        <span>
                          {tx.category
                            ? tx.category
                            : tx.direction === 'credit'
                              ? 'Income'
                              : tx.direction === 'transfer'
                                ? 'Transfer'
                                : tx.direction === 'refund'
                                  ? 'Refund'
                                  : 'Unknown'}
                        </span>
                        {tx.status !== 'completed' && (
                          <span
                            style={{
                              color: tx.status === 'failed' ? 'var(--error)' : 'var(--ink-caution)',
                              fontWeight: 700,
                            }}
                          >
                            · {tx.status}
                          </span>
                        )}
                        {tx.excluded && <span>· excluded</span>}
                        {tx.potentialDuplicateOf && (
                          <span style={{ color: 'var(--ink-caution)', fontWeight: 700 }}>
                            · possible duplicate
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      className="tabular"
                      style={{
                        fontWeight: 700,
                        fontSize: 15,
                        color: isCredit ? 'var(--success)' : 'var(--text-primary)',
                        textDecoration: tx.status === 'failed' ? 'line-through' : 'none',
                      }}
                    >
                      {formatMoney(tx.amountMinor, tx.currency, {
                        signed: true,
                        direction: tx.direction,
                      })}
                    </div>
                    <div className="caption" style={{ fontSize: 11 }}>
                      {tx.reviewStatus === 'pending'
                        ? 'Needs review'
                        : tx.reviewStatus === 'skipped'
                          ? 'Skipped'
                          : 'Confirmed'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Edit Transaction Sheet */}
      {selectedTx && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 65,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            background: 'rgba(25, 35, 30, 0.45)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Transaction details"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTx(null);
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 430,
              background: 'var(--background)',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: '20px 20px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 className="section-heading">{selectedTx.recipient}</h3>
                <p className="caption" style={{ margin: 0 }}>
                  {selectedTx.source} · {selectedTx.reference ?? 'No reference'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close transaction details"
                onClick={() => setSelectedTx(null)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 9999,
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="caption">Amount</span>
              <strong className="tabular" style={{ fontSize: 22 }}>
                {formatMoney(selectedTx.amountMinor, selectedTx.currency)}
              </strong>
            </div>

            {selectedTx.potentialDuplicateOf && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--surface-warning)',
                  color: 'var(--ink-warning)',
                  fontSize: 12.5,
                }}
              >
                <AlertTriangle size={16} />
                Flagged as a possible duplicate. You can exclude it from totals below.
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label className="caption" htmlFor="edit-tx-dir">
                  Type
                </label>
                <select
                  id="edit-tx-dir"
                  className="select-field"
                  value={selectedTx.direction}
                  onChange={(e) => {
                    const nextDir = e.target.value as TransactionDirection;
                    updateTransaction(selectedTx.id, { direction: nextDir });
                    setSelectedTx({ ...selectedTx, direction: nextDir });
                  }}
                >
                  <option value="debit">Expense</option>
                  <option value="credit">Income</option>
                  <option value="transfer">Transfer</option>
                  <option value="refund">Refund</option>
                </select>
              </div>
              <div>
                <label className="caption" htmlFor="edit-tx-cat">
                  Category
                </label>
                <select
                  id="edit-tx-cat"
                  className="select-field"
                  disabled={selectedTx.direction !== 'debit'}
                  value={selectedTx.category ?? ''}
                  onChange={(e) => {
                    const nextCat = (e.target.value || null) as Category | null;
                    updateTransaction(selectedTx.id, {
                      category: nextCat,
                      reviewStatus: nextCat ? 'confirmed' : selectedTx.reviewStatus,
                    });
                    setSelectedTx({
                      ...selectedTx,
                      category: nextCat,
                      reviewStatus: nextCat ? 'confirmed' : selectedTx.reviewStatus,
                    });
                  }}
                >
                  <option value="">Unknown</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              className="pill-btn pill-btn-outline"
              onClick={() => {
                const next = !selectedTx.excluded;
                updateTransaction(selectedTx.id, { excluded: next });
                setSelectedTx({ ...selectedTx, excluded: next });
              }}
            >
              <EyeOff size={16} />
              {selectedTx.excluded ? 'Include back in totals' : 'Exclude from totals'}
            </button>
          </div>
        </div>
      )}

      {/* Privacy & Session Controls Sheet */}
      {showPrivacySheet && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 65,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            background: 'rgba(25, 35, 30, 0.45)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Privacy and preferences"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPrivacySheet(false);
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 430,
              background: 'var(--background)',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: '20px 20px 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 className="section-heading">Privacy & Controls</h3>
              <button
                type="button"
                aria-label="Close privacy controls"
                onClick={() => setShowPrivacySheet(false)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 9999,
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="card" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <ShieldCheck size={18} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Real pasted or uploaded receipts stay strictly in volatile memory for this tab
                only. Gmail OAuth is disabled in this static preview.
              </div>
            </div>

            <button
              type="button"
              className="pill-btn pill-btn-outline"
              style={{ justifyContent: 'space-between' }}
              onClick={toggleReducedMotion}
            >
              <span>Reduced motion</span>
              <strong>{reducedMotion ? 'On' : 'Off'}</strong>
            </button>

            <button
              type="button"
              className="pill-btn pill-btn-outline"
              onClick={() => {
                resetDemoData();
                setShowPrivacySheet(false);
              }}
            >
              <RefreshCw size={16} /> Reset / Load synthetic demo
            </button>

            <button
              type="button"
              className="pill-btn pill-btn-outline"
              style={{ color: 'var(--error)', borderColor: 'rgba(198, 93, 80, 0.35)' }}
              onClick={() => {
                clearAllData();
                setShowPrivacySheet(false);
              }}
            >
              <Trash2 size={16} /> Delete all session receipts
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
