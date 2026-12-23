import React, { useState } from 'react';
import { Club, ManagerProfile, NewsItem } from '../types/game';
import { useI18n } from '../i18n/LanguageContext';
import { ManagerAvatarSvg } from './common/ManagerAvatarSvg';
import { ClubEmblem } from './common/ClubEmblem';
import { ArrowLeft, ChevronRight, Check } from 'lucide-react';
import pressBackdrop from '../assets/images/club_press_backdrop_1798029748489.jpg';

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

  const quotes: Array<{
    id: 'ambitious' | 'balanced' | 'development';
    tone: string;
    quote: string;
    effectLabel: string;
    delta: number;
    headline: string;
    body: string;
  }> = [
    {
      id: 'ambitious',
      tone: tx('強気の宣言', 'Bold Ambition'),
      quote: tx(
        `「${tr(club.name)}はもっと上に行ける。初年度から結果にこだわり、勝利をサポーターに約束します。」`,
        `"${tr(club.name)} belongs higher. From day one, we are committed to winning and delivering results."`
      ),
      effectLabel: tx('初期信頼度 +3', 'Starting Trust +3'),
      delta: 3,
      headline: `【就任会見】${manager.name}新監督、「初年度から結果にこだわる」と力強く宣言`,
      body: `${tr(club.name)}の指揮官に正式就任した${manager.name}監督は記者会見で高い目標への挑戦を表明。フロントとサポーターの期待値が大きく高まっている。`
    },
    {
      id: 'balanced',
      tone: tx('堅実な約束', 'Measured Commitment'),
      quote: tx(
        `「まずはチームの強みを整理し、1試合ずつ確実に勝ち点を積み上げていきます。」`,
        `"First, we will build on our core strengths and grind out points match by match."`
      ),
      effectLabel: tx('初期信頼度 ±0', 'Starting Trust ±0'),
      delta: 0,
      headline: `【就任会見】${tr(club.name)}、${manager.name}監督が新体制始動「1試合ずつ確実に」`,
      body: `${tr(club.name)}の新監督に就任した${manager.name}氏（${manager.age}歳）は堅実なチーム作りを掲げ、開幕に向けた準備を開始した。`
    },
    {
      id: 'development',
      tone: tx('育成重視', 'Long-Term Project'),
      quote: tx(
        `「短期の結果だけでなく、若手を引き上げて3年後に強豪と呼べる土台を作ります。」`,
        `"Beyond short-term results, we will develop youth and build a foundation that lasts."`
      ),
      effectLabel: tx('初期信頼度 -2', 'Starting Trust -2'),
      delta: -2,
      headline: `【就任会見】${manager.name}監督、中長期プロジェクトを掲げ${tr(club.name)}の舵取りへ`,
      body: `${tr(club.name)}で新たなスタートを切った${manager.name}監督は「若手の成長と持続可能な戦術浸透」を重視する姿勢を明らかにした。`
    }
  ];

  const activeQuote = quotes.find(q => q.id === selectedQuoteId) || quotes[1];
  const secondaryTarget =
    club.tier === 'Elite'
      ? tx('主要カップ戦ベスト4以上', 'Domestic Cup Semifinals')
      : club.tier === 'Upper'
        ? tx('カップ戦ベスト8・上位フィニッシュ', 'Cup Quarterfinals & Upper Finish')
        : tx('若手U21選手の戦力化・カップ戦突破', 'Integrate U21 Prospects & Cup Run');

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
        className="fixed inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(11,15,23,0.78) 0%, rgba(11,15,23,0.88) 55%, rgba(11,15,23,0.97) 100%)'
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 min-h-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-28 flex flex-col">
        {/* Top Step Bar */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 rounded-lg bg-[#121926]/90 border border-white/[0.12] hover:bg-[#182234] text-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{tx('クラブ選択へ', 'Back to Clubs')}</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="w-7 h-7 rounded-full border border-white/20 text-slate-400 flex items-center justify-center">1</span>
            <span className="w-4 h-px bg-white/20" />
            <span className="w-7 h-7 rounded-full border border-white/20 text-slate-400 flex items-center justify-center">2</span>
            <span className="w-4 h-px bg-blue-500" />
            <span className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">3</span>
          </div>
        </div>

        {/* Hero Press Card */}
        <div className="rounded-2xl bg-[#121926]/90 border border-white/[0.1] backdrop-blur-md overflow-hidden mb-6">
          <div className="px-5 py-6 sm:px-8 sm:py-7 flex flex-col sm:flex-row items-center sm:items-end gap-6">
            <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-xl overflow-hidden manager-card-stripes border border-white/[0.12] shrink-0 flex items-end justify-center">
              <ManagerAvatarSvg avatar={manager.avatar} size={136} />
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2">
                <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-blue-400 font-mono">
                  {season} {tx('就任会見', 'INAUGURATION')}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-xs text-slate-300 font-semibold">{tx('3年契約', '3-Year Contract')}</span>
              </div>

              <div className="flex items-center justify-center sm:justify-start gap-3">
                <ClubEmblem
                  shortName={tr(club.shortName)}
                  primaryColor={club.primaryColor}
                  secondaryColor={club.secondaryColor}
                  size={44}
                />
                <div className="min-w-0">
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight truncate">
                    {tr(club.name)}
                  </h1>
                  <p className="text-sm text-slate-300">
                    {manager.name} · {tr(manager.style)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Key Objectives Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-white/[0.08] bg-[#0e1420]/80 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
            <div className="px-5 py-4">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400 mb-1">
                <span className="text-red-400">{tx('必須', 'REQUIRED')}</span>
                <span>{tx('リーグ目標', 'League Target')}</span>
              </div>
              <div className="text-sm sm:text-base font-bold text-white">
                {tr(club.target || tx('中位以上フィニッシュ', 'Mid-table finish'))}
              </div>
            </div>
            <div className="px-5 py-4">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400 mb-1">
                <span className="text-blue-400">{tx('希望', 'DESIRED')}</span>
                <span>{tx('クラブ方針', 'Secondary Objective')}</span>
              </div>
              <div className="text-sm sm:text-base font-bold text-white">{secondaryTarget}</div>
            </div>
            <div className="px-5 py-4">
              <div className="text-[11px] font-bold text-slate-400 mb-1">{tx('補強予算', 'Transfer Budget')}</div>
              <div className="text-xl font-black text-white font-num tracking-wide">
                €{((club.transferBudget ?? 0) / 1_000_000).toFixed(1)}M
              </div>
            </div>
          </div>
        </div>

        {/* First Statement Choice */}
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white">
              {tx('就任会見の第一声を選択', 'Choose Your Opening Statement')}
            </h2>
            <span className="text-xs text-slate-400">
              {tx('初期信頼度と受信箱の見出しに反映', 'Affects starting trust & inbox headline')}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {quotes.map(q => {
              const selected = q.id === selectedQuoteId;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedQuoteId(q.id)}
                  className={`w-full text-left p-4 sm:p-5 rounded-xl border transition-all cursor-pointer backdrop-blur-sm ${
                    selected
                      ? 'bg-blue-600/15 border-blue-500 text-white'
                      : 'bg-[#121926]/85 border-white/[0.08] hover:border-white/20 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-bold text-blue-400">{q.tone}</span>
                      <span className="text-xs text-slate-400 font-mono">{q.effectLabel}</span>
                    </div>
                    {selected && (
                      <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-slate-100">{q.quote}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticky Confirm Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-20 bg-[#0b0f17]/95 backdrop-blur-md border-t border-white/[0.08] px-4 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-4 rounded-xl bg-[#182234] hover:bg-[#1f2c42] text-slate-200 border border-white/[0.1] text-sm font-semibold cursor-pointer shrink-0"
          >
            {tx('戻る', 'Back')}
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 sm:flex-none min-h-[46px] px-7 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          >
            <span>{tx('シーズンを始める', 'Start Season')}</span>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
