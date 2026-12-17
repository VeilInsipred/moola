import { Download, Eye, Shield, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { buildInsight } from '../domain/ledger';
import { formatMoney } from '../domain/money';
import { CATEGORIES, type Category } from '../domain/types';
import { useMoola } from '../state/MoolaContext';

const PERSONALITIES: Record<Category, { title: string; line: string }> = {
  Food: {
    title: 'Culinary Explorer',
    line: 'You value good meals, quick spots, and fuel for busy days.',
  },
  Transport: {
    title: 'City Mover',
    line: 'Always in motion across town—keeping rides clear and intentional.',
  },
  Bills: {
    title: 'Steady Anchor',
    line: 'Essentials come first—power, data, and core utilities stay handled.',
  },
  Education: {
    title: 'Curious Builder',
    line: 'Investing attention in books, tools, and steady learning.',
  },
  Shopping: {
    title: 'Curated Picker',
    line: 'Intentional everyday finds without losing track of the big picture.',
  },
  Leisure: {
    title: 'Balanced Unwinder',
    line: 'Making room for rest, film, and downtime alongside responsibilities.',
  },
  Health: {
    title: 'Care-First Keeper',
    line: 'Prioritizing wellbeing and staying ahead of routine care.',
  },
  Other: {
    title: 'Quiet Observer',
    line: 'Flexible flow across categories with zero guesswork.',
  },
};

export function InsightsScreen() {
  const {
    ledgerSummary,
    activeCurrency,
    setActiveCurrency,
    merchantRules,
    deleteMerchantRule,
    worldState,
    setActiveTab,
  } = useMoola();

  const [sharePreviewOpen, setSharePreviewOpen] = useState(false);

  const bucket = ledgerSummary.totalsByCurrency[activeCurrency];
  const insight = buildInsight(ledgerSummary, activeCurrency, formatMoney);

  const categoryRows = useMemo(() => {
    if (!bucket) return [];
    const maxVal = Math.max(
      1,
      ...CATEGORIES.map((c) => bucket.byCategory[c])
    );
    return CATEGORIES.map((cat) => ({
      category: cat,
      amountMinor: bucket.byCategory[cat],
      pct:
        bucket.confirmedSpendingMinor > 0
          ? Math.round((bucket.byCategory[cat] / bucket.confirmedSpendingMinor) * 100)
          : 0,
      barPct: Math.round((bucket.byCategory[cat] / maxVal) * 100),
    }))
      .filter((r) => r.amountMinor > 0)
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }, [bucket]);

  const personality = insight.topCategory
    ? PERSONALITIES[insight.topCategory]
    : {
        title: 'Clarity Seeker',
        line: 'Building awareness one verified receipt at a time.',
      };

  const handleExportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background (Forest)
    ctx.fillStyle = '#163D2B';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle card frame
    ctx.fillStyle = '#F8F7F0';
    ctx.beginPath();
    ctx.roundRect(48, 56, 624, 788, 36);
    ctx.fill();

    // Wordmark
    ctx.fillStyle = '#163D2B';
    ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('moola.', 96, 132);

    ctx.fillStyle = '#647569';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Money feels different here.', 96, 168);

    // Pill badge
    ctx.fillStyle = '#D5F77A';
    ctx.beginPath();
    ctx.roundRect(96, 224, 240, 44, 22);
    ctx.fill();
    ctx.fillStyle = '#19231E';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Town Level ${worldState.level}`, 124, 253);

    // Personality headline
    ctx.fillStyle = '#19231E';
    ctx.font = '800 52px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(personality.title, 96, 355);

    ctx.fillStyle = '#647569';
    ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
    const words = personality.line.split(' ');
    let line = '';
    let y = 415;
    for (const w of words) {
      const test = `${line}${w} `;
      if (ctx.measureText(test).width > 520) {
        ctx.fillText(line.trim(), 96, y);
        line = `${w} `;
        y += 34;
      } else {
        line = test;
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), 96, y);

    // Privacy-safe category tags (NO amounts, NO merchants)
    ctx.fillStyle = '#163D2B';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Confirmed rhythms:', 96, 540);

    const topCats = categoryRows.slice(0, 3).map((r) => r.category);
    const displayCats = topCats.length > 0 ? topCats : ['Awareness'];
    displayCats.forEach((cat, idx) => {
      const cx = 96 + idx * 176;
      ctx.fillStyle = '#DDE8D3';
      ctx.beginPath();
      ctx.roundRect(cx, 570, 160, 48, 24);
      ctx.fill();
      ctx.fillStyle = '#163D2B';
      ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(cat, cx + 24, 601);
    });

    ctx.fillStyle = '#647569';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${worldState.reviewedUniqueCount} receipts clarified · Zero amounts shared`,
      96,
      780
    );

    const link = document.createElement('a');
    link.download = 'moola-money-personality.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="screen-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 className="page-heading">Insights</h1>
          <p className="caption" style={{ margin: '2px 0 0' }}>
            Built only from receipts you confirmed
          </p>
        </div>
        {ledgerSummary.currencies.length > 1 && (
          <div style={{ display: 'flex', gap: 6 }}>
            {ledgerSummary.currencies.map((c) => (
              <button
                key={c}
                type="button"
                className={`pill-chip ${c === activeCurrency ? 'active' : ''}`}
                style={{ minHeight: 30, fontSize: 12 }}
                onClick={() => setActiveCurrency(c)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Editorial Insight Highlight */}
      <section className="card-forest" style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <Sparkles size={16} color="#D5F77A" />
          <span style={{ fontSize: 12, fontWeight: 700, color: '#D5F77A' }}>
            {activeCurrency} Summary
          </span>
        </div>
        <h2 className="section-heading" style={{ color: '#FFFFFF', marginBottom: 4 }}>
          {insight.headline}
        </h2>
        <p style={{ margin: 0, fontSize: 13.5, color: '#DDE8D3' }}>{insight.detail}</p>
      </section>

      {/* Escape-inspired Category Distribution Card */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <h2 className="card-heading">Confirmed by category</h2>
          <span className="caption tabular">
            {bucket ? formatMoney(bucket.confirmedSpendingMinor, activeCurrency) : '₦0'}
          </span>
        </div>

        {categoryRows.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '16px 8px' }}>
            <p className="caption" style={{ fontSize: 13.5, marginBottom: 12 }}>
              No confirmed categories yet. Skipped and unknown items stay out of category
              rankings until you verify them.
            </p>
            {ledgerSummary.pendingReviewCount > 0 && (
              <button
                type="button"
                className="pill-btn pill-btn-lime"
                onClick={() => setActiveTab('review')}
              >
                Review {ledgerSummary.pendingReviewCount} pending
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {categoryRows.map((row) => (
              <div key={row.category}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 5,
                    fontSize: 13.5,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700 }}>
                    <CategoryIcon category={row.category} size={15} />
                    {row.category}
                  </span>
                  <span className="tabular" style={{ fontWeight: 700 }}>
                    {formatMoney(row.amountMinor, activeCurrency)}{' '}
                    <span className="caption">({row.pct}%)</span>
                  </span>
                </div>
                <div
                  style={{
                    height: 9,
                    borderRadius: 9999,
                    background: 'var(--surface-muted)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.max(6, row.barPct)}%`,
                      borderRadius: 9999,
                      background: 'var(--brand-primary)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Privacy-Safe Share Card (P1) */}
      <section className="card-sage">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <Shield size={16} color="var(--brand-primary)" />
            Privacy-safe story card
          </div>
          <span className="caption">No amounts or merchants</span>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-primary)' }}>
          Share your money archetype (<strong>{personality.title}</strong>) without exposing
          balances, Naira amounts, or recipient names.
        </p>

        {sharePreviewOpen && (
          <div
            style={{
              background: 'var(--brand-primary)',
              color: '#FFFFFF',
              borderRadius: 20,
              padding: 18,
              marginBottom: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <span className="wordmark" style={{ color: '#D5F77A', fontSize: 18 }}>
                moola.
              </span>
              <span
                className="pill-chip"
                style={{
                  minHeight: 24,
                  fontSize: 11,
                  background: 'rgba(213, 247, 122, 0.2)',
                  color: '#D5F77A',
                  borderColor: 'transparent',
                }}
              >
                Level {worldState.level}
              </span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>
              {personality.title}
            </div>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#DDE8D3' }}>
              {personality.line}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(categoryRows.slice(0, 3).length > 0
                ? categoryRows.slice(0, 3).map((r) => r.category)
                : ['Mindful start']
              ).map((label) => (
                <span
                  key={label}
                  className="pill-chip"
                  style={{ minHeight: 26, fontSize: 11, background: '#FFFFFF' }}
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="pill-btn pill-btn-outline"
            style={{ flex: 1 }}
            onClick={() => setSharePreviewOpen((v) => !v)}
          >
            <Eye size={15} /> {sharePreviewOpen ? 'Hide preview' : 'Preview card'}
          </button>
          <button
            type="button"
            className="pill-btn pill-btn-primary"
            style={{ flex: 1 }}
            onClick={handleExportPng}
          >
            <Download size={15} /> Export PNG
          </button>
        </div>
      </section>

      {/* Learned Merchant Rules */}
      {merchantRules.length > 0 && (
        <section className="card">
          <h2 className="card-heading" style={{ marginBottom: 4 }}>
            Learned merchant patterns
          </h2>
          <p className="caption" style={{ margin: '0 0 10px' }}>
            Confirmed merchants pre-suggest categories on future imports.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {merchantRules.map((rule) => (
              <div
                key={rule.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: 12,
                  background: 'var(--background)',
                  border: '1px solid var(--border)',
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{rule.displayMerchant}</div>
                  <div className="caption">
                    Suggests {rule.category} · {rule.confirmationCount}x confirmed
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Remove learned rule for ${rule.displayMerchant}`}
                  onClick={() => deleteMerchantRule(rule.id)}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9999,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
