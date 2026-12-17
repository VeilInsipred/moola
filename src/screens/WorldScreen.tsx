import { Award, Box, Layers, Pencil, Sparkles, X } from 'lucide-react';
import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { WorldFallback } from '../components/WorldFallback';
import { formatMoney, parseMajorStringToMinor } from '../domain/money';
import type { Category } from '../domain/types';
import { useMoola } from '../state/MoolaContext';

const LazyWorldCanvas = lazy(() =>
  import('../components/WorldCanvas').then((m) => ({ default: m.WorldCanvas }))
);

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('webgl2'))
    );
  } catch {
    return false;
  }
}

export function WorldScreen() {
  const {
    worldState,
    transactions,
    ledgerSummary,
    activeCurrency,
    goal,
    saveGoal,
    clearGoal,
    reducedMotion,
    pendingTransactions,
    setActiveTab,
  } = useMoola();

  const [webglReady, setWebglReady] = useState(false);
  const [prefer2DFallback, setPrefer2DFallback] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [editingGoal, setEditingGoal] = useState(false);

  const [goalTitle, setGoalTitle] = useState(goal?.title ?? 'Emergency Buffer');
  const [goalTarget, setGoalTarget] = useState(
    goal ? String(Math.round(goal.targetMinor / 100)) : '100000'
  );
  const [goalSaved, setGoalSaved] = useState(
    goal ? String(Math.round(goal.savedMinor / 100)) : '35000'
  );

  useEffect(() => {
    setWebglReady(detectWebGLSupport());
  }, []);

  const selectedBuilding = worldState.buildings.find((b) => b.category === selectedCategory) ?? null;
  const bucket = ledgerSummary.totalsByCurrency[activeCurrency];
  const categoryTransactions = selectedCategory
    ? transactions.filter(
        (t) => t.category === selectedCategory && t.reviewStatus === 'confirmed' && !t.excluded
      )
    : [];

  const handleSaveGoal = () => {
    const targetMinor = parseMajorStringToMinor(goalTarget);
    const savedMinor = parseMajorStringToMinor(goalSaved) ?? 0;
    if (!targetMinor || targetMinor <= 0) return;
    saveGoal({
      title: goalTitle.trim() || 'Savings Goal',
      targetMinor,
      savedMinor: Math.max(0, savedMinor),
      currency: activeCurrency,
    });
    setEditingGoal(false);
  };

  const goalPct =
    goal && goal.targetMinor > 0
      ? Math.min(100, Math.round((goal.savedMinor / goal.targetMinor) * 100))
      : 0;

  // Progress toward the next level (3 reviews per level) — a fresh level
  // restarts near-empty instead of falsely reading 100%.
  const levelProgressPct = Math.round(((worldState.reviewedUniqueCount % 3) / 3) * 100);

  const fallbackEl = (
    <WorldFallback
      buildings={worldState.buildings}
      decorations={worldState.decorations}
      goalFountainUnlocked={worldState.goalFountainUnlocked}
      selectedCategory={selectedCategory}
      onSelectCategory={setSelectedCategory}
    />
  );

  return (
    <div className="screen-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 className="page-heading">Your World</h1>
          <p className="caption" style={{ margin: '2px 0 0' }}>
            Level {worldState.level} · Grows from financial clarity, never spending
          </p>
        </div>

        <button
          type="button"
          className="pill-chip"
          onClick={() => setPrefer2DFallback((v) => !v)}
          title="Switch between 3D diorama and accessible 2D map"
        >
          {prefer2DFallback ? <Box size={14} /> : <Layers size={14} />}
          {prefer2DFallback ? '3D View' : '2D Map'}
        </button>
      </header>

      {/* Progress Strip */}
      <div className="card" style={{ padding: '12px 14px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 6,
            fontSize: 13,
          }}
        >
          <span style={{ fontWeight: 700 }}>
            {worldState.reviewedUniqueCount} unique receipts reviewed
          </span>
          <span className="caption">
            Next level at {worldState.nextMilestone}
          </span>
        </div>
        <div
          style={{
            height: 8,
            borderRadius: 9999,
            background: 'var(--surface-muted)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${Math.max(8, levelProgressPct)}%`,
              background: 'var(--brand-accent)',
              borderRadius: 9999,
              transition: reducedMotion ? 'none' : 'width 240ms ease',
            }}
          />
        </div>
      </div>

      {/* Interactive 3D Diorama */}
      <div
        style={{
          height: 300,
          borderRadius: 24,
          overflow: 'hidden',
          border: '1px solid var(--border)',
          position: 'relative',
          background: 'var(--brand-secondary)',
        }}
      >
        {webglReady && !prefer2DFallback ? (
          <WebGLErrorBoundary fallback={fallbackEl}>
            <Suspense fallback={fallbackEl}>
              <LazyWorldCanvas
                buildings={worldState.buildings}
                decorations={worldState.decorations}
                goalFountainUnlocked={worldState.goalFountainUnlocked}
                selectedCategory={selectedCategory}
                reducedMotion={reducedMotion}
                onSelectCategory={setSelectedCategory}
              />
            </Suspense>
          </WebGLErrorBoundary>
        ) : (
          fallbackEl
        )}

        {pendingTransactions.length > 0 && (
          <button
            type="button"
            className="pill-btn pill-btn-lime"
            onClick={() => setActiveTab('review')}
            style={{
              position: 'absolute',
              bottom: 12,
              right: 12,
              minHeight: 38,
              padding: '0 14px',
              fontSize: 13,
              boxShadow: '0 6px 18px rgba(25, 35, 30, 0.16)',
            }}
          >
            <Sparkles size={14} /> Review {pendingTransactions.length} to grow
          </button>
        )}
      </div>

      {/* Selected Building Detail Panel */}
      {selectedBuilding ? (
        <section className="card" aria-label={`${selectedBuilding.category} building details`}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: selectedBuilding.unlocked ? 'var(--brand-accent)' : 'var(--surface-muted)',
                  color: 'var(--brand-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CategoryIcon category={selectedBuilding.category} size={18} />
              </div>
              <div>
                <h2 className="card-heading">{selectedBuilding.buildingName}</h2>
                <div className="caption">
                  {selectedBuilding.category} ·{' '}
                  {selectedBuilding.unlocked
                    ? `${selectedBuilding.confirmedCount} verified receipt(s)`
                    : 'Not yet unlocked'}
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close building panel"
              onClick={() => setSelectedCategory(null)}
              style={{ width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <X size={16} />
            </button>
          </div>

          <p className="caption" style={{ margin: '10px 0', fontSize: 13 }}>
            {selectedBuilding.description}
          </p>

          {selectedBuilding.unlocked && bucket && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: 'var(--background)',
                border: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 13.5,
              }}
            >
              <span>Confirmed {selectedBuilding.category} ({activeCurrency})</span>
              <strong className="tabular">
                {formatMoney(bucket.byCategory[selectedBuilding.category] ?? 0, activeCurrency)}
              </strong>
            </div>
          )}

          {categoryTransactions.length > 0 && (
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {categoryTransactions.slice(0, 3).map((tx) => (
                <div
                  key={tx.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>{tx.recipient}</span>
                  <span className="tabular">{formatMoney(tx.amountMinor, tx.currency)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="caption" style={{ textAlign: 'center' }}>
          Drag to orbit · Tap any building or lot on the island to inspect its category
        </div>
      )}

      {/* Optional Self-Reported Savings Goal inside World (P1) */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <Award size={16} color="var(--brand-primary)" />
            Self-reported savings goal
          </div>
          <button
            type="button"
            className="pill-chip"
            style={{ minHeight: 30, fontSize: 12 }}
            onClick={() => setEditingGoal((v) => !v)}
          >
            <Pencil size={12} /> {goal ? 'Edit' : 'Add goal'}
          </button>
        </div>

        {!editingGoal && goal ? (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 700 }}>
              <span>{goal.title}</span>
              <span className="tabular">
                {formatMoney(goal.savedMinor, goal.currency)} /{' '}
                {formatMoney(goal.targetMinor, goal.currency)}
              </span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 9999,
                background: 'var(--surface-muted)',
                margin: '8px 0 6px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${goalPct}%`,
                  background: 'var(--brand-reward)',
                  borderRadius: 9999,
                }}
              />
            </div>
            <p className="caption" style={{ margin: 0 }}>
              Self-reported progress ({goalPct}%).{' '}
              {worldState.goalFountainUnlocked
                ? 'Golden Fountain landmark unlocked on your island!'
                : 'Reach 50% to unlock the Golden Fountain landmark.'}
            </p>
          </div>
        ) : !editingGoal ? (
          <p className="caption" style={{ margin: 0, fontSize: 13 }}>
            Optional: track a personal savings milestone here without linking a bank account.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            <input
              className="input-field"
              aria-label="Goal name"
              placeholder="Goal title"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label className="caption" htmlFor="goal-saved">
                  Saved ({activeCurrency})
                </label>
                <input
                  id="goal-saved"
                  className="input-field tabular"
                  inputMode="decimal"
                  value={goalSaved}
                  onChange={(e) => setGoalSaved(e.target.value)}
                />
              </div>
              <div>
                <label className="caption" htmlFor="goal-target">
                  Target ({activeCurrency})
                </label>
                <input
                  id="goal-target"
                  className="input-field tabular"
                  inputMode="decimal"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="pill-btn pill-btn-primary"
                style={{ flex: 1 }}
                onClick={handleSaveGoal}
              >
                Save goal
              </button>
              {goal && (
                <button
                  type="button"
                  className="pill-btn pill-btn-outline"
                  onClick={() => {
                    clearGoal();
                    setEditingGoal(false);
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
