import React from 'react';
import { Clapperboard, Globe, Lock, Music } from 'lucide-react';
import type { MainTab } from '../types';
import { useApp } from '../context/AppContext';

const TABS: Array<{ id: MainTab; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'videos', label: 'Videos', Icon: Clapperboard },
  { id: 'music', label: 'Music', Icon: Music },
  { id: 'browser', label: 'Browser', Icon: Globe },
  { id: 'vault', label: 'Vault', Icon: Lock },
];

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab } = useApp();

  return (
    <nav
      aria-label="Primary navigation"
      className="pb-safe z-30 shrink-0 border-t border-zinc-200/80 bg-white/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111118]/90"
    >
      <div className="mx-auto grid h-16 max-w-2xl grid-cols-4 items-center px-2">
        {TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`group flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                active
                  ? 'text-violet-600 dark:text-violet-400'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <span
                className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-violet-600/12 dark:bg-violet-500/20' : 'group-hover:bg-zinc-100 dark:group-hover:bg-zinc-800/60'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-medium leading-none whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
