import { BarChart3, Globe2, Home, Layers, Plus } from 'lucide-react';
import { useMoola, type AppTab } from '../state/MoolaContext';

const TABS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'review', label: 'Review', icon: Layers },
  { id: 'world', label: 'World', icon: Globe2 },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
];

export function BottomNav({ onOpenImport }: { onOpenImport: () => void }) {
  const { activeTab, setActiveTab, pendingTransactions } = useMoola();
  const pendingCount = pendingTransactions.length;

  return (
    <nav className="bottom-nav-wrap" aria-label="Primary navigation">
      <div className="nav-pill-bar">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`nav-item-btn ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={
                tab.id === 'review' && pendingCount > 0
                  ? `Review (${pendingCount} pending)`
                  : tab.label
              }
            >
              <Icon size={19} strokeWidth={isActive ? 2.4 : 1.9} />
              <span>{tab.label}</span>
              {tab.id === 'review' && pendingCount > 0 && (
                <span className="nav-badge" aria-hidden="true">
                  {pendingCount > 9 ? '9+' : pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="nav-fab-import"
        onClick={onOpenImport}
        aria-label="Import receipt or add transaction"
        title="Import receipt"
      >
        <Plus size={24} strokeWidth={2.5} />
      </button>
    </nav>
  );
}
