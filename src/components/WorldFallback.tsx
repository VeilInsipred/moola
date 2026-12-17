import { Award, Trees } from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import type { Category } from '../domain/types';
import type { WorldBuildingSpec, WorldDecorSpec } from '../domain/world';

export function WorldFallback({
  buildings,
  decorations,
  goalFountainUnlocked,
  selectedCategory,
  onSelectCategory,
}: {
  buildings: WorldBuildingSpec[];
  decorations: WorldDecorSpec[];
  goalFountainUnlocked: boolean;
  selectedCategory: Category | null;
  onSelectCategory: (cat: Category) => void;
}) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        padding: 16,
        background: 'linear-gradient(180deg, #DDE8D3 0%, #C8DBC0 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflowY: 'auto',
      }}
      role="region"
      aria-label="Accessible town diorama map"
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span className="caption" style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
          Town Map View
        </span>
        {goalFountainUnlocked && (
          <span
            className="pill-chip"
            style={{ minHeight: 26, fontSize: 11, background: 'var(--brand-reward)' }}
          >
            <Award size={13} /> Golden Fountain
          </span>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: 8,
        }}
      >
        {buildings.map((b) => {
          const active = selectedCategory === b.category;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onSelectCategory(b.category)}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                borderRadius: 16,
                background: b.unlocked ? '#FFFFFF' : 'rgba(255,255,255,0.48)',
                border: active
                  ? '2px solid var(--brand-primary)'
                  : '1px solid rgba(22, 61, 43, 0.14)',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                opacity: b.unlocked ? 1 : 0.72,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: b.unlocked ? 'var(--brand-accent)' : 'var(--surface-muted)',
                  color: 'var(--brand-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <CategoryIcon category={b.category} size={16} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {b.unlocked ? b.buildingName : `${b.category} lot`}
                </div>
                <div className="caption" style={{ fontSize: 11 }}>
                  {b.unlocked ? `${b.confirmedCount} verified` : 'Review to build'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {decorations.map((d) => (
          <span
            key={d.id}
            className="pill-chip"
            style={{
              minHeight: 26,
              fontSize: 11,
              background: d.unlocked ? '#FFFFFF' : 'rgba(255,255,255,0.4)',
              opacity: d.unlocked ? 1 : 0.65,
            }}
          >
            <Trees size={12} /> {d.name}
          </span>
        ))}
      </div>
    </div>
  );
}
