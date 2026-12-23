import React, { useState } from 'react';
import { DifficultySettings, DEFAULT_DIFFICULTY_SETTINGS, ManagerProfile } from '../types/game';
import { Sliders, ArrowRight, ShieldCheck, HeartPulse, TrendingUp, RefreshCw, Target, UserCheck } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface CareerDifficultySetupModalProps {
  manager: ManagerProfile;
  initialSettings?: DifficultySettings;
  onConfirm: (settings: DifficultySettings) => void;
  onBack: () => void;
}

export const CareerDifficultySetupModal: React.FC<CareerDifficultySetupModalProps> = ({
  manager,
  initialSettings = DEFAULT_DIFFICULTY_SETTINGS,
  onConfirm,
  onBack
}) => {
  const { tx } = useI18n();
  const [settings, setSettings] = useState<DifficultySettings>({ ...initialSettings });

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0f17]/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-8 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center gap-3.5 border-b border-white/[0.08] pb-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-blue-500/30">
            <Sliders className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider">
              {tx('CAREER SETUP · 難易度・プレイ環境設定', 'CAREER SETUP · DIFFICULTY & ENVIRONMENT', 'CONFIGURACIÓN · DIFICULTAD Y ENTORNO')}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white font-display">
              {tx('あなたのキャリアを設定', 'Configure Your Career', 'Configura tu Carrera')}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {tx(
                `${manager.name} 監督のキャリア難易度を決定します（※開始後も設定タブからいつでも変更可能です）。`,
                `Choose difficulty settings for ${manager.name} (you can change these anytime in Settings).`,
                `Elige la dificultad para ${manager.name} (puedes cambiarlo luego en Ajustes).`
              )}
            </p>
          </div>
        </div>

        {/* Options List */}
        <div className="space-y-4">
          
          {/* 1. Transfer Difficulty */}
          <div className="bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-bold text-white">{tx('移籍交渉難易度', 'Transfer Negotiation Difficulty', 'Dificultad de Fichajes')}</span>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 font-bold">
                {settings.transferDifficulty === 'easy'
                  ? tx('簡単', 'Easy', 'Fácil')
                  : settings.transferDifficulty === 'normal'
                    ? tx('普通 (推奨)', 'Normal (Recommended)', 'Normal (Rec.)')
                    : tx('現実的', 'Realistic', 'Realista')}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {settings.transferDifficulty === 'easy'
                ? tx('クラブ側の要求額が緩く、選手も移籍に前向き。スムーズに補強を行えます。', 'Clubs ask reasonable fees and players are eager to join.', 'Clubes más flexibles y jugadores más dispuestos a fichar.')
                : settings.transferDifficulty === 'normal'
                ? tx('標準的な難易度。市場価値・予算・年俸のバランスが取れた交渉です。', 'Standard balance across market values, budgets, and wage demands.', 'Equilibrio estándar entre valor de mercado, presupuesto y salarios.')
                : tx('移籍金、年俸、財政、クラブ格、ライバル関係、出場機会などを強く考慮したシビアな交渉。', 'Strict negotiations factoring club prestige, rivalries, finances, and playing time.', 'Negociación exigente considerando prestigio, rivalidad, finanzas y minutos.')}
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { id: 'easy', label: tx('簡単', 'Easy', 'Fácil') },
                { id: 'normal', label: tx('普通', 'Normal', 'Normal') },
                { id: 'realistic', label: tx('現実的', 'Realistic', 'Realista') }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, transferDifficulty: opt.id as any })}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    settings.transferDifficulty === opt.id
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Injury Frequency */}
          <div className="bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-rose-400" />
                <span className="text-sm font-bold text-white">{tx('負傷・怪我の発生頻度', 'Injury Frequency', 'Frecuencia de Lesiones')}</span>
              </div>
              <span className="text-[11px] font-mono text-rose-400 font-bold">
                {settings.injuryFrequency === 'low'
                  ? tx('少ない', 'Low', 'Baja')
                  : settings.injuryFrequency === 'normal'
                    ? tx('普通 (推奨)', 'Normal (Recommended)', 'Normal (Rec.)')
                    : tx('多い (リアル)', 'High (Realistic)', 'Alta (Realista)')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'low', label: tx('少ない', 'Low', 'Baja') },
                { id: 'normal', label: tx('普通', 'Normal', 'Normal') },
                { id: 'high', label: tx('多い', 'High', 'Alta') }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, injuryFrequency: opt.id as any })}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    settings.injuryFrequency === opt.id
                      ? 'bg-rose-500 text-slate-950 shadow-md shadow-rose-500/20'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Player Growth Rate */}
          <div className="bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-400" />
                <span className="text-sm font-bold text-white">{tx('選手OVR成長速度', 'Player OVR Growth Rate', 'Velocidad de Progresión')}</span>
              </div>
              <span className="text-[11px] font-mono text-sky-400 font-bold">
                {settings.playerGrowthRate === 'slow'
                  ? tx('遅い (じっくり)', 'Slow', 'Lenta')
                  : settings.playerGrowthRate === 'normal'
                    ? tx('普通 (推奨)', 'Normal (Recommended)', 'Normal (Rec.)')
                    : tx('速い (急成長)', 'Fast', 'Rápida')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'slow', label: tx('遅い', 'Slow', 'Lenta') },
                { id: 'normal', label: tx('普通', 'Normal', 'Normal') },
                { id: 'fast', label: tx('速い', 'Fast', 'Rápida') }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, playerGrowthRate: opt.id as any })}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    settings.playerGrowthRate === opt.id
                      ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. AI Transfer Activity */}
          <div className="bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-purple-400" />
                <span className="text-sm font-bold text-white">{tx('AIクラブの移籍市場活動', 'AI Club Transfer Activity', 'Actividad de Fichajes IA')}</span>
              </div>
              <span className="text-[11px] font-mono text-purple-400 font-bold">
                {settings.aiTransferActivity === 'low'
                  ? tx('少ない (静か)', 'Low (Quiet)', 'Baja (Tranquilo)')
                  : settings.aiTransferActivity === 'normal'
                    ? tx('普通 (推奨)', 'Normal (Recommended)', 'Normal (Rec.)')
                    : tx('活発 (大型移籍頻発)', 'High (Active)', 'Alta (Muy Activo)')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'low', label: tx('少ない', 'Low', 'Baja') },
                { id: 'normal', label: tx('普通', 'Normal', 'Normal') },
                { id: 'high', label: tx('活発', 'High', 'Alta') }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, aiTransferActivity: opt.id as any })}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    settings.aiTransferActivity === opt.id
                      ? 'bg-purple-500 text-slate-950 shadow-md shadow-purple-500/20'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Match Goal Rate */}
          <div className="bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-bold text-white">{tx('試合得点傾向', 'Match Goal Frequency', 'Tendencia de Goles')}</span>
              </div>
              <span className="text-[11px] font-mono text-amber-400 font-bold">
                {settings.matchGoalRate === 'low'
                  ? tx('ロースコア (堅守)', 'Low-Scoring', 'Pocos Goles')
                  : settings.matchGoalRate === 'normal'
                    ? tx('標準 (推奨)', 'Standard (Recommended)', 'Estándar (Rec.)')
                    : tx('ハイスコア (乱打戦)', 'High-Scoring', 'Muchos Goles')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'low', label: tx('少ない', 'Low', 'Baja') },
                { id: 'normal', label: tx('普通', 'Normal', 'Normal') },
                { id: 'high', label: tx('多い', 'High', 'Alta') }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, matchGoalRate: opt.id as any })}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    settings.matchGoalRate === opt.id
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 6. Board Patience / Job Difficulty */}
          <div className="bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-cyan-400" />
                <span className="text-sm font-bold text-white">{tx('フロント解任プレッシャー', 'Board Sacking Pressure', 'Presión de la Directiva')}</span>
              </div>
              <span className="text-[11px] font-mono text-cyan-400 font-bold">
                {settings.managerJobDifficulty === 'lenient'
                  ? tx('寛容', 'Lenient', 'Indulgente')
                  : settings.managerJobDifficulty === 'normal'
                    ? tx('普通', 'Normal', 'Normal')
                    : tx('厳格 (即解任危機)', 'Strict', 'Estricta')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'lenient', label: tx('寛容', 'Lenient', 'Indulgente') },
                { id: 'normal', label: tx('普通', 'Normal', 'Normal') },
                { id: 'strict', label: tx('厳格', 'Strict', 'Estricta') }
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, managerJobDifficulty: opt.id as any })}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    settings.managerJobDifficulty === opt.id
                      ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            {tx('← 監督作成に戻る', '← Back to Manager Setup', '← Volver al Perfil')}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(settings)}
            className="min-h-[40px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer transition-all whitespace-nowrap"
          >
            <span>{tx('この設定でクラブ選定へ進む', 'Continue to Club Selection', 'Continuar a Selección de Club')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};
