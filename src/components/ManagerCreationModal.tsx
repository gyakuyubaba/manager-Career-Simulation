import React, { useState } from 'react';
import { ManagerProfile, ManagerStyle, TacticalType, ManagerSpecialty } from '../types/game';
import { Sparkles, Check } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface Props {
  onComplete: (manager: ManagerProfile, startMode?: 'preseason' | 'midseason') => void;
}

const AVATARS = [
  '👔', '💼', '🧢', '🕶️', '🧥', '📋'
];

export const ManagerCreationModal: React.FC<Props> = ({ onComplete }) => {
  const { tx, localizeNat } = useI18n();
  const [name, setName] = useState('森本 圭介');
  const [nationality, setNationality] = useState('日本');
  const [age, setAge] = useState(42);
  const [avatar, setAvatar] = useState('👔');
  const [style, setStyle] = useState<ManagerStyle>('戦術至上主義');
  const [tacticalType, setTacticalType] = useState<TacticalType>('ゲーゲンプレス');
  const [specialty, setSpecialty] = useState<ManagerSpecialty>('攻撃戦術');
  const [startMode, setStartMode] = useState<'preseason' | 'midseason'>('preseason');

  const MANAGER_STYLES: { id: ManagerStyle; name: string; desc: string }[] = [
    {
      id: '戦術至上主義',
      name: tx('戦術至上主義 (Tactician)', 'Tactician', 'Táctico'),
      desc: tx('細部まで計算されたポジショニングと戦術浸透度を高める', 'Maximize positional precision and tactical familiarity', 'Maximiza la precisión posicional y la asimilación táctica')
    },
    {
      id: '情熱型モチベーター',
      name: tx('情熱型モチベーター (Motivator)', 'Motivator', 'Motivador'),
      desc: tx('選手たちのメンタルと逆境での闘争心を極限まで引き出す', 'Inspire team morale and resilience under pressure', 'Eleva la moral del vestuario y la garra en momentos límite')
    },
    {
      id: '名伯楽（若手育成）',
      name: tx('名伯楽（若手育成） (Developer)', 'Youth Developer', 'Formador de Cantera'),
      desc: tx('アカデミー生や21歳以下の若手成長スピードを大幅に加速', 'Significantly boost development speed for U21 prospects', 'Acelera notablemente la progresión de jugadores sub-21')
    },
    {
      id: '厳格なディシプリン',
      name: tx('厳格なディシプリン (Disciplinarian)', 'Disciplinarian', 'Disciplinario'),
      desc: tx('規律を重んじ、守備の崩壊や気の緩みを徹底的に防ぐ', 'Enforce strict discipline and prevent defensive lapses', 'Impone disciplina táctica y evita desconexiones defensivas')
    },
    {
      id: '現実主義（結果重視）',
      name: tx('現実主義（結果重視） (Pragmatist)', 'Pragmatist', 'Pragmático'),
      desc: tx('格上相手でも確実に勝ち点を拾うリアリズムサッカー', 'Result-oriented approach to grind out points against anyone', 'Fútbol práctico centrado en sumar puntos ante cualquier rival')
    }
  ];

  const TACTICAL_TYPES: { id: TacticalType; name: string; desc: string }[] = [
    {
      id: 'ゲーゲンプレス',
      name: tx('ゲーゲンプレス', 'Gegenpressing', 'Gegenpressing'),
      desc: tx('即時奪還とハイインテンシティで相手のミスを誘う', 'Immediate counter-pressing and high intensity to force errors', 'Presión inmediata tras pérdida e intensidad alta para provocar errores')
    },
    {
      id: 'ティキタカ（ポゼッション）',
      name: tx('ポゼッション・パスサッカー', 'Possession / Tiki-Taka', 'Posesión / Tiki-Taka'),
      desc: tx('ボール保持率を高め、パスワークで敵陣を崩す', 'Dominate ball retention and break lines with passing triangles', 'Domina la posesión y supera líneas con asociaciones rápidas')
    },
    {
      id: '堅守速攻（カウンター）',
      name: tx('ダイレクト・カウンター', 'Direct Counter-Attack', 'Contraataque Directo'),
      desc: tx('自陣で強固なブロックを敷き、奪った瞬間に急襲', 'Compact defensive block launching rapid vertical transitions', 'Bloque sólido y transiciones verticales letales al recuperar')
    },
    {
      id: 'ハイブリッドプレッシング',
      name: tx('ハイブリッド戦術', 'Hybrid Pressing', 'Presión Híbrida'),
      desc: tx('相手のシステムに合わせて柔軟にプレス位置を変える', 'Adapt pressing triggers dynamically to opponent shape', 'Adapta los detonantes de presión según el dibujo rival')
    },
    {
      id: 'トータルフットボール',
      name: tx('トータルフットボール', 'Total Football', 'Fútbol Total'),
      desc: tx('全員攻撃・全員守備の流動的なポジショナルプレー', 'Fluid positional rotation in both attack and defense', 'Rotación posicional fluida tanto en fase ofensiva como defensiva')
    }
  ];

  const SPECIALTIES: { id: ManagerSpecialty; name: string; desc: string }[] = [
    {
      id: '攻撃戦術',
      name: tx('攻撃戦術', 'Attacking Tactics', 'Táctica Ofensiva'),
      desc: tx('決定力・チャンスメイクの創出率向上', 'Boost finishing and chance creation', 'Mejora definición y creación de ocasiones')
    },
    {
      id: '守備構築',
      name: tx('守備構築', 'Defensive Organization', 'Solidez Defensiva'),
      desc: tx('被シュート・失点数の抑制', 'Reduce shots and goals conceded', 'Reduce remates y goles encajados')
    },
    {
      id: '若手育成',
      name: tx('若手育成', 'Youth Growth', 'Cantera'),
      desc: tx('若手ポテンシャルの最大化', 'Maximize young prospect potential', 'Maximiza el potencial juvenil')
    },
    {
      id: '選手マネジメント',
      name: tx('選手管理', 'Man-Management', 'Gestión de Grupo'),
      desc: tx('不満の解消と信頼度の上昇', 'Resolve unrest and boost player trust', 'Resuelve malestar y eleva la confianza')
    },
    {
      id: '移籍交渉',
      name: tx('移籍交渉', 'Negotiation', 'Negociación'),
      desc: tx('移籍金や年俸の有利な値引き交渉', 'Better fee and wage terms in talks', 'Mejores términos en fichajes y salarios')
    }
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const profile: ManagerProfile = {
      name: name.trim(),
      nationality,
      age: Number(age) || 40,
      avatar,
      style,
      tacticalType,
      specialty,
      reputation: 75,
      careerTrophies: 0,
      matchesManaged: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      careerStartDate: startMode === 'midseason' ? '2026-10-15' : '2026-07-01',
      managerAppointmentDate: startMode === 'midseason' ? '2026-10-15' : '2026-07-01'
    };

    onComplete(profile, startMode);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md">
      <div className="flex min-h-full items-start justify-center p-3 sm:p-6">
        <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-8 shadow-2xl my-4 sm:my-8 transition-all text-left pb-10">
          
          <div className="text-center mb-6 pt-2">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mb-2 text-2xl">
              {avatar}
            </div>
            <div>
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-xs font-bold mb-2 inline-block">
                {tx('2026/27 監督キャリアシミュレーション', '2026/27 Manager Career Simulation', 'Simulación de Carrera 2026/27')}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white font-display">
              {tx('オリジナル監督プロファイル作成', 'Create Your Manager Profile', 'Crear Perfil de Entrenador')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {tx('2026/27シーズン、世界最高峰の舞台に挑む指揮官の能力を設定してください', 'Set up your manager attributes to take on the 2026/27 football season', 'Configura los atributos de tu técnico para la temporada 2026/27')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">{tx('監督名', 'Manager Name', 'Nombre del DT')}</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder={tx('例: 佐藤 健一', 'e.g. Alex Mercer', 'Ej. Carlos Méndez')}
                  required
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">{tx('国籍', 'Nationality', 'Nacionalidad')}</label>
                <select
                  value={nationality}
                  onChange={e => setNationality(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors"
                >
                  {['日本', 'イングランド', 'スペイン', 'ドイツ', 'イタリア', 'フランス', 'オランダ', 'ブラジル', 'アルゼンチン'].map(nat => (
                    <option key={nat} value={nat}>{localizeNat(nat)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">{tx('年齢', 'Age', 'Edad')}</label>
                <input
                  type="number"
                  min={30}
                  max={75}
                  value={age}
                  onChange={e => setAge(Number(e.target.value))}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors font-mono"
                />
              </div>
            </div>

            {/* Avatar Icon */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">{tx('監督アイコン', 'Manager Avatar', 'Avatar')}</label>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {AVATARS.map(av => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setAvatar(av)}
                    className={`w-12 h-12 text-xl rounded-xl border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      avatar === av 
                        ? 'bg-emerald-500/20 border-emerald-500 shadow-sm shadow-emerald-500/20' 
                        : 'bg-slate-800/60 border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>

            {/* Manager Style */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                {tx('監督哲学・スタイル', 'Managerial Philosophy', 'Filosofía de Entrenador')}{' '}
                <span className="text-slate-500">{tx('（クラブの評価基準に影響）', '(Affects board expectations)', '(Influye en la directiva)')}</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {MANAGER_STYLES.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                      style === s.id
                        ? 'bg-emerald-950/50 border-emerald-500 ring-1 ring-emerald-500/30'
                        : 'bg-slate-800/50 border-slate-700/80 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs sm:text-sm font-bold text-white">{s.name}</span>
                      {style === s.id && <Check className="w-4 h-4 text-emerald-400 shrink-0 ml-1" />}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{s.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Tactical Philosophy */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                {tx('得意な基本戦術', 'Preferred Tactical Identity', 'Identidad Táctica')}{' '}
                <span className="text-slate-500">{tx('（オファー時の戦術親和性に影響）', '(Affects club tactical fit)', '(Influye en afinidad con clubes)')}</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TACTICAL_TYPES.map(tItem => (
                  <button
                    key={tItem.id}
                    type="button"
                    onClick={() => setTacticalType(tItem.id)}
                    className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                      tacticalType === tItem.id
                        ? 'bg-blue-950/50 border-blue-500 ring-1 ring-blue-500/30'
                        : 'bg-slate-800/50 border-slate-700/80 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs sm:text-sm font-bold text-white">{tItem.name}</span>
                      {tacticalType === tItem.id && <Check className="w-4 h-4 text-blue-400 shrink-0 ml-1" />}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{tItem.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Specialty */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">{tx('特化スキル（得意分野）', 'Core Specialty', 'Especialidad Principal')}</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SPECIALTIES.map(sp => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSpecialty(sp.id)}
                    className={`p-2.5 text-left sm:text-center rounded-xl border transition-all cursor-pointer ${
                      specialty === sp.id
                        ? 'bg-amber-950/50 border-amber-500 text-amber-200 ring-1 ring-amber-500/30'
                        : 'bg-slate-800/50 border-slate-700 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold">{sp.name}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">{sp.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Career Start Timing (Pre-season vs Mid-season appointment) */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">{tx('就任タイミング・開始モード', 'Career Start Mode', 'Momento de Inicio')}</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setStartMode('preseason')}
                  className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    startMode === 'preseason'
                      ? 'bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500/30'
                      : 'bg-slate-800/50 border-slate-700/80 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-white">{tx('プレシーズン開幕から指揮', 'Start in Pre-Season', 'Comenzar en Pretemporada')}</span>
                    {startMode === 'preseason' && <Check className="w-4 h-4 text-emerald-400 shrink-0 ml-1" />}
                  </div>
                  <div className="text-[11px] text-emerald-300 font-mono mt-0.5 font-bold">{tx('2026年7月1日スタート', 'Starts July 1, 2026', 'Inicio: 1 de julio de 2026')}</div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    {tx(
                      '夏の親善ツアー、移籍市場開幕、戦術浸透など新チームを一からビルドアップする王道キャリア。',
                      'Build your squad from scratch through summer tours, the open transfer window, and full pre-season prep.',
                      'Construye el proyecto desde cero con giras de verano, mercado abierto y pretemporada completa.'
                    )}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setStartMode('midseason')}
                  className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    startMode === 'midseason'
                      ? 'bg-amber-950/40 border-amber-500 ring-1 ring-amber-500/30'
                      : 'bg-slate-800/50 border-slate-700/80 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-white">{tx('シーズン途中緊急就任', 'Mid-Season Rescue', 'Relevo a Mitad de Curso')}</span>
                    {startMode === 'midseason' && <Check className="w-4 h-4 text-amber-400 shrink-0 ml-1" />}
                  </div>
                  <div className="text-[11px] text-amber-300 font-mono mt-0.5 font-bold">{tx('2026年10月15日スタート（第9節時点）', 'Starts Oct 15, 2026 (Matchday 9)', 'Inicio: 15 de oct de 2026 (Jornada 9)')}</div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    {tx(
                      '開幕8〜10節消化時点で危機に瀕したクラブからオファー。実際の順位表と試合履歴を引き継ぎ再建へ。',
                      'Take over a club mid-season with live league standings and match records already in motion.',
                      'Asume el mando con la temporada ya empezada, heredando clasificación y resultados reales.'
                    )}
                  </p>
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-3">
              <button
                type="submit"
                className="w-full py-4 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-slate-950 font-bold text-sm sm:text-base transition-all shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{tx('監督登録を完了し、5クラブの就任オファーを見る', 'Complete Profile & View Club Offers', 'Completar Perfil y Ver Ofertas')}</span>
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
