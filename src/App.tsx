import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { ImportModal, type ImportTab } from './components/ImportModal';
import { InsightsScreen } from './screens/InsightsScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { TodayScreen } from './screens/TodayScreen';
import { WorldScreen } from './screens/WorldScreen';
import { MoolaProvider, useMoola } from './state/MoolaContext';

function MoolaShell() {
  const {
    hasCompletedOnboarding,
    activeTab,
    reducedMotion,
    lastToast,
    clearToast,
  } = useMoola();
  const [importOpen, setImportOpen] = useState(false);
  const [importTab, setImportTab] = useState<ImportTab>('paste');

  const openImport = (tab: ImportTab = 'paste') => {
    setImportTab(tab);
    setImportOpen(true);
  };

  useEffect(() => {
    if (!lastToast) return;
    const t = setTimeout(clearToast, 3200);
    return () => clearTimeout(t);
  }, [lastToast, clearToast]);

  const isReviewImmersive = hasCompletedOnboarding && activeTab === 'review';

  return (
    <div className={`app-stage ${reducedMotion ? 'reduced-motion' : ''}`}>
      <main className={`app-shell ${isReviewImmersive ? 'review-immersive' : ''}`}>
        {/* Accessible Toast Feedback */}
        <AnimatePresence>
          {lastToast && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              style={{
                position: 'absolute',
                top: 12,
                left: 16,
                right: 16,
                zIndex: 80,
                padding: '10px 14px',
                borderRadius: 9999,
                background: 'var(--text-primary)',
                color: '#FFFFFF',
                fontSize: 13,
                fontWeight: 600,
                textAlign: 'center',
                boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                pointerEvents: 'none',
              }}
            >
              {lastToast}
            </motion.div>
          )}
        </AnimatePresence>

        {!hasCompletedOnboarding ? (
          <OnboardingScreen onOpenImport={openImport} />
        ) : (
          <>
            {activeTab === 'today' && (
              <TodayScreen onOpenImport={() => openImport('paste')} />
            )}
            {activeTab === 'review' && (
              <ReviewScreen onOpenImport={() => openImport('paste')} />
            )}
            {activeTab === 'world' && <WorldScreen />}
            {activeTab === 'insights' && <InsightsScreen />}

            <BottomNav onOpenImport={() => openImport('paste')} />
          </>
        )}

        <ImportModal
          open={importOpen}
          initialTab={importTab}
          onClose={() => setImportOpen(false)}
        />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <MoolaProvider>
      <MoolaShell />
    </MoolaProvider>
  );
}
