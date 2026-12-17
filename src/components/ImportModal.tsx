import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  PlusCircle,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { GMAIL_APPS_SCRIPT, parseBatchInput } from '../domain/batchParser';
import { SAMPLE_RECEIPT_PRESETS } from '../domain/fixtures';
import { formatMoney, parseMajorStringToMinor } from '../domain/money';
import {
  CATEGORIES,
  type Category,
  type TransactionDirection,
  type TransactionStatus,
} from '../domain/types';
import { useMoola } from '../state/MoolaContext';

export type ImportTab = 'gmail' | 'paste' | 'manual';

const SAMPLE_GMAIL_BUNDLE = JSON.stringify([
  {
    messageId: 'gmail-demo-gtb-01',
    from: 'GeNS@gtbank.com',
    subject: 'GTBank Debit Alert',
    date: new Date().toISOString(),
    body: 'Acct: 012***8901\nAmt: NGN14,500.00 DR\nDesc: POS/CHICKEN REPUBLIC LEKKI\nAvail Bal: NGN245,100.00\nRef: GTB992831',
  },
  {
    messageId: 'gmail-demo-opay-02',
    from: 'alerts@opayweb.com',
    subject: 'OPay Transfer Successful',
    date: new Date().toISOString(),
    body: 'Transfer of ₦7,500.00 to TUNDE ADEYEMI successful. Fee: ₦10.00. Bal: ₦48,190.00. Ref: OPY202612170041',
  },
  {
    messageId: 'gmail-demo-paystack-03',
    from: 'receipts@paystack.com',
    subject: 'Your receipt from Bolt Ride',
    date: new Date().toISOString(),
    body: 'Paid to: Bolt Ride Lagos\nAmount: NGN 3,400.00\nStatus: Successful\nReference: PSK_BOLT_7721',
  },
]);

