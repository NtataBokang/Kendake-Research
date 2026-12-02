import { useState } from 'react';
import type { User } from 'firebase/auth';
import type { AccountRole } from '../types/research';

export type AppRoute = 'admin' | 'client' | 'respondent';
export type AdminTab =
  | 'overview'
  | 'instruments'
  | 'responses'
  | 'analysis'
  | 'quality'
  | 'audit';

interface TopBarProps {
  route: AppRoute;
  activeTab: AdminTab;
  user: User | null;
  userRole: AccountRole | null;
  logoSrc: string;
  onSelectRoute: (route: AppRoute) => void;
  onSelectTab: (tab: AdminTab) => void;
  onAuthAction: () => void;
}

export function TopBar({
  route,
  activeTab,
  user,
  userRole,
  logoSrc,
  onSelectRoute,
  onSelectTab,
  onAuthAction,
}: TopBarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const isClientOnly = Boolean(user && userRole === 'client');

  const navItems: { id: string; label: string; active: boolean; onClick: () => void }[] =
    isClientOnly
      ? [
          {
            id: 'client',
            label: 'Client Portal',
            active: route === 'client',
            onClick: () => onSelectRoute('client'),
          },
          {
            id: 'respondent',
            label: 'Respondent Portal',
            active: route === 'respondent',
            onClick: () => onSelectRoute('respondent'),
          },
        ]
      : [
          {
            id: 'overview',
            label: 'Overview',
            active: route === 'admin' && activeTab === 'overview',
            onClick: () => {
              onSelectRoute('admin');
              onSelectTab('overview');
            },
          },
          {
            id: 'instruments',
            label: 'Questions',
            active: route === 'admin' && activeTab === 'instruments',
            onClick: () => {
              onSelectRoute('admin');
              onSelectTab('instruments');
            },
          },
          {
            id: 'analysis',
            label: 'Results & PDF',
            active:
              route === 'admin' &&
              (activeTab === 'analysis' ||
                activeTab === 'responses' ||
                activeTab === 'quality' ||
                activeTab === 'audit'),
            onClick: () => {
              onSelectRoute('admin');
              onSelectTab('analysis');
            },
          },
          {
            id: 'client',
            label: 'Client Portal',
            active: route === 'client',
            onClick: () => onSelectRoute('client'),
          },
          {
            id: 'respondent',
            label: 'Respondent Portal',
            active: route === 'respondent',
            onClick: () => onSelectRoute('respondent'),
          },
        ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            if (isClientOnly) {
              onSelectRoute('client');
            } else {
              onSelectRoute('admin');
              onSelectTab('overview');
            }
          }}
          aria-label="K E N D A K E"
          className="flex items-center shrink-0 whitespace-nowrap"
        >
          {!imgFailed ? (
            <img
              key={logoSrc}
              src={logoSrc}
              alt="K E N D A K E"
              referrerPolicy="no-referrer"
              onLoad={() => setImgFailed(false)}
              onError={() => setImgFailed(true)}
              className="h-9 sm:h-10 w-auto object-contain"
            />
          ) : (
            <span
              className="text-lg font-bold tracking-[0.22em] text-blue-700 whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              KENDAKE
            </span>
          )}
        </a>

        <nav
          className="hidden sm:flex items-center gap-5 lg:gap-6"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                item.active
                  ? 'text-blue-700 border-blue-700'
                  : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onAuthAction}
            className="px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {user ? 'Sign Out' : 'Sign In'}
          </button>
        </div>
      </div>
    </header>
  );
}
