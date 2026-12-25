import React from 'react';
import { GameWorldState } from '../types/game';
import { MainTab, ClubSubSection } from './BottomTabBar';
import { useI18n } from '../i18n/LanguageContext';
import { ClubEmblem } from './common/ClubEmblem';
import { ManagerAvatarSvg } from './common/ManagerAvatarSvg';
import {
  Home,
  Users,
  ArrowLeftRight,
  CalendarDays,
  Compass,
  Globe,
  Building2,
  Trophy,
  Settings,
  BarChart3,
  Smartphone
} from 'lucide-react';

interface Props {
  state: GameWorldState;
  activeTab: MainTab;
  activeClubSubSection: ClubSubSection;
  onChangeTab: (tab: MainTab) => void;
  onOpenClubSection: (sub: ClubSubSection) => void;
  onOpenSmartphone?: () => void;
  unreadSmartphoneCount?: number;
  onOpenSeasonSummary?: () => void;
  hasLatestSummary?: boolean;
  hasMatchToday?: boolean;
  pendingNationalOffersCount?: number;
}

export const SidebarNav: React.FC<Props> = ({
  state,
  activeTab,
  activeClubSubSection,
  onChangeTab,
  onOpenClubSection,
  onOpenSmartphone,
  unreadSmartphoneCount = 0,
  onOpenSeasonSummary,
  hasLatestSummary = false,
  hasMatchToday = false,
  pendingNationalOffersCount = 0
}) => {
  const { tx, tr, localizeComp } = useI18n();
  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const activeNt = state.nationalManager?.status === 'active' ? state.nationalManager : null;

  const navItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
    badge?: string | number;
    accentDot?: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: tx('ホーム', 'Home', 'Inicio'),
      icon: Home,
      active: activeTab === 'home',
      onClick: () => onChangeTab('home')
    },
    {
      id: 'tactics',
      label: tx('編成・戦術', 'Squad & Tactics', 'Plantilla'),
      icon: Users,
      active: activeTab === 'tactics',
      onClick: () => onChangeTab('tactics')
    },
    {
      id: 'transfers',
      label: tx('移籍市場', 'Transfers', 'Fichajes'),
      icon: ArrowLeftRight,
      active: activeTab === 'transfers',
      onClick: () => onChangeTab('transfers')
    },
    {
      id: 'fixtures',
      label: tx('試合・日程', 'Matches & Schedule', 'Partidos'),
      icon: CalendarDays,
      active: activeTab === 'fixtures',
      accentDot: hasMatchToday,
      onClick: () => onChangeTab('fixtures')
    },
    {
      id: 'scout',
      label: tx('スカウト', 'Scouting', 'Ojeador'),
      icon: Compass,
      active: activeTab === 'scout',
      onClick: () => onChangeTab('scout')
    },
    {
      id: 'national',
      label: tx('代表監督', 'National Team', 'Selección'),
      icon: Globe,
      active: activeTab === 'national',
      badge: pendingNationalOffersCount > 0 ? pendingNationalOffersCount : undefined,
      onClick: () => onChangeTab('national')
    },
    {
      id: 'club',
      label: tx('クラブ管理', 'Club Hub', 'Club'),
      icon: Building2,
      active: activeTab === 'club' && (activeClubSubSection === 'academy_training' || activeClubSubSection === 'finance_board'),
      onClick: () => onOpenClubSection('academy_training')
    },
    ...(onOpenSmartphone
      ? [
          {
            id: 'smartphone',
            label: tx('スマホ', 'Phone', 'Móvil'),
            icon: Smartphone,
            active: false,
            badge: unreadSmartphoneCount > 0 ? (unreadSmartphoneCount > 99 ? '99+' : unreadSmartphoneCount) : undefined,
            onClick: onOpenSmartphone
          }
        ]
      : []),
    {
      id: 'records',
      label: tx('総括・記録', 'Summary & Records', 'Registros'),
      icon: hasLatestSummary ? BarChart3 : Trophy,
      active: activeTab === 'club' && activeClubSubSection === 'career_trophies',
      onClick: () => {
        if (hasLatestSummary && onOpenSeasonSummary) {
          onOpenSeasonSummary();
        } else {
          onOpenClubSection('career_trophies');
        }
      }
    }
  ];

  return (
    <aside
      aria-label={tx('サイドナビゲーション', 'Sidebar Navigation', 'Navegación lateral')}
      className="hidden lg:flex w-60 shrink-0 flex-col bg-[#0e1420] border-r border-white/[0.08] sticky top-0 h-screen select-none"
    >
      {/* Brand Title */}
      <div className="px-5 pt-5 pb-4 border-b border-white/[0.06]">
        <div className="text-[11px] font-bold tracking-[0.18em] text-blue-400 uppercase font-mono">
          {state.season}
        </div>
        <div className="text-[15px] font-black text-white tracking-tight mt-0.5 leading-tight">
          {tx('監督キャリアSIM', 'Manager Career', 'Carrera DT')}
        </div>
      </div>

      {/* Active Club Card */}
      <div className="px-4 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3 min-w-0">
          {userClub ? (
            <ClubEmblem
              shortName={tr(userClub.shortName)}
              primaryColor={userClub.primaryColor}
              secondaryColor={userClub.secondaryColor}
              size={40}
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-[#182234] border border-white/[0.08] flex items-center justify-center text-xs font-bold text-slate-300 shrink-0">
              {activeNt ? activeNt.flag : 'FA'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-white truncate leading-snug">
              {userClub ? tr(userClub.name) : activeNt ? `${tr(activeNt.nationName)}${tx('代表', ' NT')}` : tx('フリー監督', 'Unattached')}
            </div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">
              {userClub ? localizeComp(userClub.league) : tx('代表専念', 'National Manager')}
            </div>
          </div>
        </div>
      </div>

      {/* Main Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {navItems.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              data-tutorial-target={`nav-${item.id}`}
              onClick={item.onClick}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
                item.active
                  ? 'bg-blue-600/20 text-white border border-blue-500/35'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-blue-400' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="min-w-[18px] h-[18px] px-1 rounded bg-red-600 text-white text-[10px] font-bold font-mono flex items-center justify-center shrink-0">
                  {item.badge}
                </span>
              )}
              {item.accentDot && item.badge === undefined && (
                <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Settings + Manager Mini Profile */}
      <div className="px-3 pb-4 pt-2 border-t border-white/[0.06] space-y-2.5">
        <button
          type="button"
          onClick={() => onOpenClubSection('settings')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'club' && activeClubSubSection === 'settings'
              ? 'bg-blue-600/20 text-white border border-blue-500/35'
              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
          }`}
        >
          <Settings className={`w-4 h-4 shrink-0 ${activeTab === 'club' && activeClubSubSection === 'settings' ? 'text-blue-400' : 'text-slate-500'}`} />
          <span>{tx('設定', 'Settings', 'Ajustes')}</span>
        </button>

        <div
          data-tutorial-target="manager-profile"
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-[#141c2b] border border-white/[0.06]"
        >
          <div className="w-9 h-9 rounded-md overflow-hidden manager-card-stripes border border-white/[0.08] shrink-0 flex items-end justify-center bg-[#0c1320]">
            {state.manager.avatarSnapshot ? (
              <img
                src={state.manager.avatarSnapshot}
                alt={state.manager.name}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <ManagerAvatarSvg avatar={state.manager.avatar} size={36} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">{state.manager.name}</div>
            <div className="text-[10px] text-slate-400 truncate font-mono tabular-nums">
              {tx('評価', 'REP')} {Math.round(state.manager.reputation || 70)} · {state.manager.age}{tx('歳', 'y')}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
