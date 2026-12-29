import React, { useState, useEffect } from 'react';
import {
  Home,
  Users,
  ArrowLeftRight,
  CalendarDays,
  MoreHorizontal,
  Compass,
  Globe,
  Building2,
  Trophy,
  Settings,
  ChevronRight,
  Smartphone
} from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

export type MainTab = 'home' | 'tactics' | 'transfers' | 'scout' | 'fixtures' | 'national' | 'club';
export type ClubSubSection = 'academy_training' | 'career_trophies' | 'finance_board' | 'settings';

interface Props {
  activeTab: MainTab;
  activeClubSubSection?: ClubSubSection;
  onChangeTab: (tab: MainTab) => void;
  onOpenClubSection?: (subSection: ClubSubSection) => void;
  onOpenSmartphone?: () => void;
  unreadSmartphoneCount?: number;
  unreadNewsCount?: number;
  hasMatchToday?: boolean;
  hasNationalBadge?: boolean;
  pendingNationalOffersCount?: number;
}

export const BottomTabBar: React.FC<Props> = ({
  activeTab,
  activeClubSubSection,
  onChangeTab,
  onOpenClubSection,
  onOpenSmartphone,
  unreadSmartphoneCount = 0,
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

  const handleClubSectionSelect = (sub: ClubSubSection) => {
    setIsMoreOpen(false);
    if (onOpenClubSection) {
      onOpenClubSection(sub);
    } else {
      onChangeTab('club');
    }
  };

  const primaryTabs: Array<{
    id: MainTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    dot?: boolean;
  }> = [
    { id: 'home', label: tx('ホーム', 'Home', 'Inicio'), icon: Home },
    { id: 'tactics', label: tx('編成', 'Squad', 'Plantilla'), icon: Users },
    { id: 'transfers', label: tx('移籍', 'Transfers', 'Fichajes'), icon: ArrowLeftRight },
    { id: 'fixtures', label: tx('試合', 'Matches', 'Partidos'), icon: CalendarDays, dot: hasMatchToday }
  ];

  const hasMoreAlert = hasNationalBadge || pendingNationalOffersCount > 0;

  return (
    <div className="lg:hidden">
      {/* Slide-Up Sheet for Secondary Navigation ("その他") */}
      {isMoreOpen && (
        <div className="fixed inset-0 z-30">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setIsMoreOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tx('その他のメニュー', 'More navigation', 'Más opciones')}
            className="fixed bottom-16 left-0 right-0 z-40 px-3 pb-3 pt-2"
          >
            <div className="max-w-lg mx-auto bg-[#121926] border border-white/[0.12] rounded-2xl p-2.5 shadow-2xl space-y-1.5 max-h-[75vh] overflow-y-auto">
              {[
                {
                  key: 'scout',
                  active: activeTab === 'scout',
                  label: tx('スカウト', 'Scouting', 'Ojeadores'),
                  icon: Compass,
                  onClick: () => handleMoreSelect('scout')
                },
                {
                  key: 'national',
                  active: activeTab === 'national',
                  label: tx('代表監督', 'National Team', 'Selección'),
                  icon: Globe,
                  badge: pendingNationalOffersCount > 0 ? pendingNationalOffersCount : undefined,
                  dot: hasNationalBadge && pendingNationalOffersCount === 0,
                  onClick: () => handleMoreSelect('national')
                },
                {
                  key: 'club',
                  active: activeTab === 'club' && (activeClubSubSection === 'academy_training' || activeClubSubSection === 'finance_board'),
                  label: tx('クラブ管理', 'Club', 'Club'),
                  icon: Building2,
                  onClick: () => handleClubSectionSelect('academy_training')
                },
                {
                  key: 'records',
                  active: activeTab === 'club' && activeClubSubSection === 'career_trophies',
                  label: tx('総括・記録', 'Records', 'Registros'),
                  icon: Trophy,
                  onClick: () => handleClubSectionSelect('career_trophies')
                },
                {
                  key: 'settings',
                  active: activeTab === 'club' && activeClubSubSection === 'settings',
                  label: tx('設定', 'Settings', 'Ajustes'),
                  icon: Settings,
                  onClick: () => handleClubSectionSelect('settings')
                }
              ].map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border flex items-center justify-between transition-colors cursor-pointer ${
                      item.active
                        ? 'bg-blue-600/20 border-blue-500/40 text-white'
                        : 'bg-[#0e1420] hover:bg-[#182234] border-white/[0.06] text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className={`w-4.5 h-4.5 shrink-0 ${item.active ? 'text-blue-400' : 'text-slate-400'}`} />
                      <span className="text-sm font-bold">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold font-mono">
                          {item.badge}
                        </span>
                      )}
                      {item.dot && <span className="w-2 h-2 rounded-full bg-blue-400" />}
                      <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Clean Mobile 6-Tab Navigation Bar (incl. スマホ) */}
      <nav
        aria-label={tx('メインナビゲーション', 'Main navigation', 'Navegación principal')}
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#0e1420]/95 backdrop-blur-md border-t border-white/[0.08]"
      >
        <div className={`grid ${onOpenSmartphone ? 'grid-cols-6' : 'grid-cols-5'} h-16 px-0.5`}>
          {primaryTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = !isMoreOpen && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-tutorial-target={`bottom-nav-${tab.id}`}
                onClick={() => handlePrimaryClick(tab.id)}
                className={`flex flex-col items-center justify-center relative min-h-[44px] px-0.5 transition-colors cursor-pointer ${
                  isActive ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-2 right-2 h-[2px] bg-blue-500 rounded-b" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.dot && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-blue-400 ring-2 ring-[#0e1420]" />
                  )}
                </div>
                <span className={`text-[10px] mt-1 whitespace-nowrap leading-none ${isActive ? 'font-bold text-white' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}

          {onOpenSmartphone && (
            <button
              type="button"
              onClick={() => {
                setIsMoreOpen(false);
                onOpenSmartphone();
              }}
              aria-label={tx('スマホを開く', 'Open Smartphone', 'Abrir Teléfono')}
              className="flex flex-col items-center justify-center relative min-h-[44px] px-0.5 transition-colors cursor-pointer text-slate-300 hover:text-white"
            >
              <div className="relative">
                <Smartphone className="w-5 h-5 text-blue-400" />
                {unreadSmartphoneCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[15px] px-1 rounded-full bg-red-600 text-white text-[9px] font-mono font-black flex items-center justify-center leading-none ring-2 ring-[#0e1420] tabular-nums">
                    {unreadSmartphoneCount > 99 ? '99+' : unreadSmartphoneCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] mt-1 whitespace-nowrap leading-none font-semibold text-slate-200">
                {tx('スマホ', 'Phone', 'Móvil')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsMoreOpen(prev => !prev)}
            aria-expanded={isMoreOpen}
            className={`flex flex-col items-center justify-center relative min-h-[44px] px-0.5 transition-colors cursor-pointer ${
              isMoreOpen || isSecondaryActive ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {(isMoreOpen || isSecondaryActive) && (
              <span className="absolute top-0 left-2 right-2 h-[2px] bg-blue-500 rounded-b" />
            )}
            <div className="relative">
              <MoreHorizontal className="w-5 h-5" />
              {hasMoreAlert && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[#0e1420]" />
              )}
            </div>
            <span className={`text-[10px] mt-1 whitespace-nowrap leading-none ${isMoreOpen || isSecondaryActive ? 'font-bold text-white' : 'font-medium'}`}>
              {tx('その他', 'More', 'Más')}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
};
