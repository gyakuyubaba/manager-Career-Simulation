import React, { useState } from 'react';
import { Club, ManagerProfile, NewsItem } from '../types/game';
import { useI18n } from '../i18n/LanguageContext';
import { ManagerPortrait } from './common/ManagerPortrait';
import { ClubEmblem } from './common/ClubEmblem';
import { ArrowLeft, ChevronRight, Check } from 'lucide-react';
import pressBackdrop from '../assets/images/club_press_backdrop_1798029748489.jpg';
import { calculateAppointmentInitialConfidence } from '../engine/boardConfidenceEngine';

export interface InaugurationConfirmPayload {
  clubId: string;
  confidenceDelta: number;
  inaugurationNews: Omit<NewsItem, 'id' | 'date'>;
}

interface Props {
  club: Club;
  manager: ManagerProfile;
  season: string;
  onBack: () => void;
  onStartSeason: (payload: InaugurationConfirmPayload) => void;
}

export const InaugurationPressModal: React.FC<Props> = ({
  club,
  manager,
  season,
  onBack,
  onStartSeason
}) => {
  const { tx, tr } = useI18n();
  const [selectedQuoteId, setSelectedQuoteId] = useState<'ambitious' | 'balanced' | 'development'>('balanced');

  const contractYears = manager.preferredContractYears || 3;
  const personalityBonus =
    manager.mediaApproach === 'polite' ? 2 : manager.mediaApproach === 'bold' ? 1 : 0;
  const personalityLabel =
    manager.personality === 'passionate'
      ? tx('熱血', 'Passionate', 'Apasionado')
      : manager.personality === 'sharp'
        ? tx('毒舌', 'Sharp', 'Directo')
        : manager.personality === 'humorous'
          ? tx('ユーモア', 'Humorous', 'Ingenioso')
          : tx('冷静', 'Calm', 'Sereno');
  const formationTag = manager.preferredFormation ? ` ${manager.preferredFormation}` : '';

  const clubTargetText = tr(club.target || tx('中位以上フィニッシュ', 'Mid-table finish', 'Mitad de tabla'));
  const secondaryTarget =
    club.tier === 'Elite'
      ? tx('主要カップ戦ベスト4以上', 'Domestic Cup Semifinals', 'Semifinales de Copa')
      : club.tier === 'Upper'
        ? tx('カップ戦ベスト8・上位フィニッシュ', 'Cup Quarterfinals & Upper Finish', 'Cuartos de Copa')
        : tx('天皇杯・国内カップ戦ベスト8', 'Domestic Cup Quarterfinals', 'Cuartos de Copa');
  const isTitleClub = club.target === 'リーグ優勝' || club.tier === 'Elite';
  const personalTarget =
    manager.personalAmbition === 'title'
      ? tx('優勝争いへの挑戦', 'Challenge for the Title', 'Pelear el Título')
      : manager.personalAmbition === 'project'
        ? tx(`若手U21積極起用（積極性 ${manager.youthTrust ?? 60}）`, `Youth Development (${manager.youthTrust ?? 60})`, `Cantera (${manager.youthTrust ?? 60})`)
        : isTitleClub
          ? tx('リーグ優勝・タイトル獲得への挑戦', 'Challenge for the League Title', 'Conquistar el Título de Liga')
          : tx('残留・チーム基盤の安定化', 'Stability & Steady Progress', 'Estabilidad y Progreso');

  const baseConfidence = calculateAppointmentInitialConfidence(manager, club);

  const quotes: Array<{
    id: 'ambitious' | 'balanced' | 'development';
    reaction: string;
    quote: string;
    shortHeadline: string;
    effectLabel: string;
    delta: number;
    headline: string;
    body: string;
  }> = [
    {
      id: 'balanced',
      reaction: tx('フロントの反応：好感触。現実的な目標設定が評価された', 'Board reaction: Positive. Realistic targets welcomed.', 'Reacción: Positiva por el realismo.'),
      quote: tx(
        `「${clubTargetText}が最低条件。そこから上を目指します。」`,
        `"${clubTargetText} is the minimum. We aim to climb from there."`,
        `"${clubTargetText} es el mínimo. Apuntamos más arriba."`
      ),
      shortHeadline: tx(`「${clubTargetText}は最低条件」`, `"${clubTargetText} is the minimum"`, `"${clubTargetText} es el mínimo"`),
      effectLabel: tx(`初期信頼度 +${3 + personalityBonus}`, `Trust +${3 + personalityBonus}`, `Confianza +${3 + personalityBonus}`),
      delta: 3 + personalityBonus,
      headline: `【就任会見】「${clubTargetText}は最低条件」${manager.name}監督、${tr(club.name)}に就任`,
      body: `${tr(club.name)}の新監督に就任した${manager.name}氏（${manager.age}歳）は${contractYears}年契約を締結。堅実な目標設定でフロントの信頼を獲得した。`
    },
    {
      id: 'ambitious',
      reaction: tx('フロントの反応：期待と不安が入り混じる。強気な発言に注目が集まった', 'Board reaction: Mixed excitement & pressure. Bold claim grabbed headlines.', 'Reacción: Expectación y presión.'),
      quote: tx(
        `「このクラブを必ず変えてみせる。優勝争いに加わります。」`,
        `"I will transform this club and join the title race."`,
        `"Cambiaré este club y lucharemos por el título."`
      ),
      shortHeadline: tx('「必ず変えてみせる」', '"We will transform this club"', '"Vamos a cambiar este club"'),
      effectLabel: tx(`初期信頼度 ${personalityBonus >= 0 ? `+${1 + personalityBonus}` : personalityBonus}`, `Trust +${1 + personalityBonus}`, `Confianza +${1 + personalityBonus}`),
      delta: 1 + personalityBonus,
      headline: `【就任会見】${manager.name}新監督、「優勝争いに加わる」と力強く宣言`,
      body: `${tr(club.name)}の指揮官に就任した${manager.name}監督は記者会見で強気の目標を表明。サポーターの期待値が大きく高まっている。`
    },
    {
      id: 'development',
      reaction: tx('サポーターの反応が良い。将来を見据えた発言が好評価', 'Fans respond warmly to the long-term vision.', 'La afición valora la visión a largo plazo.'),
      quote: tx(
        `「若手を育てながら、長く勝てるチームを作ります。」`,
        `"We will develop youth and build a winning foundation."`,
        `"Formaremos jóvenes para ganar a largo plazo."`
      ),
      shortHeadline: tx('「若手を育て、長く勝てるチームを」', '"Building a lasting winning team"', '"Construir un equipo duradero"'),
      effectLabel: tx(`初期信頼度 ${-1 + personalityBonus >= 0 ? `+${-1 + personalityBonus}` : -1 + personalityBonus}`, `Trust ${-1 + personalityBonus}`, `Confianza ${-1 + personalityBonus}`),
      delta: -1 + personalityBonus,
      headline: `【就任会見】${manager.name}監督、中長期プロジェクトを掲げ${tr(club.name)}の舵取りへ`,
      body: `${tr(club.name)}で新たなスタートを切った${manager.name}監督は「若手の成長と持続可能な戦術浸透」を重視する姿勢を明らかにした。`
    }
  ];

  const activeQuote = quotes.find(q => q.id === selectedQuoteId) || quotes[0];
  const projectedTrust = Math.max(25, Math.min(90, baseConfidence + activeQuote.delta));

  const handleConfirm = () => {
    onStartSeason({
      clubId: club.id,
      confidenceDelta: activeQuote.delta,
      inaugurationNews: {
        headline: activeQuote.headline,
        body: `${activeQuote.body}\n\n就任会見コメント：${activeQuote.quote}`,
        category: 'board',
        relatedClubId: club.id,
        importance: 'high'
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0b0f17] text-slate-100">
      {/* Press Room Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${pressBackdrop})` }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 fm-hero-scrim-press"
        aria-hidden="true"
      />

      <div className="relative z-10 min-h-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-32 flex flex-col">
        {/* Top Step Bar */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 rounded-lg bg-[#121926]/90 border border-white/[0.12] hover:bg-[#182234] text-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{tx('クラブ選択', 'Clubs', 'Clubes')}</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="w-7 h-7 rounded-full bg-green-600 text-white font-bold flex items-center justify-center"><Check className="w-3.5 h-3.5 stroke-[3]" /></span>
            <span className="w-4 h-px bg-green-500/60" />
            <span className="w-7 h-7 rounded-full bg-green-600 text-white font-bold flex items-center justify-center"><Check className="w-3.5 h-3.5 stroke-[3]" /></span>
            <span className="w-4 h-px bg-blue-500" />
            <span className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">3</span>
          </div>
        </div>

        {/* Hero Press Banner with watermark + 就任決定 stamp */}
        <div className="relative rounded-2xl bg-[#121926]/90 border border-white/[0.12] backdrop-blur-md overflow-hidden mb-5">
          {/* Subtle club name watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex flex-wrap items-center justify-around gap-6 opacity-[0.06] text-2xl font-black tracking-[0.2em] overflow-hidden"
          >
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i}>{tr(club.shortName)}</span>
            ))}
          </div>

          <div className="relative px-5 py-6 sm:px-8 flex flex-col sm:flex-row items-center sm:items-end gap-5">
            <ManagerPortrait
              manager={manager}
              clubColor={club.primaryColor}
              size={136}
              height={152}
              showModeToggle
              className="rounded-xl border border-white/[0.15] shrink-0 shadow-xl"
            />

            <div className="flex-1 min-w-0 text-center sm:text-left">
              <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-blue-400 font-mono mb-1">
                {tx('新監督就任会見', 'INAUGURATION PRESS', 'PRESENTACIÓN')}
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2.5">
                <ClubEmblem
                  shortName={tr(club.shortName)}
                  primaryColor={club.primaryColor}
                  secondaryColor={club.secondaryColor}
                  size={36}
                />
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight truncate">
                  {manager.name}
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                {tr(club.name)} · {season} · {tr(manager.style)} · {personalityLabel} · {contractYears}{tx('年契約', 'yr contract', 'a contrato')}{formationTag}
              </p>
            </div>

            <div className="shrink-0 -rotate-6 border-2 border-green-500 text-green-400 px-4 py-1.5 rounded-lg text-lg font-black tracking-widest bg-[#0b0f17]/70">
              {tx('就任決定', 'APPOINTED', 'OFICIAL')}
            </div>
          </div>

          {/* 3 Prioritized Objectives */}
          <div className="relative grid grid-cols-1 sm:grid-cols-3 border-t border-white/[0.08] bg-[#0e1420]/85 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
            <div className="px-5 py-3.5">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400 mb-1">
                <span className="px-1.5 py-0.5 rounded bg-red-600/25 text-red-400">{tx('必須', 'REQ', 'OBL')}</span>
                <span>{tx('リーグ目標', 'League Target', 'Liga')}</span>
              </div>
              <div className="text-sm font-bold text-white">{clubTargetText}</div>
            </div>
            <div className="px-5 py-3.5">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400 mb-1">
                <span className="px-1.5 py-0.5 rounded bg-blue-600/25 text-blue-400">{tx('希望', 'GOAL', 'OBJ')}</span>
                <span>{tx('カップ戦', 'Cup Objective', 'Copa')}</span>
              </div>
              <div className="text-sm font-bold text-white">{secondaryTarget}</div>
            </div>
            <div className="px-5 py-3.5">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400 mb-1">
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">{tx('個人', 'YOU', 'TU')}</span>
                <span>{tx('個人目標・方針', 'Personal Goal', 'Meta')}</span>
              </div>
              <div className="text-sm font-bold text-white">{personalTarget}</div>
            </div>
          </div>
        </div>

        {/* Opening Statement Choice */}
        <div className="space-y-3 mb-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white">
              {tx('会見での一言', 'Opening Statement', 'Declaración Inicial')}
            </h2>
            <span className="text-xs text-slate-400">{tx('明日の見出しになります', 'Sets tomorrow’s headline', 'Titular de mañana')}</span>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {quotes.map(q => {
              const selected = q.id === selectedQuoteId;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedQuoteId(q.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer backdrop-blur-sm ${
                    selected
                      ? 'bg-blue-600/15 border-blue-500 text-white'
                      : 'bg-[#121926]/85 border-white/[0.08] hover:border-white/20 text-slate-200'
                  }`}
                >
                  <p className="text-sm sm:text-base font-bold text-white leading-snug mb-1.5">{q.quote}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>{q.reaction}</span>
                    <span className="font-mono text-blue-300 font-bold">{q.effectLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Newspaper Front Page Preview */}
        <div className="rounded-2xl bg-[#121926]/90 border border-white/[0.08] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
            <span>{tx('翌日の新聞一面プレビュー', 'Next Day Headline Preview', 'Portada de Mañana')}</span>
            <span>{season}</span>
          </div>
          <div className="text-base sm:text-lg font-black text-white leading-snug">
            {activeQuote.shortHeadline} {manager.name}{tx('監督、', ', ', ' firma por ')}{tr(club.name)}{tx('に就任', '', '')}
          </div>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            {tx(
              `目標は${clubTargetText}。契約は${contractYears}年。フロントの信頼度は${projectedTrust}%からのスタートとなる。`,
              `Target: ${clubTargetText}. ${contractYears}-year contract. Starting board trust: ${projectedTrust}%.`,
              `Objetivo: ${clubTargetText}. Contrato de ${contractYears} años. Confianza inicial: ${projectedTrust}%.`
            )}
          </p>
        </div>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-20 bg-[#0b0f17]/95 backdrop-blur-md border-t border-white/[0.08] px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-4 rounded-xl bg-[#182234] hover:bg-[#1f2c42] text-slate-200 border border-white/[0.1] text-sm font-semibold cursor-pointer shrink-0"
          >
            {tx('← 戻る', '← Back', '← Volver')}
          </button>

          <div className="hidden sm:block text-xs text-slate-300 truncate">
            {manager.name} · {tr(club.name)} · {tx('信頼度', 'Trust', 'Confianza')} <span className="font-mono font-bold text-white">{projectedTrust}%</span>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="min-h-[46px] px-6 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <span>{tx('シーズンを始める', 'Start Season', 'Iniciar Temporada')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
