import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Bus,
  FileText,
  HeartPulse,
  Lock,
  Mail,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useState } from 'react';
import { useMoola } from '../state/MoolaContext';

const ORBIT_ITEMS = [
  { label: 'Food', icon: Utensils, bg: '#FFFFFF', fg: '#163D2B', angle: -90 },
  { label: 'Transit', icon: Bus, bg: '#DDE8D3', fg: '#163D2B', angle: -45 },
  { label: 'Receipts', icon: FileText, bg: '#FFFFFF', fg: '#19231E', angle: 0 },
  { label: 'World', icon: Building2, bg: '#D5F77A', fg: '#19231E', angle: 45 },
  { label: 'Study', icon: BookOpen, bg: '#FFFFFF', fg: '#163D2B', angle: 90 },
  { label: 'Health', icon: HeartPulse, bg: '#F5D578', fg: '#19231E', angle: 135 },
  { label: 'Clarity', icon: Sparkles, bg: '#FFFFFF', fg: '#163D2B', angle: 180 },
  { label: 'Private', icon: Lock, bg: '#DDE8D3', fg: '#163D2B', angle: 225 },
];

export function OnboardingScreen({
  onOpenImport,
}: {
  onOpenImport: (tab?: 'gmail' | 'paste' | 'manual') => void;
}) {
  const { startDemoMode, startEmptyMode, reducedMotion } = useMoola();
  const [step, setStep] = useState<'promise' | 'source'>('promise');

  if (step === 'promise') {
    return (
      <div
        className="screen-scroll no-nav"
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          paddingTop: 28,
          paddingBottom: 28,
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <span className="wordmark" style={{ fontSize: 24 }}>
            moola.
          </span>
        </div>

        {/* Escape-inspired orbital cluster around miniature city emblem */}
        <div
          style={{
            position: 'relative',
            width: 280,
            height: 280,
            margin: '16px auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          aria-hidden="true"
        >
          {/* Subtle orbital ring */}
          <div
            style={{
              position: 'absolute',
              width: 210,
              height: 210,
              borderRadius: '50%',
              border: '1px dashed rgba(22, 61, 43, 0.16)',
            }}
          />

          {/* Center miniature island badge */}
          <motion.div
            initial={reducedMotion ? undefined : { scale: 0.9, opacity: 0 }}
            animate={reducedMotion ? undefined : { scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            style={{
              width: 102,
              height: 102,
              borderRadius: 28,
              background: 'var(--brand-primary)',
              color: '#FFFFFF',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 18px 36px rgba(22, 61, 43, 0.22)',
              zIndex: 2,
            }}
          >
            <Building2 size={32} color="#D5F77A" strokeWidth={2} />
            <span style={{ fontSize: 11, fontWeight: 700, marginTop: 6, color: '#DDE8D3' }}>
              Your 3D City
            </span>
          </motion.div>

          {/* 8 orbiting tiles */}
          {ORBIT_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const rad = (item.angle * Math.PI) / 180;
            const radius = 106;
            const x = Math.cos(rad) * radius;
            const y = Math.sin(rad) * radius;
            return (
              <motion.div
                key={item.label}
                initial={reducedMotion ? undefined : { scale: 0.6, opacity: 0 }}
                animate={reducedMotion ? undefined : { scale: 1, opacity: 1 }}
                transition={{
                  delay: reducedMotion ? 0 : 0.04 * idx,
                  type: 'spring',
                  damping: 22,
                  stiffness: 280,
                }}
                style={{
                  position: 'absolute',
                  left: `calc(50% + ${x}px - 24px)`,
                  top: `calc(50% + ${y}px - 24px)`,
                  width: 48,
                  height: 48,
                  borderRadius: 15,
                  background: item.bg,
                  color: item.fg,
                  border: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 6px 16px rgba(25, 35, 30, 0.07)',
                }}
              >
                <Icon size={20} strokeWidth={2} />
              </motion.div>
            );
          })}
        </div>

        {/* Bottom editorial headline & single primary pill CTA */}
        <div style={{ textAlign: 'center', padding: '0 8px' }}>
          <p className="caption" style={{ fontSize: 13, marginBottom: 8 }}>
            Money feels different here.
          </p>
          <h1
            className="page-heading"
            style={{ fontSize: 30, lineHeight: 1.12, marginBottom: 12 }}
          >
            Understand your money without doing the work
          </h1>
          <p
            style={{
              margin: '0 auto 22px',
              maxWidth: 320,
              fontSize: 14,
              color: 'var(--text-secondary)',
            }}
          >
            Turn payment receipts into quick swipe clarity and a calm 3D miniature city—never
            a spreadsheet chore.
          </p>

          <button
            type="button"
            className="pill-btn pill-btn-primary"
            style={{ width: '100%', height: 52, fontSize: 16 }}
            onClick={() => setStep('source')}
          >
            Get started <ArrowRight size={18} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="screen-scroll no-nav"
      style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 24 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="wordmark">moola.</span>
        <button
          type="button"
          className="pill-chip"
          onClick={() => setStep('promise')}
        >
          Back
        </button>
      </div>

      <div>
        <h1 className="page-heading" style={{ marginBottom: 6 }}>
          Choose how to start
        </h1>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>
          Moola reads payment receipts—never bank balances or credentials. Pick a mode below.
        </p>
      </div>

      {/* Option 1: Labeled Demo */}
      <div className="card-forest" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            className="pill-chip"
            style={{
              minHeight: 26,
              fontSize: 11,
              background: 'rgba(213, 247, 122, 0.2)',
              color: '#D5F77A',
              borderColor: 'rgba(213, 247, 122, 0.35)',
            }}
          >
            Synthetic Nigerian Demo
          </span>
          <span style={{ fontSize: 12, color: '#DDE8D3' }}>60s activation</span>
        </div>
        <div>
          <h2 className="section-heading" style={{ color: '#FFFFFF', marginBottom: 4 }}>
            Try live demo receipts
          </h2>
          <p style={{ margin: 0, fontSize: 13.5, color: '#DDE8D3' }}>
            Explore NGN alerts from Chowdeck, Bolt, IKEDC, and an unknown transfer—ready to
            swipe and grow your 3D town immediately.
          </p>
        </div>
        <button
          type="button"
          className="pill-btn pill-btn-lime"
          style={{ width: '100%' }}
          onClick={startDemoMode}
        >
          Launch demo workspace <ArrowRight size={17} />
        </button>
      </div>

      {/* Option 2: Real Ephemeral Import */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="card-heading">Import your own receipt</h2>
          <span
            className="pill-chip"
            style={{ minHeight: 26, fontSize: 11, background: 'var(--brand-secondary)' }}
          >
            Real parser
          </span>
        </div>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
          Paste GTBank, Access, OPay, Kuda, or Paystack text or upload a <code>.txt</code> /{' '}
          <code>.eml</code> file. Processed purely in session memory.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="pill-btn pill-btn-outline"
            style={{ flex: 1 }}
            onClick={() => {
              startEmptyMode();
              onOpenImport();
            }}
          >
            Paste or upload
          </button>
        </div>
      </div>

      {/* Option 3: Gmail Apps Script Bridge (Zero GCP setup) */}
      <div
        className="card"
        style={{
          background: 'var(--surface)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 15 }}>
            <Mail size={16} color="var(--brand-primary)" /> Connect Gmail (1-Min Bridge)
          </span>
          <span
            className="pill-chip"
            style={{ minHeight: 24, fontSize: 11, background: 'var(--brand-accent)' }}
          >
            Zero GCP setup
          </span>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
          Pull real payment alerts from your Gmail without Cloud Console approval. Runs a
          short sender-filtered script inside your own Google account and imports the receipts
          into memory.
        </p>
        <button
          type="button"
          className="pill-btn pill-btn-primary"
          onClick={() => {
            startEmptyMode();
            onOpenImport('gmail');
          }}
        >
          Sync via Gmail Bridge <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
