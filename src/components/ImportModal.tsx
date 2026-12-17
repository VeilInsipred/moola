import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle2, FileText, Lock, Mail, PlusCircle, Upload, X } from 'lucide-react';
import { useMemo, useState, type ChangeEvent } from 'react';
import { SAMPLE_RECEIPT_PRESETS } from '../domain/fixtures';
import { formatMoney, parseMajorStringToMinor } from '../domain/money';
import { parseReceiptText } from '../domain/parser';
import {
  CATEGORIES,
  type Category,
  type TransactionDirection,
  type TransactionStatus,
} from '../domain/types';
import { useMoola } from '../state/MoolaContext';

type ImportTab = 'paste' | 'manual' | 'gmail';

export function ImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { merchantRules, importTransaction, reducedMotion } = useMoola();
  const [tab, setTab] = useState<ImportTab>('paste');

  // Paste / upload state
  const [rawText, setRawText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overrideRecipient, setOverrideRecipient] = useState<string | null>(null);
  const [overrideCategory, setOverrideCategory] = useState<Category | null>(null);
  const [overrideDirection, setOverrideDirection] = useState<TransactionDirection | null>(null);

  // Manual entry state
  const [manualAmount, setManualAmount] = useState('');
  const [manualCurrency, setManualCurrency] = useState('NGN');
  const [manualRecipient, setManualRecipient] = useState('');
  const [manualDirection, setManualDirection] = useState<TransactionDirection>('debit');
  const [manualCategory, setManualCategory] = useState<Category | ''>('');

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseReceiptText(rawText, merchantRules);
  }, [rawText, merchantRules]);

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
        setOverrideRecipient(null);
        setOverrideCategory(null);
        setOverrideDirection(null);
        setErrorMsg(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveParsed = () => {
    if (!parsed?.ok || !parsed.transaction) {
      setErrorMsg('Please paste supported receipt text or switch to Manual Entry.');
      return;
    }

    const tx = {
      ...parsed.transaction,
      recipient: (overrideRecipient ?? parsed.transaction.recipient).trim() || 'Unlisted recipient',
      direction: overrideDirection ?? parsed.transaction.direction,
      category:
        (overrideDirection ?? parsed.transaction.direction) === 'debit'
          ? (overrideCategory ?? parsed.transaction.category)
          : null,
      reviewStatus: 'pending' as const,
    };

    const result = importTransaction(tx, 'paste');
    if (!result.added) {
      setErrorMsg(`Duplicate blocked: ${result.duplicateReason}`);
      return;
    }

    setRawText('');
    setOverrideRecipient(null);
    setOverrideCategory(null);
    setOverrideDirection(null);
    setErrorMsg(null);
    onClose();
  };

  const handleSaveManual = () => {
    const minor = parseMajorStringToMinor(manualAmount);
    if (minor === null || minor <= 0) {
      setErrorMsg('Enter a valid amount greater than 0.');
      return;
    }
    const cleanRecipient = manualRecipient.trim();
    if (!cleanRecipient) {
      setErrorMsg('Enter a merchant or recipient name.');
      return;
    }

    const status: TransactionStatus = 'completed';
    const result = importTransaction(
      {
        source: 'Manual Entry',
        sourceMessageId: null,
        reference: null,
        amountMinor: minor,
        currency: manualCurrency,
        occurredAt: new Date().toISOString(),
        recipient: cleanRecipient,
        direction: manualDirection,
        status,
        category: manualDirection === 'debit' && manualCategory ? manualCategory : null,
        categoryConfidence: manualCategory ? 'high' : 'unknown',
        reviewStatus: manualCategory ? 'confirmed' : 'pending',
        excluded: false,
      },
      'manual'
    );

    if (!result.added) {
      setErrorMsg(`Duplicate blocked: ${result.duplicateReason}`);
      return;
    }

    setManualAmount('');
    setManualRecipient('');
    setManualCategory('');
    setErrorMsg(null);
    onClose();
  };

  const switchToManualWithDraft = () => {
    if (parsed?.draft) {
      setManualCurrency(parsed.draft.currency || 'NGN');
      setManualRecipient(parsed.draft.recipient || '');
      setManualDirection(parsed.draft.direction || 'debit');
    }
    setErrorMsg(null);
    setTab('manual');
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            background: 'rgba(25, 35, 30, 0.45)',
            backdropFilter: 'blur(4px)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Import receipt"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { y: 40, opacity: 0 }}
            animate={reducedMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 32, stiffness: 360 }}
            style={{
              width: '100%',
              maxWidth: 430,
              maxHeight: '90dvh',
              overflowY: 'auto',
              background: 'var(--background)',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: '20px 20px 28px',
              borderTop: '1px solid var(--border)',
              boxShadow: '0 -12px 40px rgba(0,0,0,0.18)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <div>
                <h2 className="section-heading">Add receipt</h2>
                <p className="caption" style={{ margin: '2px 0 0' }}>
                  Ephemeral session parsing · never stored in browser storage
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close import sheet"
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

            {/* Pill switcher */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, overflowX: 'auto' }}>
              <button
                type="button"
                className={`pill-chip ${tab === 'paste' ? 'active' : ''}`}
                onClick={() => {
                  setTab('paste');
                  setErrorMsg(null);
                }}
              >
                <FileText size={14} /> Paste / File
              </button>
              <button
                type="button"
                className={`pill-chip ${tab === 'manual' ? 'active' : ''}`}
                onClick={() => {
                  setTab('manual');
                  setErrorMsg(null);
                }}
              >
                <PlusCircle size={14} /> Manual entry
              </button>
              <button
                type="button"
                className={`pill-chip ${tab === 'gmail' ? 'active' : ''}`}
                onClick={() => {
                  setTab('gmail');
                  setErrorMsg(null);
                }}
              >
                <Mail size={14} /> Gmail
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: '#FCECE9',
                  border: '1px solid rgba(198, 93, 80, 0.35)',
                  color: '#8E352B',
                  fontSize: 13,
                  fontWeight: 500,
                  marginBottom: 12,
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {tab === 'paste' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 6,
                    }}
                  >
                    <span className="caption">Try a sample Nigerian receipt:</span>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--brand-primary)',
                        cursor: 'pointer',
                      }}
                    >
                      <Upload size={13} /> Upload .txt / .eml
                      <input
                        type="file"
                        accept=".txt,.eml,text/plain"
                        onChange={handleFileUpload}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>
                  <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
                    {SAMPLE_RECEIPT_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className="pill-chip"
                        style={{ fontSize: 12, minHeight: 32, padding: '0 10px' }}
                        onClick={() => {
                          setRawText(preset.rawText);
                          setOverrideRecipient(null);
                          setOverrideCategory(null);
                          setOverrideDirection(null);
                          setErrorMsg(null);
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  className="textarea-field"
                  aria-label="Receipt text"
                  placeholder="Paste a GTBank, Access, OPay, Kuda, Paystack, or Flutterwave alert..."
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    setOverrideRecipient(null);
                    setOverrideCategory(null);
                    setOverrideDirection(null);
                    setErrorMsg(null);
                  }}
                />

                {parsed && !parsed.ok && (
                  <div className="card" style={{ borderColor: 'rgba(198, 93, 80, 0.4)' }}>
                    <p style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 600, color: '#8E352B' }}>
                      {parsed.reason}
                    </p>
                    <button
                      type="button"
                      className="pill-btn pill-btn-outline"
                      style={{ width: '100%' }}
                      onClick={switchToManualWithDraft}
                    >
                      Fill fields manually instead
                    </button>
                  </div>
                )}

                {parsed?.ok && parsed.transaction && (
                  <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 12,
                          fontWeight: 700,
                          color: 'var(--success)',
                        }}
                      >
                        <CheckCircle2 size={14} /> Parsed from {parsed.transaction.source}
                      </span>
                      <span className="caption">
                        {parsed.transaction.reference ?? 'No ref'}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                      }}
                    >
                      <strong className="tabular" style={{ fontSize: 26, fontWeight: 800 }}>
                        {formatMoney(
                          parsed.transaction.amountMinor,
                          parsed.transaction.currency
                        )}
                      </strong>
                      <span
                        className="pill-chip"
                        style={{
                          minHeight: 26,
                          fontSize: 11,
                          background:
                            parsed.transaction.status === 'failed'
                              ? '#FCECE9'
                              : parsed.transaction.status === 'pending'
                                ? '#FEF5DF'
                                : 'var(--brand-secondary)',
                        }}
                      >
                        {parsed.transaction.status} ·{' '}
                        {overrideDirection ?? parsed.transaction.direction}
                      </span>
                    </div>

                    {parsed.warnings.length > 0 && (
                      <div
                        style={{
                          fontSize: 12,
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: '#FEF7E0',
                          color: '#6C5313',
                        }}
                      >
                        {parsed.warnings.map((w, idx) => (
                          <div key={idx}>{w}</div>
                        ))}
                      </div>
                    )}

                    <div>
                      <label className="caption" htmlFor="parsed-recipient">
                        Recipient (editable)
                      </label>
                      <input
                        id="parsed-recipient"
                        className="input-field"
                        value={overrideRecipient ?? parsed.transaction.recipient}
                        onChange={(e) => setOverrideRecipient(e.target.value)}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <div>
                        <label className="caption" htmlFor="parsed-direction">
                          Type
                        </label>
                        <select
                          id="parsed-direction"
                          className="select-field"
                          value={overrideDirection ?? parsed.transaction.direction}
                          onChange={(e) =>
                            setOverrideDirection(e.target.value as TransactionDirection)
                          }
                        >
                          <option value="debit">Expense (Debit)</option>
                          <option value="credit">Income (Credit)</option>
                          <option value="transfer">Transfer</option>
                          <option value="refund">Refund</option>
                        </select>
                      </div>
                      <div>
                        <label className="caption" htmlFor="parsed-category">
                          Category
                        </label>
                        <select
                          id="parsed-category"
                          className="select-field"
                          disabled={(overrideDirection ?? parsed.transaction.direction) !== 'debit'}
                          value={overrideCategory ?? parsed.transaction.category ?? ''}
                          onChange={(e) =>
                            setOverrideCategory((e.target.value || null) as Category | null)
                          }
                        >
                          <option value="">Unknown (review later)</option>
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
                      className="pill-btn pill-btn-primary"
                      style={{ width: '100%', marginTop: 4 }}
                      onClick={handleSaveParsed}
                    >
                      Add to ledger
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === 'manual' && (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 8 }}>
                  <div>
                    <label className="caption" htmlFor="manual-currency">
                      Currency
                    </label>
                    <select
                      id="manual-currency"
                      className="select-field"
                      value={manualCurrency}
                      onChange={(e) => setManualCurrency(e.target.value)}
                    >
                      <option value="NGN">NGN (₦)</option>
                      <option value="USD">USD ($)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                  </div>
                  <div>
                    <label className="caption" htmlFor="manual-amount">
                      Amount
                    </label>
                    <input
                      id="manual-amount"
                      className="input-field tabular"
                      inputMode="decimal"
                      placeholder="4500.00"
                      value={manualAmount}
                      onChange={(e) => setManualAmount(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="caption" htmlFor="manual-recipient">
                    Merchant or recipient
                  </label>
                  <input
                    id="manual-recipient"
                    className="input-field"
                    placeholder="e.g., Mama Put Kitchen"
                    value={manualRecipient}
                    onChange={(e) => setManualRecipient(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label className="caption" htmlFor="manual-direction">
                      Type
                    </label>
                    <select
                      id="manual-direction"
                      className="select-field"
                      value={manualDirection}
                      onChange={(e) =>
                        setManualDirection(e.target.value as TransactionDirection)
                      }
                    >
                      <option value="debit">Expense</option>
                      <option value="credit">Income</option>
                      <option value="transfer">Transfer</option>
                      <option value="refund">Refund</option>
                    </select>
                  </div>
                  <div>
                    <label className="caption" htmlFor="manual-category">
                      Category
                    </label>
                    <select
                      id="manual-category"
                      className="select-field"
                      disabled={manualDirection !== 'debit'}
                      value={manualCategory}
                      onChange={(e) => setManualCategory(e.target.value as Category | '')}
                    >
                      <option value="">Review later</option>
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
                  className="pill-btn pill-btn-primary"
                  style={{ width: '100%' }}
                  onClick={handleSaveManual}
                >
                  Save transaction
                </button>
              </div>
            )}

            {tab === 'gmail' && (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                    <Lock size={15} color="var(--brand-primary)" /> Gmail Receipt Sync
                  </span>
                  <span
                    className="pill-chip"
                    style={{ minHeight: 26, fontSize: 11, background: 'var(--surface-muted)' }}
                  >
                    Not configured
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Automatic inbox sync requires a server-side OAuth backend with restricted{' '}
                  <code>gmail.readonly</code> scope. Moola never claims to restrict OAuth to
                  receipts alone—when enabled, it filters by known payment senders and date
                  window, parses bodies ephemerally, and lets you disconnect or delete anytime.
                </p>
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--surface-muted)',
                    fontSize: 12.5,
                  }}
                >
                  In this static frontend build, inbox OAuth is disabled. Use{' '}
                  <strong>Paste / File (.eml)</strong> to parse real email receipts safely in
                  memory.
                </div>
                <button
                  type="button"
                  className="pill-btn pill-btn-primary"
                  onClick={() => setTab('paste')}
                >
                  Use Paste / .eml Import instead
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