export function ImportModal({
  open,
  initialTab = 'paste',
  onClose,
}: {
  open: boolean;
  initialTab?: ImportTab;
  onClose: () => void;
}) {
  const { merchantRules, importTransaction, importBatchTransactions, transactions, reducedMotion } =
    useMoola();
  const [tab, setTab] = useState<ImportTab>(initialTab);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setErrorMsg(null);
    }
  }, [open, initialTab]);

  // Escape closes the sheet, matching standard modal behavior
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Paste / Gmail batch state
  const [rawText, setRawText] = useState('');
  const [gmailOutput, setGmailOutput] = useState('');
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

  const pasteBatch = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseBatchInput(rawText, transactions, merchantRules);
  }, [rawText, transactions, merchantRules]);

  const gmailBatch = useMemo(() => {
    if (!gmailOutput.trim()) return null;
    return parseBatchInput(gmailOutput, transactions, merchantRules);
  }, [gmailOutput, transactions, merchantRules]);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GMAIL_APPS_SCRIPT);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      setErrorMsg('Clipboard blocked — you can select and copy the script box manually.');
    }
  };

  const handleMultiFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    try {
      const contents = await Promise.all(files.map((f) => f.text()));
      const combined = contents.join('\n\n---\n\n');
      setRawText(combined);
      setOverrideRecipient(null);
      setOverrideCategory(null);
      setOverrideDirection(null);
      setErrorMsg(null);
    } catch {
      setErrorMsg('Could not read one or more selected files.');
    }
    e.target.value = '';
  };

  const handleSaveBatch = (sourceText: string, mode: 'gmail' | 'paste') => {
    const summary = parseBatchInput(sourceText, transactions, merchantRules);
    const uniqueDrafts = summary.items
      .filter((item) => item.duplicateStatus !== 'exact_duplicate')
      .map((item) => item.tx);

    if (uniqueDrafts.length === 0) {
      setErrorMsg(
        summary.items.length > 0
          ? 'Every receipt in this batch is already in your ledger (duplicates blocked).'
          : 'No valid receipt amounts found. Check the text or use Manual Entry.'
      );
      return;
    }

    // Apply single-item edits if only 1 item in Paste mode
    if (mode === 'paste' && uniqueDrafts.length === 1 && summary.kind === 'single_text') {
      const single = uniqueDrafts[0];
      const nextDir = overrideDirection ?? single.direction;
      uniqueDrafts[0] = {
        ...single,
        recipient: (overrideRecipient ?? single.recipient).trim() || 'Unlisted recipient',
        direction: nextDir,
        category: nextDir === 'debit' ? (overrideCategory ?? single.category) : null,
      };
    }

    importBatchTransactions(uniqueDrafts, mode === 'gmail' ? 'file' : 'paste');
    if (mode === 'gmail') {
      setGmailOutput('');
    } else {
      setRawText('');
      setOverrideRecipient(null);
      setOverrideCategory(null);
      setOverrideDirection(null);
    }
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

  const singleItem =
    pasteBatch?.kind === 'single_text' && pasteBatch.items.length === 1
      ? pasteBatch.items[0]
      : null;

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
                <h2 className="section-heading">Import receipts</h2>
                <p className="caption" style={{ margin: '2px 0 0' }}>
                  Real-time ephemeral parsing · zero browser storage of receipts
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
            <div className="h-scroll" style={{ display: 'flex', gap: 8, marginBottom: 16, overflowX: 'auto' }}>
              <button
                type="button"
                className={`pill-chip ${tab === 'gmail' ? 'active' : ''}`}
                onClick={() => {
                  setTab('gmail');
                  setErrorMsg(null);
                }}
              >
                <Mail size={14} /> Gmail Bridge
              </button>
              <button
                type="button"
                className={`pill-chip ${tab === 'paste' ? 'active' : ''}`}
                onClick={() => {
                  setTab('paste');
                  setErrorMsg(null);
                }}
              >
                <FileText size={14} /> Paste / .eml
              </button>
              <button
                type="button"
                className={`pill-chip ${tab === 'manual' ? 'active' : ''}`}
                onClick={() => {
                  setTab('manual');
                  setErrorMsg(null);
                }}
              >
                <PlusCircle size={14} /> Manual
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
                  background: 'var(--surface-error)',
                  border: '1px solid rgba(198, 93, 80, 0.35)',
                  color: 'var(--ink-error)',
                  fontSize: 13,
                  fontWeight: 500,
                  marginBottom: 12,
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TAB 1: GMAIL APPS SCRIPT BRIDGE (Zero GCP setup!) */}
            {tab === 'gmail' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="card-sage" style={{ padding: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                    <ShieldCheck size={16} color="var(--brand-primary)" />
                    Pull real Gmail receipts without Cloud Console
                  </div>
                  <p className="caption" style={{ margin: 0, fontSize: 12.5, color: 'var(--text-primary)' }}>
                    Runs safely inside your own Google account via Apps Script—no Google Cloud
                    OAuth approval needed. Reads mail with a read-only Gmail scope (nothing is
                    sent, deleted or changed), searches Nigerian bank & fintech senders from
                    the last 30 days, and also writes a readable table to a
                    “Moola Gmail Export” sheet.
                  </p>
                </div>

                {/* 3 Simple Steps */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    Step 1 · Copy the sender-filtered script
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="pill-btn pill-btn-primary"
                      style={{ flex: 1, minHeight: 40, fontSize: 13.5 }}
                      onClick={handleCopyScript}
                    >
                      {copiedScript ? <Check size={15} /> : <Copy size={15} />}
                      {copiedScript ? 'Copied script!' : 'Copy Gmail Script'}
                    </button>
                    <a
                      href="https://script.google.com/home/start"
                      target="_blank"
                      rel="noreferrer"
                      className="pill-btn pill-btn-outline"
                      style={{ minHeight: 40, fontSize: 13, textDecoration: 'none' }}
                    >
                      Open Apps Script <ExternalLink size={13} />
                    </a>
                  </div>

                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>
                    Step 2 · Run it in script.google.com & copy the log
                  </div>
                  <p className="caption" style={{ margin: 0, fontSize: 12.5 }}>
                    Click <strong>New project</strong> → paste → run <strong>testConnection</strong>{' '}
                    first (approve the read-only prompt; it must end with{' '}
                    <strong>===MOOLA_TEST_OK===</strong>), then run{' '}
                    <strong>exportMoolaReceipts</strong> and copy the log output.
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: 4,
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 700 }}>
                      Step 3 · Paste log output here
                    </span>
                    <button
                      type="button"
                      className="pill-chip"
                      style={{ minHeight: 28, fontSize: 11.5 }}
                      onClick={() => {
                        setGmailOutput(SAMPLE_GMAIL_BUNDLE);
                        setErrorMsg(null);
                      }}
                    >
                      Load sample Gmail log
                    </button>
                  </div>

                  <textarea
                    className="textarea-field"
                    style={{ minHeight: 96, fontSize: 12.5 }}
                    aria-label="Gmail Apps Script output"
                    placeholder="Paste the log between ===MOOLA_START=== and ===MOOLA_END=== (or a JSON array) from script.google.com..."
                    value={gmailOutput}
                    onChange={(e) => {
                      setGmailOutput(e.target.value);
                      setErrorMsg(null);
                    }}
                  />
                </div>

                {gmailBatch && (
                  <BatchPreviewCard
                    batch={gmailBatch}
                    onImport={() => handleSaveBatch(gmailOutput, 'gmail')}
                  />
                )}
              </div>
            )}

            {/* TAB 2: PASTE / MULTI-.EML UPLOAD */}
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
                    <span className="caption">1-tap Nigerian sample alerts:</span>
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
                      <Upload size={13} /> Upload .eml / .txt (batch)
                      <input
                        type="file"
                        multiple
                        accept=".txt,.eml,.json,text/plain,application/json"
                        onChange={handleMultiFileUpload}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>
                  <div className="h-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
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
                  placeholder="Paste one or more GTBank, OPay, Kuda, Paystack, or Flutterwave alerts (separate multiple with ---)..."
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    setOverrideRecipient(null);
                    setOverrideCategory(null);
                    setOverrideDirection(null);
                    setErrorMsg(null);
                  }}
                />

                {pasteBatch && pasteBatch.items.length === 0 && pasteBatch.errors.length > 0 && (
                  <div className="card" style={{ borderColor: 'rgba(198, 93, 80, 0.4)' }}>
                    <p style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 600, color: 'var(--ink-error)' }}>
                      {pasteBatch.errors[0].reason}
                    </p>
                    <button
                      type="button"
                      className="pill-btn pill-btn-outline"
                      style={{ width: '100%' }}
                      onClick={() => setTab('manual')}
                    >
                      Fill fields manually instead
                    </button>
                  </div>
                )}

                {singleItem && (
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
                        <CheckCircle2 size={14} /> Parsed from {singleItem.tx.source}
                      </span>
                      <span className="caption">
                        {singleItem.tx.reference ?? 'No ref'}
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
                        {formatMoney(singleItem.tx.amountMinor, singleItem.tx.currency)}
                      </strong>
                      <span
                        className="pill-chip"
                        style={{
                          minHeight: 26,
                          fontSize: 11,
                          background:
                            singleItem.tx.status === 'failed'
                              ? 'var(--surface-error)'
                              : singleItem.tx.status === 'pending'
                                ? 'var(--surface-caution)'
                                : 'var(--brand-secondary)',
                        }}
                      >
                        {singleItem.tx.status} · {overrideDirection ?? singleItem.tx.direction}
                      </span>
                    </div>

                    {singleItem.warnings.length > 0 && (
                      <div
                        style={{
                          fontSize: 12,
                          padding: '8px 10px',
                          borderRadius: 10,
                          background: 'var(--surface-warning)',
                          color: 'var(--ink-warning)',
                        }}
                      >
                        {singleItem.warnings.map((w, idx) => (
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
                        value={overrideRecipient ?? singleItem.tx.recipient}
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
                          value={overrideDirection ?? singleItem.tx.direction}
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
                          disabled={(overrideDirection ?? singleItem.tx.direction) !== 'debit'}
                          value={overrideCategory ?? singleItem.tx.category ?? ''}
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
                      onClick={() => handleSaveBatch(rawText, 'paste')}
                    >
                      Add to ledger
                    </button>
                  </div>
                )}

                {pasteBatch && !singleItem && pasteBatch.items.length > 0 && (
                  <BatchPreviewCard
                    batch={pasteBatch}
                    onImport={() => handleSaveBatch(rawText, 'paste')}
                  />
                )}
              </div>
            )}

            {/* TAB 3: MANUAL ENTRY */}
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function BatchPreviewCard({
  batch,
  onImport,
}: {
  batch: ReturnType<typeof parseBatchInput>;
  onImport: () => void;
}) {
  const uniqueItems = batch.items.filter((i) => i.duplicateStatus !== 'exact_duplicate');
  const exactDupes = batch.items.length - uniqueItems.length;

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--success)' }}>
          Found {uniqueItems.length} new receipt(s)
        </span>
        <span className="caption">
          {exactDupes > 0 ? `${exactDupes} duplicate skipped` : `${batch.errors.length} skipped`}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 165, overflowY: 'auto' }}>
        {batch.items.map((item, idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '7px 10px',
              borderRadius: 10,
              background:
                item.duplicateStatus === 'exact_duplicate'
                  ? 'var(--surface-muted)'
                  : 'var(--background)',
              opacity: item.duplicateStatus === 'exact_duplicate' ? 0.6 : 1,
              fontSize: 12.5,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.tx.recipient}
              </div>
              <div className="caption" style={{ fontSize: 11 }}>
                {item.tx.source} ·{' '}
                {item.duplicateStatus === 'exact_duplicate'
                  ? 'Duplicate (skipped)'
                  : item.tx.category ?? 'Unknown (needs review)'}
              </div>
            </div>
            <strong className="tabular" style={{ flexShrink: 0, marginLeft: 8 }}>
              {formatMoney(item.tx.amountMinor, item.tx.currency)}
            </strong>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="pill-btn pill-btn-primary"
        disabled={uniqueItems.length === 0}
        onClick={onImport}
      >
        Import {uniqueItems.length} receipt{uniqueItems.length === 1 ? '' : 's'}
      </button>
    </div>
  );
}
