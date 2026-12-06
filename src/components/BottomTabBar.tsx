import React, { useState, useEffect } from 'react';
import { Home, Users, ArrowLeftRight, CalendarDays, MoreHorizontal, Compass, Globe, Settings, ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

export type MainTab = 'home' | 'tactics' | 'transfers' | 'scout' | 'fixtures' | 'national' | 'club';

interface Props {
  activeTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
  unreadNewsCount?: number;
  hasMatchToday?: boolean;
  hasNationalBadge?: boolean;
  pendingNationalOffersCount?: number;
}

export const BottomTabBar: React.FC<Props> = ({
  activeTab,
  onChangeTab,
  hasMatchToday = false,
  hasNationalBadge = false,
  pendingNationalOffersCount = 0
}) => {
  const { tx } = useI18n();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const isSecondaryActive = activeTab === 'scout' || activeTab === 'national' || activeTab === 'club';

  useEffect(() => {
    if (!isMoreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMoreOpen]);

  const handlePrimaryClick = (tab: MainTab) => {
    setIsMoreOpen(false);
    onChangeTab(tab);
  };

  const handleMoreSelect = (tab: MainTab) => {
    setIsMoreOpen(false);
    onChangeTab(tab);
  };

  const primaryTabs: Array<{
    id: MainTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    dot?: boolean;
  }> = [
    { id: 'home', label: tx('ホーム', 'Home', 'Inicio'), icon: Home },
    { id: 'tactics', label: tx('チーム', 'Squad', 'Equipo'), icon: Users },
    { id: 'transfers', label: tx('移籍', 'Transfers', 'Fichajes'), icon: ArrowLeftRight },
    { id: 'fixtures', label: tx('日程', 'Fixtures', 'Calendario'), icon: CalendarDays, dot: hasMatchToday }
  ];

  const hasMoreAlert = hasNationalBadge || pendingNationalOffersCount > 0;

  return (
    <>
      {/* Slide-Up Sheet for Secondary Navigation ("その他") */}
      {isMoreOpen && (
        <div className="fixed inset-0 z-30">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setIsMoreOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tx('その他のメニュー', 'More navigation', 'Más opciones')}
            className="fixed bottom-16 left-0 right-0 z-40 px-3 pb-3 pt-2 animate-in fade-in duration-150"
          >
            <div className="max-w-lg mx-auto bg-slate-900 border border-slate-700/80 rounded-3xl p-3 shadow-2xl space-y-2">
              <button
                type="button"
                onClick={() => handleMoreSelect('scout')}
                className={`w-full min-h-[52px] px-4 py-3 rounded-2xl border flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'scout'
                    ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-300'
                    : 'bg-slate-950/80 hover:bg-slate-800 border-slate-800 text-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Compass className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span className="text-sm font-bold">{tx('スカウト', 'Scouting', 'Ojeador')}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleMoreSelect('national')}
                className={`w-full min-h-[52px] px-4 py-3 rounded-2xl border flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'national'
                    ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-300'
                    : 'bg-slate-950/80 hover:bg-slate-800 border-slate-800 text-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-sky-400 shrink-0" />
                  <span className="text-sm font-bold">{tx('代表監督', 'National Team', 'Selección')}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {pendingNationalOffersCount > 0 ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-extrabold whitespace-nowrap">
                      {tx(`オファー${pendingNationalOffersCount}件`, `${pendingNationalOffersCount} Offer${pendingNationalOffersCount > 1 ? 's' : ''}`, `${pendingNationalOffersCount} Oferta${pendingNationalOffersCount > 1 ? 's' : ''}`)}
                    </span>
                  ) : hasNationalBadge ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                  ) : null}
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleMoreSelect('club')}
                className={`w-full min-h-[52px] px-4 py-3 rounded-2xl border flex items-center justify-between transition-colors cursor-pointer ${
                  activeTab === 'club'
                    ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-300'
                    : 'bg-slate-950/80 hover:bg-slate-800 border-slate-800 text-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Settings className="w-5 h-5 text-amber-400 shrink-0" />
                  <span className="text-sm font-bold">{tx('クラブ・記録・設定', 'Club · Records · Settings', 'Club · Registros · Ajustes')}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5-Tab Clean Bottom Navigation */}
      <nav
        aria-label={tx('メインナビゲーション', 'Main navigation', 'Navegación principal')}
        className="fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-5 h-16 px-1">
          {primaryTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = !isMoreOpen && activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handlePrimaryClick(tab.id)}
                className={`flex flex-col items-center justify-center relative min-h-[44px] px-1 transition-colors cursor-pointer ${
                  isActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110' : ''}`} />
                  {tab.dot && (
                    <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-slate-950" />
                  )}
                </div>
                <span className={`text-[11px] sm:text-xs mt-1 whitespace-nowrap ${isActive ? 'font-extrabold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}

          {/* 5th Tab: その他 (More Drawer Trigger) */}
          <button
            type="button"
            onClick={() => setIsMoreOpen(prev => !prev)}
            aria-expanded={isMoreOpen}
            className={`flex flex-col items-center justify-center relative min-h-[44px] px-1 transition-colors cursor-pointer ${
              isMoreOpen || isSecondaryActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="relative">
              <MoreHorizontal className={`w-5 h-5 transition-transform ${isMoreOpen || isSecondaryActive ? 'scale-110' : ''}`} />
              {hasMoreAlert && (
                <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-slate-950" />
              )}
            </div>
            <span className={`text-[11px] sm:text-xs mt-1 whitespace-nowrap ${isMoreOpen || isSecondaryActive ? 'font-extrabold' : 'font-medium'}`}>
              {tx('その他', 'More', 'Más')}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
