import React, { useState, useMemo, useEffect } from 'react';
import {
  FrontOfficeTemplateCategory,
  FrontOfficeTemplateOption,
  GameWorldState,
  ManagerJobOffer,
  SmartphoneEmail
} from '../types/game';
import {
  applyFrontOfficeProposedAction,
  ensureSmartphoneState,
  getUnreadSmartphoneCount,
  respondToManagerJobOffer,
  respondToPlayerEmail
} from '../engine/smartphoneEngine';
import {
  FRONT_OFFICE_CATEGORY_META,
  getAvailableFrontOfficeTemplates,
  sendFrontOfficeTemplateMessage
} from '../engine/frontOfficeTemplateEngine';
import {
  acceptNationalTeamOffer,
  declineNationalTeamOffer,
  answerNationalInterview
} from '../engine/nationalTeamEngine';
import { getCanonicalBoardConfidence } from '../engine/boardConfidenceEngine';
import { formatDateJP } from '../engine/dateEngine';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Check,
  Globe,
  Heart,
  Home,
  Mail,
  MessageSquare,
  Mic,
  Newspaper,
  Repeat2,
  Shield,
  Users,
  X
} from 'lucide-react';
import { ensureTransferPolicyInterview, getPendingTransferInterviews } from '../engine/interviewEngine';
import { resolveTransferInterview } from '../engine/socialRumorEngine';
import { useI18n } from '../i18n/LanguageContext';
import { localizeFrontOfficeCategory } from '../i18n/translations';
import { PositionPictogram, extractPositionFromText, extractScoreFromText } from './common/FootballVisuals';

type SmartphoneAppId =
  | 'launcher'
  | 'news'
  | 'mail'
  | 'notices'
  | 'player_dm'
  | 'front_office'
  | 'notifications'
  | 'transfers'
  | 'matches'
  | 'interviews';

interface Props {
  state: GameWorldState;
  onUpdateState: (newState: GameWorldState) => void;
  onOpenTeamHub: () => void;
  onClose: () => void;
}

