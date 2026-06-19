import { useState } from 'react';
import { CookableRecipesScreen } from '@/screens/CookableRecipesScreen';
import { DebugScreen } from '@/screens/DebugScreen';

export function App() {
  const [activeScreen, setActiveScreen] = useState<'cookable' | 'debug'>(
    'cookable',
  );

  return (
    <div className="min-h-dvh bg-slate-50">
      <nav className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl gap-2">
          <button
            className={getNavButtonClass(activeScreen === 'cookable')}
            type="button"
            onClick={() => setActiveScreen('cookable')}
          >
            Qué puedo cocinar
          </button>
          <button
            className={getNavButtonClass(activeScreen === 'debug')}
            type="button"
            onClick={() => setActiveScreen('debug')}
          >
            Debug
          </button>
        </div>
      </nav>

      {activeScreen === 'debug' ? <DebugScreen /> : <CookableRecipesScreen />}
    </div>
  );
}

function getNavButtonClass(isActive: boolean) {
  const baseClass = 'rounded-md px-3 py-2 text-sm font-semibold';

  return isActive
    ? `${baseClass} bg-slate-900 text-white`
    : `${baseClass} text-slate-600`;
}