export const SmartphoneModal: React.FC<Props> = ({
  state,
  onUpdateState,
  onOpenTeamHub,
  onClose
}) => {
  const { t, tx, tr, localizeComp, localizeNewsCat, language, localizePlayer } = useI18n();
  const safeState = useMemo(() => ensureSmartphoneState(state), [state]);
  const sp = safeState.smartphone!;
  const userClub = safeState.userClubId ? safeState.clubs[safeState.userClubId] : null;

  const [activeApp, setActiveApp] = useState<SmartphoneAppId>('launcher');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [likedCommentIds, setLikedCommentIds] = useState<Record<string, boolean>>({});
  const [repostedCommentIds, setRepostedCommentIds] = useState<Record<string, boolean>>({});
  const [newsCategoryFilter, setNewsCategoryFilter] = useState<'all' | 'rumor' | 'match'>('all');
  const [snsFilter, setSnsFilter] = useState<'all' | 'positive' | 'critical' | 'analysis' | 'banter'>('all');
  const [selectedInterviewId, setSelectedInterviewId] = useState<string | null>(null);
  const [selectedFoCategory, setSelectedFoCategory] = useState<FrontOfficeTemplateCategory>('transfer');
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const availableFoTemplates = useMemo(
    () => getAvailableFrontOfficeTemplates(safeState)[selectedFoCategory] || [],
    [safeState, selectedFoCategory]
  );

  const unreadTotal = getUnreadSmartphoneCount(safeState);
  const unreadPlayerDms = sp.emails.filter(e => e.senderType === 'player' && !e.isRead).length;
  const unreadInboxEmails = sp.emails.filter(e => !e.isRead).length;
  const pendingJobOffers = (safeState.managerJobOffers || []).filter(o => o.status === 'pending');
  const pendingNtOffers = (safeState.nationalOffers || []).filter(o => o.status === 'pending');
  const pendingNtInterviews = (safeState.nationalInterviews || []).filter(i => i.status === 'pending');

  // Cleanly replaced AI provider switching & connection test hooks with deterministic template consultation

  const markNewsRead = (postId: string) => {
    setSelectedPostId(postId);
    const updated = {
      ...safeState,
      smartphone: {
        ...sp,
        newsFeed: sp.newsFeed.map(n => (n.id === postId ? { ...n, isRead: true } : n))
      }
    };
    onUpdateState(updated);
  };

  const markEmailRead = (emailId: string) => {
    setSelectedEmailId(emailId);
    const updated = {
      ...safeState,
      smartphone: {
        ...sp,
        emails: sp.emails.map(e => (e.id === emailId ? { ...e, isRead: true } : e))
      }
    };
    onUpdateState(updated);
  };

  const markAllEmailsRead = (scope: 'mail' | 'player_dm') => {
    const updated = {
      ...safeState,
      smartphone: {
        ...sp,
        emails: sp.emails.map(e => {
          if (scope === 'player_dm') {
            return e.senderType === 'player' ? { ...e, isRead: true } : e;
          }
          return { ...e, isRead: true };
        })
      }
    };
    onUpdateState(updated);
  };

  const markAllNotificationsRead = (target: 'notices' | 'notifications') => {
    const updated = {
      ...safeState,
      smartphone: {
        ...sp,
        clubNotices:
          target === 'notices'
            ? sp.clubNotices.map(n => ({ ...n, isRead: true }))
            : sp.clubNotices,
        notifications:
          target === 'notifications'
            ? sp.notifications.map(n => ({ ...n, isRead: true }))
            : sp.notifications
      }
    };
    onUpdateState(updated);
  };

  const handleToggleLikeComment = (postId: string, commentId: string) => {
    const key = `${postId}_${commentId}`;
    const already = !!likedCommentIds[key];
    setLikedCommentIds(prev => ({ ...prev, [key]: !already }));
    const updatedPosts = sp.newsFeed.map(post => {
      if (post.id !== postId) return post;
      return {
        ...post,
        comments: post.comments.map(c =>
          c.id === commentId ? { ...c, likes: Math.max(0, c.likes + (already ? -1 : 1)) } : c
        )
      };
    });
    onUpdateState({
      ...safeState,
      smartphone: {
        ...sp,
        newsFeed: updatedPosts
      }
    });
  };

  const handleToggleRepostComment = (postId: string, commentId: string) => {
    const key = `${postId}_${commentId}`;
    const already = !!repostedCommentIds[key];
    setRepostedCommentIds(prev => ({ ...prev, [key]: !already }));
    const updatedPosts = sp.newsFeed.map(post => {
      if (post.id !== postId) return post;
      return {
        ...post,
        comments: post.comments.map(c =>
          c.id === commentId
            ? { ...c, reposts: Math.max(0, (c.reposts ?? 0) + (already ? -1 : 1)) }
            : c
        )
      };
    });
    onUpdateState({
      ...safeState,
      smartphone: {
        ...sp,
        newsFeed: updatedPosts
      }
    });
  };

  const handleAnswerTransferInterview = (interviewId: string, choiceId: string) => {
    const res = resolveTransferInterview(safeState, interviewId, choiceId);
    onUpdateState(res.updatedState);
    setActionBanner(
      `${tx('取材回答を公開しました', 'Interview published', 'Entrevista publicada')} (${tr(res.effectSummary)})`
    );
    setTimeout(() => setActionBanner(null), 4000);
  };

  const handleReplyPlayerEmail = (emailId: string, optionId: string) => {
    const next = respondToPlayerEmail(safeState, emailId, optionId);
    onUpdateState(next);
    setActionBanner(
      tx(
        '選手へ返信を送信しました。信頼度・満足度に反映されています。',
        'Reply sent to player. Trust and morale updated.',
        'Respuesta enviada al jugador. Confianza y moral actualizadas.'
      )
    );
    setTimeout(() => setActionBanner(null), 3500);
  };

  const handleJobOfferAction = (offerId: string, action: 'accept' | 'decline' | 'negotiate') => {
    const res = respondToManagerJobOffer(safeState, offerId, action);
    onUpdateState(res.state);
    setActionBanner(tr(res.message));
    setTimeout(() => setActionBanner(null), 4000);
  };

  const handleSendFrontOfficeTemplate = (option: FrontOfficeTemplateOption) => {
    const res = sendFrontOfficeTemplateMessage(safeState, option);
    onUpdateState(res.updatedState);
    setActionBanner(
      `${tx('フロント連絡', 'Front Office', 'Directiva')}: ${tr(option.title || option.label)}`
    );
    setTimeout(() => setActionBanner(null), 3500);
  };

  const handleAcceptNtOffer = (offerId: string, mode: 'sole' | 'dual') => {
    const res = acceptNationalTeamOffer(safeState, offerId, mode);
    if (!res.success) {
      setActionBanner(tr(res.message));
      setTimeout(() => setActionBanner(null), 4000);
      return;
    }
    onUpdateState(res.state);
    setActionBanner(tr(res.message));
    setTimeout(() => setActionBanner(null), 4000);
  };

  const handleDeclineNtOffer = (offerId: string) => {
    const next = declineNationalTeamOffer(safeState, offerId);
    onUpdateState(next);
    setActionBanner(tx('代表監督オファーを辞退しました。', 'Declined national team offer.', 'Oferta de selección rechazada.'));
    setTimeout(() => setActionBanner(null), 3500);
  };

  const handleAnswerNtInterview = (interviewId: string, choiceId: string) => {
    const next = answerNationalInterview(safeState, interviewId, choiceId);
    onUpdateState(next);
    setActionBanner(tx('代表関連の記者会見に回答しました。', 'Responded to national team press question.', 'Respuesta de prensa internacional publicada.'));
    setTimeout(() => setActionBanner(null), 3500);
  };

  const handleApplyProposedAction = (messageId: string) => {
    const res = applyFrontOfficeProposedAction(safeState, messageId);
    onUpdateState(res.state);
    setActionBanner(tr(res.message));
    setTimeout(() => setActionBanner(null), 4000);
  };

  const selectedPost = sp.newsFeed.find(p => p.id === selectedPostId) || null;
  const selectedEmail: SmartphoneEmail | null = sp.emails.find(e => e.id === selectedEmailId) || null;

  const userMatches = useMemo(() => {
    if (!safeState.userClubId) return [];
    return safeState.fixtures.filter(
      f => f.homeClubId === safeState.userClubId || f.awayClubId === safeState.userClubId
    );
  }, [safeState.fixtures, safeState.userClubId]);

  const recentPlayedMatches = userMatches.filter(f => f.status === 'finished').slice(-6).reverse();
  const upcomingMatches = userMatches.filter(f => f.status === 'upcoming').slice(0, 6);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      {/* Smartphone Outer Chassis */}
      <div className="w-full max-w-md h-[88vh] max-h-[820px] min-h-[540px] bg-[#0b0f17] border-[3px] border-white/[0.10]/90 rounded-[36px] shadow-2xl flex flex-col overflow-hidden relative">
        
        {/* Top Phone Status Bar & Speaker Notch */}
        <div className="bg-[#121926]/95 px-5 pt-3 pb-2.5 border-b border-white/[0.08] shrink-0">
          <div className="w-20 h-1.5 bg-slate-800 rounded-full mx-auto mb-2.5" />
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {activeApp !== 'launcher' && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedPostId) {
                      setSelectedPostId(null);
                    } else if (selectedEmailId) {
                      setSelectedEmailId(null);
                    } else if (selectedInterviewId) {
                      setSelectedInterviewId(null);
                    } else {
                      setActiveApp('launcher');
                    }
                  }}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  aria-label={tx('戻る', 'Back', 'Volver')}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="truncate">
                <span className="font-mono font-bold text-emerald-400 tabular-nums">{language === 'ja' ? formatDateJP(safeState.currentDate) : safeState.currentDate}</span>
                <span className="text-[11px] text-slate-400 block truncate">{userClub?.name || tx('監督携帯', 'Manager Phone', 'Móvil')}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {unreadTotal > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-mono font-bold tabular-nums">
                  {tx('未読', 'Unread', 'Sin leer')} {unreadTotal}
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                aria-label={tx('スマホを閉じる', 'Close Phone', 'Cerrar móvil')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Action Feedback Banner */}
        {actionBanner && (
          <div className="mx-3 mt-2.5 px-3 py-2 rounded-xl bg-emerald-950/90 border border-blue-500/50 text-emerald-200 text-xs font-semibold flex items-center gap-2 shrink-0">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{tr(actionBanner)}</span>
          </div>
        )}

        {/* Main Scrollable Screen Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          
          {/* LAUNCHER HOME SCREEN */}
          {activeApp === 'launcher' && (
            <div className="space-y-4">
              {/* Mini Club Summary Widget */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 border border-white/[0.08] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{safeState.manager.name} {tx('監督', 'Manager', 'Mánager')}</span>
                  <span className="font-mono text-emerald-400 font-bold tabular-nums">{t.boardConfidence} {getCanonicalBoardConfidence(safeState)}%</span>
                </div>
                <div className="text-sm font-bold text-white">{userClub?.name || tx('クラブ未所属', 'Unattached', 'Sin club')}</div>
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>{t.transferBudget} €{((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M</span>
                  <span>{tx('監督オファー', 'Job Offers', 'Ofertas')} {pendingJobOffers.length}</span>
                </div>
                {(() => {
                  const pendingIntCount = getPendingTransferInterviews(safeState).length;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingIntCount === 0) {
                          onUpdateState(ensureTransferPolicyInterview(safeState));
                        }
                        setSelectedInterviewId(null);
                        setActiveApp('interviews');
                      }}
                      className="w-full mt-1.5 min-h-[38px] px-3 rounded-xl bg-[#0e1420]/85 hover:bg-slate-800 border border-sky-500/35 flex items-center justify-between text-[11px] text-sky-300 font-bold cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <Mic className="w-3.5 h-3.5" />
                        <span>{tx('移籍メディア取材ルーム', 'Transfer Media Room', 'Sala de Prensa')}</span>
                      </span>
                      <span className="font-mono text-emerald-400 tabular-nums">
                        {pendingIntCount > 0 ? `${tx('待機', 'Pending', 'Pendientes')} ${pendingIntCount} →` : `${tx('開く', 'Open', 'Abrir')} →`}
                      </span>
                    </button>
                  );
                })()}
              </div>

              {/* App Grid (All buttons >= 44px) */}
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'news' as const,
                    label: tx('ニュース', 'News', 'Noticias'),
                    sub: tx('みんなの反応', 'Fan SNS', 'Redes'),
                    badge: 0,
                    color: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
                    icon: Newspaper
                  },
                  {
                    id: 'mail' as const,
                    label: tx('メール', 'Mail', 'Correo'),
                    sub: tx('返信・オファー', 'Inbox & Offers', 'Ofertas'),
                    badge: unreadInboxEmails + pendingJobOffers.length + pendingNtOffers.length,
                    color: 'bg-emerald-500/15 border-blue-500/35 text-emerald-300',
                    icon: Mail
                  },
                  {
                    id: 'front_office' as const,
                    label: tx('フロント連絡', 'Front Office', 'Directiva'),
                    sub: tx('6カテゴリ定型相談', '6-Theme Choices', '6 Categorías'),
                    badge: 0,
                    color: 'bg-indigo-500/15 border-indigo-500/35 text-indigo-300',
                    icon: Building2
                  },
                  {
                    id: 'player_dm' as const,
                    label: tx('選手DM', 'Player DMs', 'Mensajes'),
                    sub: tx('個人メッセージ', 'Direct Talks', 'Charlas'),
                    badge: unreadPlayerDms,
                    color: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
                    icon: MessageSquare
                  },
                  {
                    id: 'notices' as const,
                    label: tx('お知らせ', 'Notices', 'Avisos'),
                    sub: tx('クラブ公式通達', 'Club Updates', 'Comunicados'),
                    badge: 0,
                    color: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
                    icon: Shield
                  },
                  {
                    id: 'notifications' as const,
                    label: tx('監督通知', 'Alerts', 'Alertas'),
                    sub: tx('スキル・査定', 'Skills & Reviews', 'Notif.'),
                    badge: 0,
                    color: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
                    icon: Bell
                  },
                  {
                    id: 'transfers' as const,
                    label: tx('移籍情報', 'Transfers', 'Fichajes'),
                    sub: tx('市場・オファー', 'Market & Bids', 'Mercado'),
                    badge: 0,
                    color: 'bg-teal-500/15 border-teal-500/35 text-teal-300',
                    icon: Briefcase
                  },
                  {
                    id: 'matches' as const,
                    label: tx('試合情報', 'Matches', 'Partidos'),
                    sub: tx('日程・結果', 'Schedule & Results', 'Calendario'),
                    badge: 0,
                    color: 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300',
                    icon: Calendar
                  }
                ].map(app => {
                  const Icon = app.icon;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        setSelectedPostId(null);
                        setSelectedEmailId(null);
                        setActiveApp(app.id);
                      }}
                      className="relative min-h-[92px] p-2.5 rounded-2xl bg-[#121926] hover:bg-slate-800/90 border border-white/[0.08] flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer active:scale-[0.97]"
                    >
                      {app.badge > 0 && (
                        <span className="absolute top-1.5 right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-black flex items-center justify-center tabular-nums">
                          {app.badge}
                        </span>
                      )}
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${app.color}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-white leading-tight">{app.label}</span>
                      <span className="text-[9px] text-slate-400 leading-tight">{app.sub}</span>
                    </button>
                  );
                })}

                {/* Team Hub App Shortcut */}
                {Boolean(state.userClubId) && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTeamHub();
                    }}
                    className="relative min-h-[92px] p-2.5 rounded-2xl bg-blue-950/40 hover:bg-emerald-900/50 border border-blue-500/40 flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer active:scale-[0.97]"
                  >
                    <div className="w-10 h-10 rounded-xl border bg-emerald-500/20 border-blue-500/40 text-emerald-300 flex items-center justify-center">
                      <Users className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold text-emerald-200 leading-tight">{tx('チームハブ', 'Team Hub', 'Gestión Equipo')}</span>
                    <span className="text-[9px] text-emerald-400/80 leading-tight">{tx('契約・年俸交渉', 'Contracts & Wages', 'Contratos')}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* APP 1: NEWS + みんなの反応・移籍SNS */}
          {activeApp === 'news' && !selectedPost && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{tx('ニュース・移籍SNSタイムライン', 'News & Transfer SNS Feed', 'Noticias y Redes Sociales')}</span>
                <span className="text-[10px] text-slate-400 font-mono tabular-nums">{sp.newsFeed.length}</span>
              </div>

              {/* Quick Interview Bar */}
              {(() => {
                const pendingInts = getPendingTransferInterviews(safeState);
                return (
                  <button
                    type="button"
                    onClick={() => {
                      if (pendingInts.length === 0) {
                        const ensured = ensureTransferPolicyInterview(safeState);
                        onUpdateState(ensured);
                      }
                      setActiveApp('interviews');
                    }}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-2xl bg-[#121926] hover:bg-slate-800 border border-sky-500/40 flex items-center justify-between text-xs cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 font-bold text-sky-300">
                      <Mic className="w-4 h-4 shrink-0" />
                      <span>{tx('移籍報道・監督インタビュー対応', 'Transfer Media Interviews', 'Entrevistas de Mercado')}</span>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-400 font-bold tabular-nums">
                      {pendingInts.length > 0 ? `${tx('待機', 'Pending', 'Pend.')} ${pendingInts.length} →` : `${tx('補強方針を語る', 'Give Briefing', 'Declarar')} →`}
                    </span>
                  </button>
                );
              })()}

              {/* Category Filter */}
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'all' as const, label: tx('すべて', 'All', 'Todo') },
                  { id: 'rumor' as const, label: tx('移籍の噂・決定', 'Rumors & Deals', 'Mercado') },
                  { id: 'match' as const, label: tx('試合・クラブ', 'Matches & Club', 'Partidos') }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setNewsCategoryFilter(tab.id)}
                    className={`min-h-[38px] rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                      newsCategoryFilter === tab.id
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                        : 'bg-[#121926] border-white/[0.08] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {sp.newsFeed
                .filter(post => {
                  if (newsCategoryFilter === 'rumor') return Boolean(post.isTransferRumor || post.category === 'transfer');
                  if (newsCategoryFilter === 'match') return post.category !== 'transfer' && !post.isTransferRumor;
                  return true;
                })
                .map(post => {
                  const titleText = tr(post.title);
                  const summaryText = tr(post.summary);
                  const score = !post.isTransferRumor ? extractScoreFromText(`${titleText} ${summaryText}`) : null;
                  const pos = extractPositionFromText(`${titleText} ${summaryText}`);
                  const credColor =
                    post.rumorCredibility === '非常に高い'
                      ? 'text-emerald-400'
                      : post.rumorCredibility === '高い'
                        ? 'text-sky-400'
                        : post.rumorCredibility === '普通'
                          ? 'text-amber-300'
                          : 'text-rose-400';
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => {
                        setSnsFilter('all');
                        markNewsRead(post.id);
                      }}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                        post.isRead
                          ? 'bg-[#121926]/70 border-white/[0.08]'
                          : 'bg-[#121926] border-sky-500/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span className="text-sky-400 uppercase font-bold">
                              {post.isTransferRumor ? tx('移籍SNS', 'TRANSFER SNS', 'MERCADO SNS') : localizeNewsCat(post.category)}
                              {post.mediaSource ? ` · ${tr(post.mediaSource)}` : ''}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400 tabular-nums">{post.date}</span>
                            {pos && (
                              <span className="inline-flex items-center gap-0.5 text-slate-300">
                                <span className="text-slate-600">·</span>
                                <PositionPictogram position={pos} className="w-3 h-3" />
                                <span>{pos}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-white leading-snug">{titleText}</div>
                          <p className="text-[11px] text-slate-400 line-clamp-1">{summaryText}</p>
                        </div>
                        {score && (
                          <div className="shrink-0 px-2 py-1 rounded-xl bg-[#0b0f17] border border-blue-500/35 text-center font-mono tabular-nums">
                            <span className="text-[8px] text-slate-500 block uppercase">FT</span>
                            <span className="text-xs font-black text-emerald-400 whitespace-nowrap">
                              {score.home}-{score.away}
                            </span>
                          </div>
                        )}
                      </div>
                      {post.isTransferRumor && (
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono pt-0.5">
                          <span className={
                            post.transferStatusLabel === '移籍成立' || post.transferStatusLabel === '契約延長'
                              ? 'text-emerald-400 font-bold'
                              : post.transferStatusLabel === '移籍不成立' || post.transferStatusLabel === '退団決定' || post.transferStatusLabel === '契約満了'
                                ? 'text-rose-400 font-bold'
                                : post.hasFormalOffer
                                  ? 'text-emerald-400 font-bold'
                                  : 'text-amber-300'
                          }>
                            {post.transferStatusLabel ? tr(post.transferStatusLabel) : (post.hasFormalOffer ? tx('正式オファーあり', 'Formal Bid', 'Oferta Formal') : tx('関心・噂段階', 'Interest / Rumor', 'Interés / Rumor'))}
                          </span>
                          {post.rumorCredibility && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className={`font-bold ${credColor}`}>{tx('信頼度', 'Credibility', 'Fiabilidad')}: {tr(post.rumorCredibility)}</span>
                            </>
                          )}
                        </div>
                      )}
                      <div className="text-[10px] text-emerald-400 font-semibold flex items-center justify-between pt-0.5">
                        <span className="flex items-center gap-1 font-mono tabular-nums">
                          <MessageSquare className="w-3 h-3" />
                          <span>{tx(`SNS反応 ${post.comments.length}件 →`, `${post.comments.length} SNS Replies →`, `${post.comments.length} comentarios →`)}</span>
                        </span>
                        {post.managerStatement && (
                          <span className="text-sky-300 flex items-center gap-1">
                            <Mic className="w-3 h-3" />
                            <span>{tx('監督コメント', 'Quote Live', 'Cita Activa')}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          {activeApp === 'news' && selectedPost && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-[#121926] border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className="text-sky-400 uppercase font-bold">
                    {selectedPost.isTransferRumor ? tx('移籍SNS報道', 'TRANSFER SNS REPORT', 'REPORTE MERCADO') : localizeNewsCat(selectedPost.category)}
                    {selectedPost.mediaSource ? ` · ${tr(selectedPost.mediaSource)}` : ''}
                  </span>
                  <span className="tabular-nums">{selectedPost.date}</span>
                </div>
                <h4 className="text-sm font-bold text-white leading-snug">{tr(selectedPost.title)}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{tr(selectedPost.summary)}</p>
                {selectedPost.isTransferRumor && (
                  <div className="pt-2 border-t border-white/[0.07] space-y-1.5 text-[11px] font-mono">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={selectedPost.hasFormalOffer || selectedPost.transferStatusLabel === '移籍成立' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-semibold'}>
                        {tx('状態', 'Status', 'Estado')}: {selectedPost.transferStatusLabel ? tr(selectedPost.transferStatusLabel) : (selectedPost.hasFormalOffer ? tx('正式オファー／クラブ間協議あり', 'Formal Bid / Club Talks', 'Oferta Formal / Negociación') : tx('正式オファーなし（関心・検討段階）', 'No Formal Bid (Interest Stage)', 'Sin Oferta Formal (Solo Interés)'))}
                      </span>
                      {selectedPost.rumorCredibility && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-200 font-bold">{tx('信頼度', 'Credibility', 'Fiabilidad')}: {tr(selectedPost.rumorCredibility)}</span>
                        </>
                      )}
                    </div>
                    {selectedPost.transferMeta && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                        {selectedPost.transferMeta.fromClubName && selectedPost.transferMeta.toClubName && (
                          <span>
                            {selectedPost.transferMeta.fromClubName} → <span className="text-slate-200 font-semibold">{selectedPost.transferMeta.toClubName}</span>
                          </span>
                        )}
                        {selectedPost.transferMeta.transferTypeLabel && (
                          <span>· {tr(selectedPost.transferMeta.transferTypeLabel)}</span>
                        )}
                        {selectedPost.transferMeta.feeDisplay && (
                          <span className="text-emerald-300 font-semibold">· {tr(selectedPost.transferMeta.feeDisplay)}</span>
                        )}
                        {selectedPost.transferMeta.contractYears !== undefined && (
                          <span>· {selectedPost.transferMeta.contractYears}{tx('年契約', ' yr deal', ' años')}</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {selectedPost.managerStatement && (
                  <div className="mt-2 p-2.5 rounded-xl bg-sky-950/40 border border-sky-500/35 space-y-1 text-xs">
                    <div className="text-[10px] font-bold text-sky-300">
                      🎤 {safeState.manager.name} ({selectedPost.managerStatement.date})
                    </div>
                    <p className="text-slate-200 leading-relaxed">「{tr(selectedPost.managerStatement.quote)}」</p>
                  </div>
                )}
                {(() => {
                  const linkedInt = (safeState.transferInterviews || []).find(
                    i =>
                      i.status === 'pending' &&
                      (i.linkedNewsPostId === selectedPost.id ||
                        (selectedPost.relatedPlayerId && i.relatedPlayerId === selectedPost.relatedPlayerId))
                  );
                  if (!linkedInt) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedInterviewId(linkedInt.id);
                        setActiveApp('interviews');
                      }}
                      className="w-full min-h-[44px] mt-1 px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                      <span>{tx('この報道についての記者インタビューに回答する', 'Respond to Press Question on This Story', 'Responder a Prensa sobre esta Noticia')}</span>
                    </button>
                  );
                })()}
              </div>

              {/* SNS Perspective Filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px]">
                {[
                  { id: 'all' as const, label: `${tx('すべて', 'All', 'Todo')} (${selectedPost.comments.length})` },
                  { id: 'positive' as const, label: tx('肯定・期待', 'Positive', 'Positivo') },
                  { id: 'critical' as const, label: tx('批判・疑問', 'Critical', 'Crítico') },
                  { id: 'analysis' as const, label: tx('戦術・経営', 'Tactical/Fin', 'Táctica/Fin') },
                  { id: 'banter' as const, label: tx('ネタ・他サポ', 'Banter/Rivals', 'Humor/Rivales') }
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSnsFilter(f.id)}
                    className={`min-h-[44px] px-2.5 rounded-lg border font-bold whitespace-nowrap cursor-pointer ${
                      snsFilter === f.id
                        ? 'bg-emerald-500/20 border-blue-500/50 text-emerald-300'
                        : 'bg-[#121926] border-white/[0.08] text-slate-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300 px-1 flex items-center justify-between">
                  <span>💬 {tx('SNSのみんなの反応', 'Fan & Media Reactions', 'Reacciones en Redes')}</span>
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">{selectedPost.comments.length}</span>
                </div>
                {selectedPost.comments
                  .filter(cmt => {
                    if (snsFilter === 'all') return true;
                    const p = cmt.perspectiveLabel || '';
                    const r = cmt.authorRole || '';
                    if (snsFilter === 'positive') return cmt.sentiment === 'positive';
                    if (snsFilter === 'critical') return cmt.sentiment === 'critical' || p.includes('批判') || p.includes('疑問') || p.includes('懐疑') || p.includes('反対') || p.includes('懸念');
                    if (snsFilter === 'analysis') return p.includes('戦術') || p.includes('経営') || p.includes('財務') || p.includes('移籍金') || p.includes('若手') || p.includes('分析') || r.includes('戦術') || r.includes('財務') || r.includes('育成');
                    if (snsFilter === 'banter') return p.includes('皮肉') || p.includes('ジョーク') || p.includes('ユーモア') || p.includes('ライバル') || p.includes('他クラブ') || p.includes('他サポ') || r.includes('ネタ') || r.includes('皮肉') || r.includes('ライバル');
                    return true;
                  })
                  .map(cmt => {
                    const key = `${selectedPost.id}_${cmt.id}`;
                    const isLiked = !!likedCommentIds[key];
                    const isReposted = !!repostedCommentIds[key];
                    const roleColor =
                      cmt.sentiment === 'positive'
                        ? 'text-emerald-400'
                        : cmt.sentiment === 'critical'
                          ? 'text-rose-400'
                          : cmt.sentiment === 'mixed'
                            ? 'text-amber-300'
                            : 'text-sky-400';
                    return (
                      <div key={cmt.id} className="p-3 rounded-2xl bg-[#121926]/90 border border-white/[0.08] space-y-2">
                        <div className="flex items-start justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                                cmt.sentiment === 'positive'
                                  ? 'bg-emerald-500/15 border-blue-500/35 text-emerald-400'
                                  : cmt.sentiment === 'critical'
                                    ? 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                                    : cmt.sentiment === 'mixed'
                                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                      : 'bg-sky-500/15 border-sky-500/35 text-sky-400'
                              }`}
                              aria-hidden="true"
                            >
                              {/* Faceless geometric fan/reporter silhouette */}
                              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                                <circle cx="12" cy="8" r="3.8" fillOpacity="0.85" />
                                <path d="M5 19.5c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5v.5H5v-.5z" fillOpacity="0.7" />
                              </svg>
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">{tr(cmt.author)}</div>
                              <div className="text-[10px] text-slate-400 font-mono truncate">
                                {cmt.handle} · {tr(cmt.authorRole || tx('サポ', 'Fan', 'Afición'))} · {tr(cmt.postedAt || tx('数分後', 'Just now', 'Ahora'))}
                              </div>
                            </div>
                          </div>
                          <span className={`text-[10px] font-bold shrink-0 ${roleColor}`}>
                            {tr(cmt.perspectiveLabel || cmt.authorRole || tx('サポ反応', 'Fan Reaction', 'Opinión'))}
                          </span>
                        </div>
                        {cmt.replyToAuthor && (
                          <div className="text-[10px] text-sky-400 font-mono">
                            {tx('返信先', 'Replying to', 'Respondiendo a')}: {tr(cmt.replyToAuthor)}
                          </div>
                        )}
                        <p className="text-xs text-slate-200 leading-relaxed">{tr(cmt.text)}</p>
                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleToggleLikeComment(selectedPost.id, cmt.id)}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-mono flex items-center gap-1 cursor-pointer transition-colors ${
                              isLiked ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <Heart className="w-3 h-3" />
                            <span className="tabular-nums">{cmt.likes}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleRepostComment(selectedPost.id, cmt.id)}
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-mono flex items-center gap-1 cursor-pointer transition-colors ${
                              isReposted ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/40' : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <Repeat2 className="w-3 h-3" />
                            <span className="tabular-nums">{cmt.reposts ?? 0}</span>
                          </button>
                          {cmt.wave && cmt.wave > 1 && (
                            <span className="text-[10px] text-sky-400 font-semibold ml-auto">{tx('続報・会見後', 'Follow-Up', 'Post-Rueda')}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* APP 9: TRANSFER INTERVIEWS */}
          {activeApp === 'interviews' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Mic className="w-4 h-4 text-sky-400" />
                  <span>{tx('移籍報道・監督インタビュー', 'Transfer Media Briefings', 'Entrevistas de Fichajes')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedInterviewId(null);
                    setActiveApp('news');
                  }}
                  className="text-[11px] text-sky-400 font-bold cursor-pointer"
                >
                  {tx('SNSニュースへ →', 'To News Feed →', 'Ir a Noticias →')}
                </button>
              </div>

              {pendingNtInterviews.length > 0 && (
                <div className="space-y-2">
                  {pendingNtInterviews.map(nv => (
                    <div key={nv.id} className="p-3.5 rounded-2xl bg-sky-950/35 border border-sky-500/40 space-y-2">
                      <div className="text-[10px] font-mono text-sky-300 font-bold">{tr(nv.mediaSource)} · {tx('代表会見', 'NT Press', 'Prensa Selección')}</div>
                      <p className="text-xs font-bold text-white">「{tr(nv.question)}」</p>
                      <div className="space-y-1.5">
                        {nv.choices.map(ch => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => handleAnswerNtInterview(nv.id, ch.id)}
                            className="w-full text-left min-h-[40px] p-2 rounded-xl bg-[#0b0f17] hover:bg-slate-800 border border-white/[0.10] cursor-pointer"
                          >
                            <div className="text-[11px] font-bold text-sky-300">{tr(ch.label)}</div>
                            <div className="text-[11px] text-slate-300">{tr(ch.quote)}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(safeState.transferInterviews || []).length === 0 && pendingNtInterviews.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[#121926] border border-white/[0.08] text-center space-y-3">
                  <p className="text-xs text-slate-400">{tx('現在待機中の移籍関連メディア取材はありません。', 'No pending transfer media questions.', 'No hay preguntas pendientes.')}</p>
                  <button
                    type="button"
                    onClick={() => onUpdateState(ensureTransferPolicyInterview(safeState))}
                    className="min-h-[44px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {tx('補強方針の囲み取材を受ける', 'Start Transfer Policy Briefing', 'Atender a Prensa')}
                  </button>
                </div>
              ) : (
                (safeState.transferInterviews || [])
                  .filter(inv => !selectedInterviewId || inv.id === selectedInterviewId)
                  .slice(0, 8)
                  .map(inv => (
                    <div key={inv.id} className="p-3.5 rounded-2xl bg-[#121926] border border-white/[0.08] space-y-2.5">
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span className="text-sky-400 font-bold">{tr(inv.mediaSource)} · {tr(inv.scenarioLabel)}</span>
                        <span className="tabular-nums">{inv.createdDate}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        <span className={inv.hasFormalOffer ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                          {inv.hasFormalOffer ? tx('正式オファー確認済', 'Formal Offer Confirmed', 'Oferta Formal') : tx('噂・関心段階', 'Rumor / Interest', 'Rumor / Interés')}
                        </span>
                        {inv.credibility ? ` · ${tx('信頼度', 'Credibility', 'Fiabilidad')}: ${tr(inv.credibility)}` : ''}
                      </div>
                      <p className="text-xs font-bold text-white leading-relaxed">「{tr(inv.question)}」</p>

                      {inv.status === 'pending' ? (
                        <div className="space-y-1.5 pt-1">
                          {inv.choices.map(ch => (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => handleAnswerTransferInterview(inv.id, ch.id)}
                              className="w-full text-left min-h-[44px] p-2.5 rounded-xl bg-[#0b0f17] hover:bg-slate-800 border border-white/[0.10] hover:border-blue-500/50 transition-colors cursor-pointer space-y-0.5"
                            >
                              <div className="text-[11px] font-bold text-emerald-300">{tr(ch.label)}</div>
                              <div className="text-[11px] text-slate-300 leading-snug">{tr(ch.text)}</div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-blue-950/25 border border-blue-500/30 text-[11px] space-y-1">
                          <div className="text-emerald-300 font-bold">✓ {tx('回答済み', 'Answered', 'Respondido')} ({inv.answeredDate})</div>
                          <div className="text-slate-200">「{tr(inv.answerText)}」</div>
                          {inv.linkedNewsPostId && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedInterviewId(null);
                                setActiveApp('news');
                                markNewsRead(inv.linkedNewsPostId!);
                              }}
                              className="text-sky-400 font-bold text-[10px] pt-1 cursor-pointer"
                            >
                              {tx('連動したSNS反応を見る →', 'View SNS Reactions →', 'Ver Reacciones →')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
              )}
              {selectedInterviewId && (
                <button
                  type="button"
                  onClick={() => setSelectedInterviewId(null)}
                  className="w-full min-h-[40px] rounded-xl bg-[#121926] border border-white/[0.08] text-xs text-slate-300 font-bold cursor-pointer"
                >
                  {tx('すべての取材リストを表示', 'Show All Briefings', 'Mostrar Todas')}
                </button>
              )}
            </div>
          )}

          {/* APP 2 & 4: MAIL & PLAYER DM */}
          {(activeApp === 'mail' || activeApp === 'player_dm') && !selectedEmail && (
            <div className="space-y-3">
              {/* Pending National Team Manager Offers */}
              {activeApp === 'mail' && pendingNtOffers.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>{tx(`届いている代表監督オファー (${pendingNtOffers.length}件)`, `National Team Offers (${pendingNtOffers.length})`, `Ofertas de Selección (${pendingNtOffers.length})`)}</span>
                  </div>
                  {pendingNtOffers.map(offer => (
                    <div key={offer.id} className="p-3.5 rounded-2xl bg-sky-950/35 border border-sky-500/40 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">{offer.flag} {offer.nationName}</span>
                        <span className="text-[10px] font-mono text-sky-300">FIFA #{offer.fifaRank} · {offer.confederation}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{tr(offer.offerReason)}</p>
                      <div className="text-[11px] font-mono text-emerald-300">
                        {tx('目標', 'Target', 'Objetivo')}: {tr(offer.targetObjective)}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 pt-1 relative z-10">
                        {safeState.userClubId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAcceptNtOffer(offer.id, 'dual');
                            }}
                            className="min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] cursor-pointer"
                          >
                            {tx('クラブ兼任', 'Dual Role', 'Doble Cargo')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAcceptNtOffer(offer.id, 'sole');
                          }}
                          className={`min-h-[40px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] cursor-pointer ${!safeState.userClubId ? 'col-span-2' : ''}`}
                        >
                          {tx('代表専念', 'Sole NT', 'Solo Selección')}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeclineNtOffer(offer.id);
                          }}
                          className="min-h-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-[11px] cursor-pointer"
                        >
                          {tx('辞退', 'Decline', 'Rechazar')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Pending Manager Job Offers Highlight */}
              {activeApp === 'mail' && pendingJobOffers.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-amber-300">
                    🏆 {tx(`届いているクラブ監督オファー (${pendingJobOffers.length}件)`, `Club Manager Job Offers (${pendingJobOffers.length})`, `Ofertas de Clubes (${pendingJobOffers.length})`)}
                  </div>
                  {pendingJobOffers.map((offer: ManagerJobOffer) => (
                    <div key={offer.id} className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/40 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">{offer.clubName}</span>
                        <span className="text-[10px] font-mono text-amber-300">{localizeComp(offer.leagueName || (offer as any).league || '')}</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{tr(offer.message || '')}</p>
                      <div className="text-[11px] font-mono text-emerald-300 tabular-nums">
                        {offer.contractYears || 2} {tx('年', 'yr', 'años')} / €{((offer.weeklyWage ?? (offer as any).weeklySalary ?? 0)).toLocaleString()} {tx('/週', '/wk', '/sem')} / {tx('予算', 'Budget', 'Presupuesto')} €{(((offer.transferBudget ?? 0)) / 1000000).toFixed(1)}M
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleJobOfferAction(offer.id, 'accept')}
                          className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer"
                        >
                          {tx('受諾して就任', 'Accept Job', 'Aceptar')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJobOfferAction(offer.id, 'negotiate')}
                          className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer"
                        >
                          {tx('条件交渉', 'Negotiate', 'Negociar')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJobOfferAction(offer.id, 'decline')}
                          className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs cursor-pointer"
                        >
                          {tx('辞退', 'Decline', 'Rechazar')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-white">
                  {activeApp === 'player_dm' ? tx('選手からの個別メッセージ', 'Player Direct Messages', 'Mensajes de Jugadores') : tx('受信メールボックス', 'Inbox', 'Bandeja de Entrada')}
                </div>
                <button
                  type="button"
                  onClick={() => markAllEmailsRead(activeApp === 'player_dm' ? 'player_dm' : 'mail')}
                  disabled={activeApp === 'player_dm' ? unreadPlayerDms === 0 : unreadInboxEmails === 0}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#121926] border border-white/[0.08] text-[11px] text-emerald-400 font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default whitespace-nowrap shrink-0"
                >
                  {tx('すべて既読にする', 'Mark All Read', 'Marcar Todo Leído')}
                </button>
              </div>
              {sp.emails
                .filter(e => activeApp === 'mail' || e.senderType === 'player')
                .map(email => {
                  const isPlayerSender = email.senderType === 'player';
                  return (
                    <button
                      key={email.id}
                      type="button"
                      onClick={() => markEmailRead(email.id)}
                      className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                        email.isRead
                          ? 'bg-[#121926]/70 border-white/[0.08]'
                          : 'bg-[#121926] border-blue-500/45'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                          isPlayerSender
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            : 'bg-emerald-500/15 border-blue-500/35 text-emerald-300'
                        }`}
                        aria-hidden="true"
                      >
                        {isPlayerSender ? (
                          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                            <circle cx="12" cy="7.5" r="3.2" fillOpacity="0.85" />
                            <path d="M6.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5v.5h-11v-.5z" fillOpacity="0.7" />
                          </svg>
                        ) : (
                          <Building2 className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-bold text-emerald-400 truncate flex items-center gap-1.5">
                            {!email.isRead && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />}
                            <span className="truncate">{tr(email.senderName)}</span>
                          </span>
                          <span className="text-slate-400 font-mono tabular-nums shrink-0">{email.date}</span>
                        </div>
                        <div className="text-xs font-bold text-white truncate">{tr(email.subject)}</div>
                        <p className="text-[11px] text-slate-400 truncate">{tr(email.body)}</p>
                        <div className="text-[10px] font-mono text-slate-500 pt-0.5">
                          {email.isReplied
                            ? `✓ ${tx('返信済み', 'Replied', 'Respondido')} · ${tr(email.replyChosenLabel || tx('対応済', 'Handled', 'Atendido'))}`
                            : email.replyOptions
                              ? tx('返信選択あり →', 'Reply Options →', 'Opciones →')
                              : tx('詳細を見る →', 'Read →', 'Leer →')}
                        </div>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          {(activeApp === 'mail' || activeApp === 'player_dm') && selectedEmail && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-[#121926] border border-white/[0.08] space-y-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <div>
                    <span className="font-bold text-emerald-400 block">{tr(selectedEmail.senderName)}</span>
                    <span className="text-slate-500">{tr(selectedEmail.senderRole)}</span>
                  </div>
                  <span className="text-slate-400 font-mono tabular-nums">{selectedEmail.date}</span>
                </div>
                <h4 className="text-sm font-bold text-white">{tr(selectedEmail.subject)}</h4>
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">{tr(selectedEmail.body)}</p>
              </div>

              {selectedEmail.isReplied && selectedEmail.replyText && (
                <div className="p-3.5 rounded-2xl bg-blue-950/25 border border-blue-500/30 text-xs space-y-1 ml-4">
                  <div className="text-[10px] font-bold text-emerald-400">{tx('あなたの返信', 'Your Reply', 'Tu Respuesta')} ({selectedEmail.replyDate})</div>
                  <p className="text-emerald-100 leading-relaxed">{tr(selectedEmail.replyText)}</p>
                </div>
              )}

              {!selectedEmail.isReplied && selectedEmail.replyOptions && selectedEmail.replyOptions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-300">{tx('返信を選択してください:', 'Choose a reply:', 'Elige una respuesta:')}</div>
                  {selectedEmail.replyOptions.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleReplyPlayerEmail(selectedEmail.id, opt.id)}
                      className="w-full min-h-[48px] text-left p-3 rounded-2xl bg-[#121926] hover:bg-slate-800 border border-blue-500/30 space-y-1 cursor-pointer transition-colors"
                    >
                      <div className="text-xs font-bold text-emerald-300">{tr(opt.label)}</div>
                      <div className="text-[11px] text-slate-300">「{tr(opt.replyPreview)}」</div>
                      <div className="text-[10px] text-slate-500">{tr(opt.outcomeDescription)}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* APP 3: FRONT OFFICE TEMPLATE COMMUNICATION */}
          {activeApp === 'front_office' && (
            <div className="flex flex-col h-full space-y-2.5">
              {/* Header */}
              <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs text-white">{t.frontOfficeTitle}</strong>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-blue-500/30">
                    {tx('6カテゴリ選択式', '6 Categories', '6 Categorías')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {t.frontOfficeNoAutoWarning}
                </p>

                {/* 6 Category Tabs */}
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {FRONT_OFFICE_CATEGORY_META.map(cat => {
                    const active = selectedFoCategory === cat.id;
                    const localizedLabel = localizeFrontOfficeCategory(cat.id, cat.label, language);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedFoCategory(cat.id)}
                        title={localizedLabel}
                        className={`min-h-[36px] px-2 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer truncate ${
                          active
                            ? 'bg-blue-600 text-white border-emerald-400'
                            : 'bg-[#0b0f17] border-white/[0.08] text-slate-300 hover:border-white/[0.10]'
                        }`}
                      >
                        {localizedLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clickable Template Options for Selected Category */}
              <div className="space-y-1.5 bg-[#121926]/70 border border-white/[0.08] rounded-2xl p-2.5 max-h-44 overflow-y-auto">
                <div className="text-[10px] font-bold text-slate-400 px-1">
                  {t.frontOfficeReplyBtn}:
                </div>
                {availableFoTemplates.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSendFrontOfficeTemplate(opt)}
                    className="w-full text-left min-h-[42px] p-2.5 rounded-xl bg-[#0b0f17] hover:bg-slate-800 border border-white/[0.08] hover:border-blue-500/50 transition-colors cursor-pointer space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-emerald-300">{tr(opt.title || opt.label)}</span>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">{t.frontOfficeSendBtn} →</span>
                    </div>
                    <div className="text-[11px] text-slate-300 leading-snug">{tr(opt.text || opt.promptText)}</div>
                  </button>
                ))}
              </div>

              {/* Communication History Thread */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5 rounded-2xl bg-[#121926]/70 border border-white/[0.08] min-h-[180px]">
                {sp.frontOfficeThread.map(msg => {
                  const isUser = msg.sender === 'manager';
                  return (
                    <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[92%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                          isUser
                            ? 'rounded-tr-sm bg-emerald-600/25 border border-blue-500/40 text-emerald-100'
                            : 'rounded-tl-sm bg-[#0b0f17] border border-white/[0.08] text-slate-200'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-slate-400 mb-0.5 flex items-center justify-between gap-2">
                          <span>{isUser ? tx('あなた（監督）', 'You (Manager)', 'Tú (Mánager)') : tx('強化部・フロント', 'Front Office', 'Directiva')} · {msg.date}</span>
                        </div>
                        <p>{tr(msg.text)}</p>
                        {!isUser && msg.analysisSummary && (
                          <div className="mt-2 p-2 rounded-xl bg-[#121926]/90 border border-white/[0.08] text-[11px] text-slate-300">
                            <span className="text-[10px] font-bold text-sky-400 block mb-0.5">{tx('現状分析', 'Situation Analysis', 'Análisis')}</span>
                            <span>{tr(msg.analysisSummary)}</span>
                          </div>
                        )}
                        {!isUser && msg.recommendations && msg.recommendations.length > 0 && (
                          <div className="mt-2 space-y-1.5">
                            {msg.recommendations.map((rec, rIdx) => (
                              <div key={rIdx} className="p-2 rounded-xl bg-[#121926]/85 border border-indigo-500/25 text-[11px]">
                                <div className="flex items-center gap-1.5 font-bold text-indigo-300">
                                  <span className="text-[9px] px-1 py-0.2 rounded bg-indigo-500/20 uppercase font-mono">
                                    {tr(rec.category || rec.position || tx('提案', 'IDEA', 'IDEA'))}
                                  </span>
                                  <span>{rec.title ? tr(rec.title) : rec.playerName ? localizePlayer(rec.playerName) : tx('フロント提案', 'Front Office Proposal', 'Propuesta Directiva')}</span>
                                </div>
                                <p className="text-slate-300 mt-0.5 leading-snug">{tr(rec.detail || rec.reason || rec.merit || '')}</p>
                              </div>
                            ))}
                          </div>
                        )}
                        {msg.proposedAction && msg.proposedAction.type !== 'none' && (
                          <div className="mt-2 pt-2 border-t border-white/[0.08] space-y-1.5">
                            <div className="text-[11px] font-bold text-amber-300">
                              {tx('提案', 'Proposal', 'Propuesta')}: {tr(msg.proposedAction.summary)}
                            </div>
                            {msg.proposedAction.applied ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-bold">
                                <Check className="w-3.5 h-3.5" /> {tx('実行済み', 'Applied', 'Aplicado')}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleApplyProposedAction(msg.id)}
                                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer"
                              >
                                {tx('この提案を承認・実行する', 'Approve & Execute Action', 'Aprobar y Ejecutar')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* APP 5 & 6: CLUB NOTICES & MANAGER NOTIFICATIONS */}
          {(activeApp === 'notices' || activeApp === 'notifications') && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  {activeApp === 'notices' ? tx('クラブからの公式お知らせ', 'Official Club Notices', 'Comunicados Oficiales') : tx('監督の通知（成長・衰退・査定）', 'Manager Alerts & Reviews', 'Notificaciones')}
                </span>
                <button
                  type="button"
                  onClick={() => markAllNotificationsRead(activeApp)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#121926] border border-white/[0.08] text-[11px] text-emerald-400 font-bold cursor-pointer"
                >
                  {tx('すべて既読にする', 'Mark All Read', 'Marcar Leído')}
                </button>
              </div>
              {(activeApp === 'notices' ? sp.clubNotices : sp.notifications).length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 bg-[#121926]/50 rounded-2xl border border-white/[0.08]">
                  {tx('新しい通知はまだありません。', 'No new notifications yet.', 'Sin notificaciones nuevas.')}
                </div>
              ) : (
                (activeApp === 'notices' ? sp.clubNotices : sp.notifications).map(item => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-2xl border space-y-1 ${
                      item.isRead ? 'bg-[#121926]/60 border-white/[0.08]' : 'bg-[#121926] border-blue-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-emerald-400 uppercase font-bold">{localizeNewsCat(item.type)}</span>
                      <span className="text-slate-400 tabular-nums">{item.date}</span>
                    </div>
                    <div className="text-xs font-bold text-white">{tr(item.title)}</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{tr(item.message)}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* APP 7: TRANSFERS FEED */}
          {activeApp === 'transfers' && (
            <div className="space-y-3">
              <div className="text-xs font-bold text-white">{tx('最新移籍・オファー動向', 'Latest Transfers & Bids', 'Últimos Fichajes y Ofertas')}</div>
              {(safeState.incomingOffers || []).filter(o => o.status === 'pending').length > 0 && (
                <div className="p-3 rounded-2xl bg-blue-950/25 border border-blue-500/40 space-y-1.5">
                  <div className="text-xs font-bold text-emerald-300">
                    {tx('届いている獲得オファー（移籍市場タブで回答可能）', 'Incoming Offers (Respond in Transfer Market)', 'Ofertas Recibidas (Ver Mercado)')}
                  </div>
                  {(safeState.incomingOffers || [])
                    .filter(o => o.status === 'pending')
                    .map(o => {
                      const p = safeState.players[o.playerId];
                      const buyer = safeState.clubs[o.buyerClubId];
                      return (
                        <div key={o.id} className="text-[11px] text-slate-200 flex justify-between">
                          <span>{p?.name ? localizePlayer(p.name) : o.playerId} ← {buyer?.shortName ? tr(buyer.shortName) : o.buyerClubId}</span>
                          <span className="font-mono text-emerald-400 tabular-nums">€{(o.fee / 1000000).toFixed(1)}M</span>
                        </div>
                      );
                    })}
                </div>
              )}

              {(safeState.transferHistory || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 bg-[#121926]/50 rounded-2xl border border-white/[0.08]">
                  {tx('成立した移籍取引はまだありません。', 'No completed transfers yet.', 'Sin traspasos completados aún.')}
                </div>
              ) : (
                (safeState.transferHistory || []).slice(0, 20).map(trItem => (
                  <div key={trItem.id} className="p-3 rounded-2xl bg-[#121926] border border-white/[0.08] text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-white truncate">{localizePlayer(trItem.playerName)}</span>
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                          trItem.type === 'dev_loan'
                            ? 'bg-purple-950 text-purple-300 border border-purple-800'
                            : trItem.type === 'loan'
                            ? 'bg-blue-950 text-blue-300 border border-blue-800'
                            : trItem.type === 'loan_return'
                            ? 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        }`}>
                          {trItem.type === 'dev_loan'
                            ? tx('育成レンタル', 'Dev. Loan', 'Cesión Form.')
                            : trItem.type === 'loan'
                            ? tx('レンタル', 'Loan', 'Cesión')
                            : trItem.type === 'loan_return'
                            ? tx('レンタル復帰', 'Loan Return', 'Regreso')
                            : trItem.type === 'buy_option'
                            ? tx('買取OP', 'Buy Option', 'Op. Compra')
                            : tx('完全移籍', 'Permanent', 'Traspaso')}
                        </span>
                        {trItem.timingTag && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-800 text-slate-300 border border-white/[0.10]">
                            {trItem.timingTag === 'pre_appointment'
                              ? tx('就任前', 'Pre-Appt.', 'Pre-Cargo')
                              : trItem.timingTag === 'preseason_history'
                              ? tx('開幕前履歴', 'Pre-Season', 'Pretemporada')
                              : tx('就任後', 'In-Tenure', 'En Cargo')}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {safeState.clubs[trItem.sellerClubId]?.shortName || trItem.sellerClubId} → {safeState.clubs[trItem.buyerClubId]?.shortName || trItem.buyerClubId}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono text-emerald-400 font-bold tabular-nums">
                      {trItem.fee > 0 ? `€${(trItem.fee / 1000000).toFixed(1)}M` : tx('フリー/0M', 'Free/€0', 'Libre/€0')}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* APP 8: MATCHES FEED */}
          {activeApp === 'matches' && (
            <div className="space-y-3">
              <div className="text-xs font-bold text-white">{tx('直近の試合結果', 'Recent Results', 'Últimos Resultados')}</div>
              {recentPlayedMatches.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 bg-[#121926]/50 rounded-2xl border border-white/[0.08]">
                  {tx('消化済みの公式戦はまだありません。', 'No completed official matches yet.', 'Aún no hay partidos jugados.')}
                </div>
              ) : (
                recentPlayedMatches.map(m => (
                  <div key={m.id} className="p-3 rounded-2xl bg-[#121926] border border-white/[0.08] text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 font-mono block tabular-nums">{m.date} · {localizeComp(m.competitionName)}</span>
                      <span className="font-bold text-white truncate block">
                        {safeState.clubs[m.homeClubId]?.shortName || m.homeClubId} vs {safeState.clubs[m.awayClubId]?.shortName || m.awayClubId}
                      </span>
                    </div>
                    <span className="font-mono font-black text-emerald-400 text-sm shrink-0 tabular-nums">
                      {m.homeScore} - {m.awayScore}
                    </span>
                  </div>
                ))
              )}

              <div className="text-xs font-bold text-white pt-1">{tx('今後の試合予定', 'Upcoming Fixtures', 'Próximos Partidos')}</div>
              {upcomingMatches.map(m => (
                <div key={m.id} className="p-3 rounded-2xl bg-[#121926]/70 border border-white/[0.08] text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 font-mono block tabular-nums">{m.date} · {localizeComp(m.competitionName)}</span>
                    <span className="font-semibold text-slate-200 truncate block">
                      {safeState.clubs[m.homeClubId]?.shortName || m.homeClubId} vs {safeState.clubs[m.awayClubId]?.shortName || m.awayClubId}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-amber-300 shrink-0">{tx('予定', 'Scheduled', 'Previsto')}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Home Indicator Bar */}
        <div className="bg-[#121926]/95 px-5 py-2.5 border-t border-white/[0.08] flex items-center justify-around shrink-0">
          <button
            type="button"
            onClick={() => {
              setSelectedPostId(null);
              setSelectedEmailId(null);
              setActiveApp('launcher');
            }}
            className="min-h-[40px] px-4 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-white flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>{t.tabHome}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedPostId(null);
              setSelectedEmailId(null);
              setActiveApp('mail');
            }}
            className="min-h-[40px] px-4 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-white flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Mail className="w-4 h-4" />
            <span>{tx('メール', 'Mail', 'Correo')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedPostId(null);
              setSelectedEmailId(null);
              setActiveApp('front_office');
            }}
            className="min-h-[40px] px-4 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-white flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            <span>{tx('フロント', 'Front Office', 'Directiva')}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
