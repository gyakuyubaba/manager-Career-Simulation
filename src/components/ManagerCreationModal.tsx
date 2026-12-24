import React, { useMemo, useRef, useState } from 'react';
import {
  ManagerProfile,
  ManagerStyle,
  TacticalType,
  ManagerSpecialty,
  ManagerPersonality,
  ManagerMediaApproach,
  ManagerTransferPolicy,
  ManagerPlayingCareer,
  ManagerLicenseLevel,
  ManagerAmbition,
  ManagerRivalryIntensity,
  FormationName
} from '../types/game';
import { FormationPicker } from './common/FormationPicker';
import { computeTacticalSliderEffects } from '../engine/tacticsSliders';
import { ArrowLeft, ChevronRight, Check, Star, Shuffle } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { Language } from '../i18n/translations';
import { ManagerAvatar3D, DEFAULT_MANAGER_3D_CONFIG, Manager3DConfig, ManagerAvatar3DHandle } from './common/ManagerAvatar3D';
import {
  ManagerAvatarSvg,
  ManagerAppearanceConfig,
  ManagerFaceShape,
  ManagerHairStyle,
  ManagerBodyBuild,
  ManagerBeardStyle,
  ManagerEyebrowStyle,
  ManagerEyeStyle,
  ManagerExpression,
  ManagerGlassesStyle,
  ManagerOutfitStyle,
  ManagerAccessory,
  ManagerAgeLines,
  DEFAULT_MANAGER_APPEARANCE,
  MANAGER_SUIT_COLORS,
  MANAGER_SHIRT_COLORS,
  MANAGER_TIE_COLORS,
  MANAGER_HAIR_COLORS,
  MANAGER_SKIN_TONES,
  MANAGER_EYE_COLORS,
  encodeManagerAppearance,
  randomizeManagerAppearance
} from './common/ManagerAvatarSvg';

interface Props {
  onComplete: (manager: ManagerProfile, startMode?: 'preseason' | 'midseason') => void;
  onBack?: () => void;
}

type ExperienceLevel = 'rookie' | 'domestic' | 'international';
type CreationStep = 1 | 2 | 3 | 4;

const NAT_CODES: Record<string, string> = {
  日本: 'JP',
  イングランド: 'GB',
  スペイン: 'ES',
  ドイツ: 'DE',
  イタリア: 'IT',
  フランス: 'FR',
  オランダ: 'NL',
  ブラジル: 'BR',
  アルゼンチン: 'AR',
  韓国: 'KR',
  ポルトガル: 'PT'
};

const FORMATIONS = ['3-1-4-2', '4-2-3-1', '4-4-2', '3-4-2-1', '5-3-2', '4-3-3'] as const;

const FORMATION_DOTS: Record<string, Array<[number, number]>> = {
  '3-1-4-2': [[9, 31], [24, 15], [22, 31], [24, 47], [40, 31], [55, 10], [56, 23], [56, 39], [55, 52], [80, 22], [80, 40]],
  '4-2-3-1': [[9, 31], [25, 11], [23, 24], [23, 38], [25, 51], [44, 21], [44, 41], [63, 13], [65, 31], [63, 49], [83, 31]],
  '4-4-2': [[9, 31], [24, 12], [22, 25], [22, 37], [24, 50], [49, 12], [47, 25], [47, 37], [49, 50], [79, 23], [79, 39]],
  '3-4-2-1': [[9, 31], [25, 14], [22, 31], [25, 48], [47, 10], [47, 24], [47, 38], [47, 52], [67, 21], [67, 41], [84, 31]],
  '5-3-2': [[9, 31], [24, 9], [21, 20], [19, 31], [21, 42], [24, 53], [48, 17], [46, 31], [48, 45], [78, 22], [78, 40]],
  '4-3-3': [[9, 31], [25, 12], [23, 25], [23, 37], [25, 50], [47, 18], [45, 31], [47, 44], [76, 13], [83, 31], [76, 49]]
};

const MiniFormationPitch: React.FC<{ dots: Array<[number, number]> }> = ({ dots }) => (
  <svg viewBox="0 0 100 62" className="w-full h-14 rounded-md bg-[#123c26] border border-white/10" aria-hidden="true">
    <rect x="3" y="3" width="94" height="56" rx="2" fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="1" />
    <line x1="50" y1="3" x2="50" y2="59" stroke="rgba(255,255,255,0.2)" strokeWidth="0.9" />
    <circle cx="50" cy="31" r="8" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.9" />
    <rect x="3" y="18" width="12" height="26" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.9" />
    <rect x="85" y="18" width="12" height="26" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.9" />
    {dots.map(([x, y], i) => (
      <circle
        key={i}
        cx={x}
        cy={y}
        r="2.9"
        fill={i === 0 ? '#f59e0b' : '#f8fafc'}
        stroke={i === 0 ? '#fef3c7' : '#1e293b'}
        strokeWidth="0.7"
      />
    ))}
  </svg>
);

const LANG_OPTIONS: Array<{ id: Language; label: string }> = [
  { id: 'ja', label: '日本語' },
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' }
];

const SPOKEN_LANGS = ['日本語', '英語', 'スペイン語', 'ドイツ語', 'イタリア語', 'フランス語', 'ポルトガル語'];

export const ManagerCreationModal: React.FC<Props> = ({ onComplete, onBack }) => {
  const { language, setLanguage, tx, localizeNat } = useI18n();
  const [step, setStep] = useState<CreationStep>(1);

  // Step 1: Basic Info
  const [name, setName] = useState('森本 圭介');
  const [nationality, setNationality] = useState('日本');
  const [hometown, setHometown] = useState('福岡県出身');
  const [age, setAge] = useState(44);
  const [experience, setExperience] = useState<ExperienceLevel>('domestic');
  const [playingPosition, setPlayingPosition] = useState<'GK' | 'DF' | 'MF' | 'FW'>('MF');
  const [playingCareer, setPlayingCareer] = useState<ManagerPlayingCareer>('domestic_league');
  const [license, setLicense] = useState<ManagerLicenseLevel>('S');
  const [spokenLanguages, setSpokenLanguages] = useState<string[]>(['日本語', '英語']);
  const [style, setStyle] = useState<ManagerStyle>('戦術至上主義');
  const [specialty, setSpecialty] = useState<ManagerSpecialty>('攻撃戦術');
  const [startMode, setStartMode] = useState<'preseason' | 'midseason'>('preseason');

  // Step 2: Appearance & 3D Model
  const [appearance, setAppearance] = useState<ManagerAppearanceConfig>(DEFAULT_MANAGER_APPEARANCE);
  const [avatar3d, setAvatar3d] = useState<Required<Manager3DConfig>>(DEFAULT_MANAGER_3D_CONFIG);
  const [previewMode, setPreviewMode] = useState<'3d' | '2d'>('3d');
  const avatar3dRef = useRef<ManagerAvatar3DHandle | null>(null);
  const updateAvatar3d = <K extends keyof Manager3DConfig>(key: K, val: NonNullable<Manager3DConfig[K]>) => {
    setAvatar3d(prev => ({ ...prev, [key]: val }));
  };

  // Step 3: Tactics
  const [tacticalType, setTacticalType] = useState<TacticalType>('ティキタカ（ポゼッション）');
  const [preferredFormation, setPreferredFormation] = useState<string>('3-1-4-2');
  const [defensiveLine, setDefensiveLine] = useState(55);
  const [pressIntensity, setPressIntensity] = useState(60);
  const [buildUp, setBuildUp] = useState(35);
  const [attackingWidth, setAttackingWidth] = useState(55);
  const [tempo, setTempo] = useState(50);

  // Step 4: Personality & Policy
  const [personality, setPersonality] = useState<ManagerPersonality>('calm');
  const [mediaApproach, setMediaApproach] = useState<ManagerMediaApproach>('polite');
  const [youthTrust, setYouthTrust] = useState(60);
  const [transferPolicy, setTransferPolicy] = useState<ManagerTransferPolicy>('balanced');
  const [preferredContractYears, setPreferredContractYears] = useState<1 | 2 | 3>(2);
  const [personalAmbition, setPersonalAmbition] = useState<ManagerAmbition>('stability');
  const [rivalryIntensity, setRivalryIntensity] = useState<ManagerRivalryIntensity>('normal');

  const updateAppearance = <K extends keyof ManagerAppearanceConfig>(key: K, val: ManagerAppearanceConfig[K]) => {
    setAppearance(prev => ({ ...prev, [key]: val }));
  };

  const toggleSpokenLang = (langLabel: string) => {
    setSpokenLanguages(prev => {
      if (prev.includes(langLabel)) {
        return prev.length > 1 ? prev.filter(l => l !== langLabel) : prev;
      }
      return [...prev, langLabel];
    });
  };

  const MANAGER_STYLES: Array<{ id: ManagerStyle; name: string; desc: string }> = [
    { id: '戦術至上主義', name: tx('戦術家', 'Tactician', 'Táctico'), desc: tx('ポジショニングと戦術浸透を高める', 'Raises tactical familiarity and structure', 'Eleva el orden táctico') },
    { id: '情熱型モチベーター', name: tx('情熱型', 'Motivator', 'Motivador'), desc: tx('士気と逆境での闘争心を引き出す', 'Lifts morale and resilience', 'Aumenta la moral') },
    { id: '名伯楽（若手育成）', name: tx('育成型', 'Developer', 'Formador'), desc: tx('21歳以下の若手成長速度を加速', 'Accelerates U21 player growth', 'Acelera juveniles') },
    { id: '厳格なディシプリン', name: tx('規律重視', 'Disciplinarian', 'Disciplinado'), desc: tx('守備組織と規律の崩壊を防ぐ', 'Maintains strict shape', 'Mantiene disciplina') },
    { id: '現実主義（結果重視）', name: tx('現実主義', 'Pragmatist', 'Pragmático'), desc: tx('格上相手でも堅実に勝ち点を拾う', 'Result-focused football', 'Enfocado en resultados') }
  ];

  const TACTICAL_TYPES: Array<{ id: TacticalType; name: string; defaultForm: string; desc: string }> = [
    { id: 'ゲーゲンプレス', name: tx('ゲーゲンプレス', 'Gegenpressing', 'Gegenpressing'), defaultForm: '4-2-3-1', desc: tx('失った瞬間に奪い返す。前線の運動量が命。', 'High press and immediate ball recovery.', 'Presión alta y recuperación inmediata.') },
    { id: 'ティキタカ（ポゼッション）', name: tx('ポゼッション', 'Possession', 'Posesión'), defaultForm: '3-1-4-2', desc: tx('中盤の数でボールを保持し、相手を動かして崩す。', 'Control possession and unlock blocks.', 'Control del balón y circulación.') },
    { id: '堅守速攻（カウンター）', name: tx('カウンター', 'Counter-Attack', 'Contraataque'), defaultForm: '4-4-2', desc: tx('ブロックを作って奪い、速い2トップで仕留める。', 'Compact block and fast vertical breaks.', 'Bloque compacto y transiciones rápidas.') },
    { id: 'ハイブリッドプレッシング', name: tx('ハイブリッド', 'Hybrid Press', 'Híbrido'), defaultForm: '3-4-2-1', desc: tx('相手に応じてプレス位置を自在に切り替える。', 'Adaptive pressing height by opponent.', 'Presión adaptable según el rival.') },
    { id: '5バック低重心守備', name: tx('堅守速攻', 'Low Block', 'Bloque Bajo'), defaultForm: '5-3-2', desc: tx('5バックで中央を固め、好機を確実に決め切る。', 'Five-back solidity and lethal counters.', 'Línea de cinco sólida y eficacia.') },
    { id: 'トータルフットボール', name: tx('トータル', 'Total Football', 'Fútbol Total'), defaultForm: '4-3-3', desc: tx('全員攻撃・全員守備の流動的ポジション交換。', 'Fluid positional rotation across lines.', 'Rotación posicional total.') }
  ];

  const EXPERIENCE_OPTIONS: Array<{ id: ExperienceLevel; label: string; desc: string; rep: number }> = [
    { id: 'rookie', label: tx('新人', 'Rookie', 'Novato'), desc: tx('初挑戦・期待値高め', 'Fresh start', 'Inicio nuevo'), rep: 56 },
    { id: 'domestic', label: tx('国内で実績', 'Domestic', 'Nacional'), desc: tx('J・国内リーグで活躍', 'Proven domestically', 'Probado en liga local'), rep: 72 },
    { id: 'international', label: tx('海外で実績', 'International', 'Internacional'), desc: tx('欧州・国際舞台で実績', 'Global pedigree', 'Experiencia internacional'), rep: 85 }
  ];

  const PLAYING_CAREERS: Array<{ id: ManagerPlayingCareer; label: string; bonus: number }> = [
    { id: 'unknown', label: tx('無名', 'Amateur', 'Desconocido'), bonus: -2 },
    { id: 'domestic_league', label: tx('国内リーグ', 'Domestic Pro', 'Liga Nacional'), bonus: 2 },
    { id: 'euro_big_club', label: tx('欧州ビッグクラブ', 'European Giant', 'Club Élite'), bonus: 6 },
    { id: 'national_star', label: tx('代表スター', 'National Star', 'Estrella Selección'), bonus: 8 }
  ];

  const LICENSE_OPTIONS: Array<{ id: ManagerLicenseLevel; label: string; bonus: number }> = [
    { id: 'B', label: tx('B級', 'License B', 'Licencia B'), bonus: -3 },
    { id: 'A', label: tx('A級', 'License A', 'Licencia A'), bonus: 0 },
    { id: 'S', label: tx('S級', 'License S', 'Licencia S'), bonus: 3 },
    { id: 'Pro', label: tx('UEFA Pro', 'UEFA Pro', 'UEFA Pro'), bonus: 6 }
  ];

  const PERSONALITIES: Array<{ id: ManagerPersonality; label: string; note: string }> = [
    { id: 'calm', label: tx('冷静', 'Calm', 'Sereno'), note: tx('試合中の判断が安定', 'Composed decisions', 'Decisiones estables') },
    { id: 'passionate', label: tx('熱血', 'Passionate', 'Apasionado'), note: tx('選手の闘志を強く刺激', 'Sparks squad fight', 'Enciende al equipo') },
    { id: 'sharp', label: tx('毒舌', 'Sharp', 'Directo'), note: tx('報道が過熱しやすい', 'Provokes bold headlines', 'Titulares intensos') },
    { id: 'humorous', label: tx('ユーモア', 'Humorous', 'Ingenioso'), note: tx('周囲の緊張を和らげる', 'Eases squad pressure', 'Reduce la presión') }
  ];

  const MEDIA_OPTIONS: Array<{ id: ManagerMediaApproach; label: string; note: string }> = [
    { id: 'polite', label: tx('丁寧に答える', 'Polite', 'Educado'), note: tx('信頼度 +2', 'Trust +2', 'Confianza +2') },
    { id: 'bold', label: tx('強気な発言', 'Bold', 'Atrevido'), note: tx('カリスマ +4 / 注目上昇', 'Charisma +4', 'Carisma +4') },
    { id: 'reserved', label: tx('多くを語らない', 'Reserved', 'Reservado'), note: tx('規律安定', 'Steady focus', 'Foco estable') }
  ];

  const TRANSFER_POLICIES: Array<{ id: ManagerTransferPolicy; label: string }> = [
    { id: 'youth', label: tx('若手中心', 'Youth Focus', 'Juveniles') },
    { id: 'ready', label: tx('即戦力中心', 'Win-Now', 'Inmediato') },
    { id: 'balanced', label: tx('バランス型', 'Balanced', 'Equilibrado') }
  ];

  const AMBITIONS: Array<{ id: ManagerAmbition; label: string; note: string }> = [
    { id: 'title', label: tx('優勝を目指す', 'Win Title', 'Ganar Título'), note: tx('要求水準は高いが評価も大', 'High stakes, high reward', 'Alta exigencia') },
    { id: 'stability', label: tx('残留・安定', 'Stay & Stabilize', 'Estabilidad'), note: tx('現実的で信頼されやすい', 'Realistic & board-friendly', 'Realista y estable') },
    { id: 'project', label: tx('育成・長期プロジェクト', 'Long-Term Project', 'Proyecto Largo'), note: tx('若手の成長環境を重視', 'Prioritizes youth minutes', 'Prioriza cantera') }
  ];

  const RIVALRIES: Array<{ id: ManagerRivalryIntensity; label: string }> = [
    { id: 'low', label: tx('ライバル意識は弱い', 'Low', 'Baja') },
    { id: 'normal', label: tx('普通', 'Normal', 'Normal') },
    { id: 'fierce', label: tx('ダービーは絶対に負けない', 'Fierce', 'Intensa') }
  ];

  // Live computed manager attributes & reputation reflecting ALL choices
  const stats = useMemo(() => {
    const expBase = experience === 'international' ? 76 : experience === 'domestic' ? 68 : 58;
    const licBonus = LICENSE_OPTIONS.find(l => l.id === license)?.bonus ?? 0;
    const careerBonus = PLAYING_CAREERS.find(c => c.id === playingCareer)?.bonus ?? 0;

    const leadership =
      expBase +
      licBonus +
      Math.round(careerBonus * 0.7) +
      (style === '情熱型モチベーター' ? 10 : style === '厳格なディシプリン' ? 6 : 2) +
      (personality === 'passionate' ? 4 : personality === 'calm' ? 3 : 0) +
      (playingPosition === 'DF' || playingPosition === 'GK' ? 2 : 0);

    const tactics =
      expBase +
      licBonus +
      (style === '戦術至上主義' ? 14 : style === '現実主義（結果重視）' ? 6 : 2) +
      (specialty === '攻撃戦術' || specialty === '守備構築' ? 6 : 0) +
      (pressIntensity >= 70 || buildUp <= 35 ? 3 : 0) +
      (playingPosition === 'MF' ? 3 : 0);

    const development =
      expBase - 2 +
      (style === '名伯楽（若手育成）' ? 14 : 0) +
      (specialty === '若手育成' ? 7 : 0) +
      Math.round((youthTrust - 50) * 0.16) +
      (transferPolicy === 'youth' ? 5 : 0) +
      (personalAmbition === 'project' ? 4 : 0);

    const negotiation =
      expBase - 4 +
      (specialty === '移籍交渉' ? 12 : 0) +
      Math.min(6, (spokenLanguages.length - 1) * 2) +
      (transferPolicy === 'ready' ? 3 : 0) +
      (mediaApproach === 'polite' ? 2 : 0);

    const charisma =
      expBase - 4 +
      Math.max(0, careerBonus) +
      (personality === 'passionate' ? 5 : personality === 'humorous' ? 4 : personality === 'sharp' ? 3 : 1) +
      (mediaApproach === 'bold' ? 5 : 0) +
      (rivalryIntensity === 'fierce' ? 3 : 0) +
      (playingPosition === 'FW' ? 2 : 0);

    const clamp = (v: number) => Math.max(42, Math.min(99, Math.round(v)));
    const s = {
      lead: clamp(leadership),
      tact: clamp(tactics),
      dev: clamp(development),
      neg: clamp(negotiation),
      char: clamp(charisma)
    };
    const ovr = Math.round((s.lead + s.tact + s.dev + s.neg + s.char) / 5);
    const rep = Math.max(40, Math.min(96, Math.round((experience === 'international' ? 80 : experience === 'domestic' ? 68 : 54) + licBonus + careerBonus * 0.8)));
    const stars = Math.max(1, Math.min(5, Math.round((rep - 30) / 13)));
    return { ...s, ovr, rep, stars };
  }, [
    experience, license, playingCareer, playingPosition, spokenLanguages,
    style, specialty, pressIntensity, buildUp, personality, mediaApproach,
    youthTrust, transferPolicy, personalAmbition, rivalryIntensity
  ]);

  const activeStyleObj = MANAGER_STYLES.find(s => s.id === style) || MANAGER_STYLES[0];
  const activeTacticObj = TACTICAL_TYPES.find(t => t.id === tacticalType) || TACTICAL_TYPES[0];
  const activeLicenseObj = LICENSE_OPTIONS.find(l => l.id === license) || LICENSE_OPTIONS[2];
  const activeCareerObj = PLAYING_CAREERS.find(c => c.id === playingCareer) || PLAYING_CAREERS[1];
  const activePersonalityObj = PERSONALITIES.find(p => p.id === personality) || PERSONALITIES[0];
  const activeTransferObj = TRANSFER_POLICIES.find(p => p.id === transferPolicy) || TRANSFER_POLICIES[2];

  const getBarColor = (v: number) => (v >= 78 ? 'bg-green-500' : v >= 64 ? 'bg-amber-400' : 'bg-blue-500');
  const getValColor = (v: number) => (v >= 78 ? 'text-green-400' : v >= 64 ? 'text-amber-300' : 'text-blue-400');

  const sliderLabel = (val: number, low: string, mid: string, high: string) =>
    val < 40 ? low : val > 65 ? high : mid;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!name.trim()) return;
    const encodedAvatar = encodeManagerAppearance(appearance);
    const avatarSnapshot =
      previewMode === '3d' ? (avatar3dRef.current?.captureSnapshot() || undefined) : undefined;
    const profile: ManagerProfile = {
      name: name.trim(),
      nationality,
      age: Math.max(30, Math.min(75, Number(age) || 44)),
      avatar: encodedAvatar,
      style,
      tacticalType,
      specialty,
      reputation: stats.rep,
      careerTrophies: 0,
      matchesManaged: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      careerStartDate: startMode === 'midseason' ? '2026-10-15' : '2026-07-01',
      managerAppointmentDate: startMode === 'midseason' ? '2026-10-15' : '2026-07-01',
      hometown: hometown.trim() || undefined,
      playingPosition,
      playingCareer,
      license,
      languages: spokenLanguages,
      personality,
      mediaApproach,
      youthTrust,
      transferPolicy,
      preferredContractYears,
      personalAmbition,
      rivalryIntensity,
      preferredFormation,
      tacticalSliders: {
        defensiveLine,
        pressIntensity,
        buildUp,
        attackingWidth,
        tempo
      },
      avatar3d,
      avatarSnapshot
    };
    onComplete(profile, startMode);
  };

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 pb-36 overflow-x-clip">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
        {/* Top Bar & Step Indicator */}
        <div className="flex items-center justify-between gap-3 mb-5">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#121926] border border-white/[0.1] hover:bg-[#182234] text-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{tx('タイトル', 'Title', 'Título')}</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">1</span>
            <span className="w-5 h-px bg-white/15" />
            <span className="w-7 h-7 rounded-full border border-white/20 text-slate-400 flex items-center justify-center">2</span>
            <span className="w-5 h-px bg-white/15" />
            <span className="w-7 h-7 rounded-full border border-white/20 text-slate-400 flex items-center justify-center">3</span>
          </div>
        </div>

        {/* Heading */}
        <div className="mb-4">
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {tx('監督プロフィールを作成', 'Create Manager Profile', 'Crear Perfil de Mánager')}
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
            {tx(
              'あなたの分身となる監督を決めます。タイプと得意戦術、方針は選手の成長や試合・会見に影響します。',
              'Configure your identity. Style, tactics, and policies shape squad growth, matches, and press conferences.',
              'Define tu perfil. Tu estilo, táctica y filosofía influyen en el equipo y las ruedas de prensa.'
            )}
          </p>
        </div>

        {/* Display Language Switcher (updates entire UI live!) */}
        <div className="rounded-xl bg-[#121926] border border-white/[0.08] p-3 sm:px-4 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="text-xs font-bold text-slate-300">
            {tx('表示言語', 'Display Language', 'Idioma')}
          </div>
          <div className="inline-flex rounded-lg bg-[#0b0f17] border border-white/[0.08] p-1 gap-1 w-full sm:w-auto">
            {LANG_OPTIONS.map(opt => {
              const active = language === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Live Manager Card */}
          <div className="lg:col-span-4 lg:order-2 lg:sticky lg:top-6">
            <div className="rounded-2xl overflow-hidden bg-[#121926] border border-white/[0.1] shadow-2xl">
              <div className="relative bg-[#0c1320]">
                {previewMode === '3d' ? (
                  <ManagerAvatar3D
                    ref={avatar3dRef}
                    appearance={appearance}
                    config3d={avatar3d}
                    height={310}
                    interactive
                    showControls
                  />
                ) : (
                  <div className="h-56 manager-card-stripes flex items-end justify-center px-5 pt-4">
                    <ManagerAvatarSvg appearance={appearance} size={172} />
                  </div>
                )}
                <div className="absolute top-3 left-3 pointer-events-none">
                  <div className="text-4xl font-black text-white font-num leading-none tracking-tight">
                    {stats.ovr}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-300 mt-0.5">
                    {tx('監督評価', 'Rating', 'Valoración')} · REP {stats.rep}
                  </div>
                </div>
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <div className="inline-flex rounded-md bg-[#0b0f17]/90 border border-white/15 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('3d')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        previewMode === '3d' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      3D
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('2d')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        previewMode === '2d' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      2D
                    </button>
                  </div>
                  <span className="px-2 py-0.5 rounded border border-white/25 bg-[#0b0f17]/80 text-[10px] font-bold font-mono text-white">
                    {NAT_CODES[nationality] || 'JP'}
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <div className="text-xl font-black text-white truncate">
                    {name.trim() || tx('名前未入力', 'Unnamed', 'Sin nombre')}
                  </div>
                  <div className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {localizeNat(nationality)} · {age}{tx('歳', 'y', 'a')}
                    {hometown.trim() ? ` · ${hometown.trim()}` : ''} · {tx('現役時代', 'Former', 'Ex')} {playingPosition}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                    <span className="px-2.5 py-0.5 rounded bg-blue-600 text-white text-[11px] font-bold">
                      {activeStyleObj.name}
                    </span>
                    <span className="px-2.5 py-0.5 rounded bg-[#0e1420] border border-white/[0.1] text-slate-200 text-[11px] font-mono">
                      {activeTacticObj.name} {preferredFormation}
                    </span>
                  </div>
                </div>

                {/* Ability Bars */}
                <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                  {[
                    { label: tx('指導力', 'Leadership', 'Liderazgo'), val: stats.lead },
                    { label: tx('戦術', 'Tactics', 'Táctica'), val: stats.tact },
                    { label: tx('育成', 'Youth Dev', 'Cantera'), val: stats.dev },
                    { label: tx('交渉', 'Negotiation', 'Negoc.'), val: stats.neg },
                    { label: tx('カリスマ', 'Charisma', 'Carisma'), val: stats.char }
                  ].map(bar => (
                    <div key={bar.label} className="grid grid-cols-[64px_30px_1fr] items-center gap-2 text-xs">
                      <span className="text-slate-400 font-medium">{bar.label}</span>
                      <span className={`font-mono font-black text-right tabular-nums ${getValColor(bar.val)}`}>{bar.val}</span>
                      <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${getBarColor(bar.val)}`}
                          style={{ width: `${bar.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Tactical & Policy Tendencies */}
                <div className="pt-3 border-t border-white/[0.08] flex flex-wrap gap-1.5 text-[10px] font-semibold">
                  <span className="px-2 py-0.5 rounded bg-[#0e1420] border border-white/[0.08] text-slate-300">
                    {sliderLabel(defensiveLine, tx('低いライン', 'Low Line'), tx('中間ライン', 'Mid Line'), tx('ハイライン', 'High Line'))}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#0e1420] border border-white/[0.08] text-slate-300">
                    {sliderLabel(pressIntensity, tx('ブロック守備', 'Low Press'), tx('標準プレス', 'Mid Press'), tx('ハイプレス', 'High Press'))}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#0e1420] border border-white/[0.08] text-slate-300">
                    {sliderLabel(buildUp, tx('ショート繋ぎ', 'Short Build'), tx('標準ビルド', 'Mixed Build'), tx('ロング直結', 'Direct Build'))}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#0e1420] border border-white/[0.08] text-blue-300">
                    {activePersonalityObj.label}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#0e1420] border border-white/[0.08] text-slate-300">
                    {activeTransferObj.label}
                  </span>
                </div>

                {/* Reputation Stars & License */}
                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400 mb-0.5">{tx('名声', 'Reputation', 'Reputación')}</div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map(idx => (
                        <Star
                          key={idx}
                          className={`w-3.5 h-3.5 ${idx <= stats.stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-slate-300">
                    {activeLicenseObj.label} · {activeCareerObj.label}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Left Column: 4-Step Wizard */}
          <div className="lg:col-span-8 lg:order-1 space-y-4">
            {/* 4-Step Tab Switcher */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {([
                { id: 1, title: tx('基本情報', 'Basic', 'Básico') },
                { id: 2, title: tx('外見', 'Appearance', 'Apariencia') },
                { id: 3, title: tx('戦術', 'Tactics', 'Táctica') },
                { id: 4, title: tx('性格・方針', 'Personality', 'Carácter') }
              ] as const).map(s => {
                const active = step === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`py-3 px-2 rounded-xl border text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#121926] border-white/[0.08] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className={`text-[10px] font-mono font-bold tracking-wider ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                      STEP {s.id}
                    </div>
                    <div className="text-xs sm:text-sm font-bold mt-0.5 whitespace-nowrap">{s.title}</div>
                  </button>
                );
              })}
            </div>

            {/* STEP 1: BASIC INFO */}
            {step === 1 && (
              <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-bold text-white flex items-center gap-2.5">
                    <span className="font-mono text-xs text-blue-400">01</span>
                    <span>{tx('基本情報', 'Basic Information', 'Información Básica')}</span>
                  </h2>
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    {tx('名前は会見やニュースに表示されます', 'Shown in news & press rooms', 'Aparece en noticias')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">{tx('監督名', 'Manager Name', 'Nombre')}</label>
                    <input
                      type="text"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      required
                      className="w-full min-h-[42px] bg-[#0e1420] border border-white/[0.1] rounded-lg px-3.5 text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">{tx('国籍', 'Nationality', 'Nacionalidad')}</label>
                    <select
                      value={nationality}
                      onChange={e => setNationality(e.target.value)}
                      className="w-full min-h-[42px] bg-[#0e1420] border border-white/[0.1] rounded-lg px-3.5 text-sm text-white focus:outline-none focus:border-blue-500"
                    >
                      {Object.keys(NAT_CODES).map(nat => (
                        <option key={nat} value={nat}>{localizeNat(nat)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">{tx('出身地', 'Hometown / Origin', 'Origen')}</label>
                    <input
                      type="text"
                      value={hometown}
                      onChange={e => setHometown(e.target.value)}
                      placeholder={tx('例: 福岡県出身 / マドリード', 'e.g. Osaka / London', 'ej. Madrid')}
                      className="w-full min-h-[42px] bg-[#0e1420] border border-white/[0.1] rounded-lg px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">{tx('年齢', 'Age', 'Edad')}</label>
                    <input
                      type="number"
                      min={30}
                      max={75}
                      value={age}
                      onChange={e => setAge(Number(e.target.value))}
                      className="w-full min-h-[42px] bg-[#0e1420] border border-white/[0.1] rounded-lg px-3.5 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Experience */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('指導経験', 'Experience', 'Experiencia')}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {EXPERIENCE_OPTIONS.map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExperience(opt.id)}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                          experience === opt.id ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                        }`}
                      >
                        <div className="text-sm font-bold">{opt.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Former Position & License */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-2">{tx('現役時代のポジション', 'Former Position', 'Posición Anterior')}</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['GK', 'DF', 'MF', 'FW'] as const).map(pos => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setPlayingPosition(pos)}
                          className={`min-h-[40px] rounded-lg border text-xs font-mono font-bold cursor-pointer ${
                            playingPosition === pos ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-2">{tx('指導者ライセンス', 'Coaching License', 'Licencia')}</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {LICENSE_OPTIONS.map(lic => (
                        <button
                          key={lic.id}
                          type="button"
                          onClick={() => setLicense(lic.id)}
                          className={`min-h-[40px] rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                            license === lic.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                          }`}
                        >
                          {lic.id === 'Pro' ? 'Pro' : lic.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Playing Career */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('選手としての経歴', 'Playing Career', 'Carrera como Jugador')}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PLAYING_CAREERS.map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setPlayingCareer(c.id)}
                        className={`p-2.5 rounded-xl border text-center text-xs font-bold cursor-pointer ${
                          playingCareer === c.id ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Spoken Languages */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">
                    {tx('得意言語（複数選択可・交渉力に影響）', 'Spoken Languages (affects negotiations)', 'Idiomas hablados')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SPOKEN_LANGS.map(langName => {
                      const active = spokenLanguages.includes(langName);
                      return (
                        <button
                          key={langName}
                          type="button"
                          onClick={() => toggleSpokenLang(langName)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            active ? 'bg-blue-600/25 border-blue-500 text-blue-200' : 'bg-[#0e1420] border-white/[0.08] text-slate-400'
                          }`}
                        >
                          {langName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Manager Style */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('監督タイプ', 'Manager Style', 'Estilo')}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {MANAGER_STYLES.map(s => {
                      const active = style === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setStyle(s.id)}
                          className={`p-3 rounded-xl border text-left cursor-pointer ${
                            active ? 'bg-blue-600/20 border-blue-500' : 'bg-[#0e1420] border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white">{s.name}</span>
                            {active && <Check className="w-4 h-4 text-blue-400 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">{s.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Start Timing */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('開始タイミング', 'Start Timing', 'Inicio de Temporada')}</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setStartMode('preseason')}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        startMode === 'preseason' ? 'bg-blue-600/20 border-blue-500' : 'bg-[#0e1420] border-white/[0.08]'
                      }`}
                    >
                      <div className="text-sm font-bold text-white">{tx('プレシーズン', 'Pre-Season', 'Pretemporada')}</div>
                      <div className="text-xs font-mono text-blue-300 mt-0.5">2026-07-01</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStartMode('midseason')}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        startMode === 'midseason' ? 'bg-blue-600/20 border-blue-500' : 'bg-[#0e1420] border-white/[0.08]'
                      }`}
                    >
                      <div className="text-sm font-bold text-white">{tx('途中就任', 'Mid-Season', 'Mitad Temp.')}</div>
                      <div className="text-xs font-mono text-blue-300 mt-0.5">2026-10-15</div>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* STEP 2: APPEARANCE */}
            {step === 2 && (
              <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2.5">
                      <span className="font-mono text-xs text-blue-400">02</span>
                      <span>{tx('外見', 'Appearance', 'Apariencia')}</span>
                    </h2>
                    <span className="text-[11px] text-slate-400">{tx('会見画面と監督カードにその場で反映', 'Updates avatar live', 'Vista previa en vivo')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAppearance(randomizeManagerAppearance())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0e1420] hover:bg-blue-600/20 border border-white/[0.12] hover:border-blue-500/50 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-blue-400" />
                    {tx('ランダム', 'Random', 'Aleatorio')}
                  </button>
                </div>

                {/* GROUP 1: 顔・年齢感・肌色 */}
                <div className="rounded-xl bg-[#0e1420]/70 border border-white/[0.06] p-3.5 space-y-4">
                  <div className="text-[11px] font-bold text-blue-300 tracking-wide">
                    {tx('顔・年齢感', 'Face & Age', 'Rostro y Edad')}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('顔タイプ', 'Face Shape', 'Forma de Cara')}</div>
                      <div className="grid grid-cols-4 rounded-lg bg-[#121926] border border-white/[0.08] p-1 gap-1">
                        {([
                          { id: 'round', label: tx('丸顔', 'Round', 'Red.') },
                          { id: 'oval', label: tx('面長', 'Oval', 'Oval.') },
                          { id: 'square', label: tx('角顔', 'Square', 'Cuad.') },
                          { id: 'diamond', label: tx('シャープ', 'Sharp', 'Diam.') }
                        ] as Array<{ id: ManagerFaceShape; label: string }>).map(f => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => updateAppearance('faceShape', f.id)}
                            className={`py-1.5 px-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                              appearance.faceShape === f.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('年齢感（シワ）', 'Age Lines', 'Rasgos de Edad')}</div>
                      <div className="grid grid-cols-3 rounded-lg bg-[#121926] border border-white/[0.08] p-1 gap-1">
                        {([
                          { id: 'none', label: tx('若め', 'Youth', 'Joven') },
                          { id: 'subtle', label: tx('標準', 'Mid', 'Medio') },
                          { id: 'veteran', label: tx('ベテラン', 'Veteran', 'Vet.') }
                        ] as Array<{ id: ManagerAgeLines; label: string }>).map(a => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => updateAppearance('ageLines', a.id)}
                            className={`py-1.5 px-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                              (appearance.ageLines || 'subtle') === a.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {a.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-2">{tx('肌色', 'Skin Tone', 'Tono de Piel')}</div>
                    <div className="flex flex-wrap gap-2.5">
                      {MANAGER_SKIN_TONES.map(sw => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => updateAppearance('skinTone', sw.hex)}
                          aria-label={sw.label}
                          title={sw.label}
                          className={`w-9 h-9 rounded-full border-2 cursor-pointer transition-transform ${
                            appearance.skinTone === sw.hex ? 'border-white scale-110 ring-2 ring-blue-500' : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* GROUP 2: 髪型・髪色 */}
                <div className="rounded-xl bg-[#0e1420]/70 border border-white/[0.06] p-3.5 space-y-4">
                  <div className="text-[11px] font-bold text-blue-300 tracking-wide">
                    {tx('髪型・髪色', 'Hair', 'Cabello')}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {([
                      { id: 'short', label: tx('短髪', 'Short', 'Corto') },
                      { id: 'sidefade', label: tx('ツーブロック', 'Side Fade', 'Degrad.') },
                      { id: 'parted', label: tx('七三分け', 'Parted', 'Raya') },
                      { id: 'slicked', label: tx('オールバック', 'Slicked', 'Atrás') },
                      { id: 'curly', label: tx('ウェーブ', 'Curly', 'Rizado') },
                      { id: 'spiky', label: tx('スパイキー', 'Spiky', 'Punta') },
                      { id: 'long', label: tx('長髪', 'Long', 'Largo') },
                      { id: 'mohawk', label: tx('モヒカン', 'Mohawk', 'Cresta') },
                      { id: 'buzz', label: tx('坊主', 'Buzz', 'Rapado') },
                      { id: 'bald', label: tx('スキンヘッド', 'Bald', 'Calvo') }
                    ] as Array<{ id: ManagerHairStyle; label: string }>).map(h => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => updateAppearance('hairStyle', h.id)}
                        className={`min-h-[38px] px-2 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                          appearance.hairStyle === h.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#121926] border-white/[0.08] text-slate-300 hover:text-white'
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-2">{tx('髪色', 'Hair Color', 'Color de Pelo')}</div>
                    <div className="flex flex-wrap gap-2.5">
                      {MANAGER_HAIR_COLORS.map(sw => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => updateAppearance('hairColor', sw.hex)}
                          aria-label={sw.label}
                          title={sw.label}
                          className={`w-9 h-9 rounded-full border-2 cursor-pointer transition-transform ${
                            appearance.hairColor === sw.hex ? 'border-white scale-110 ring-2 ring-blue-500' : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* GROUP 3: 目・眉・表情 */}
                <div className="rounded-xl bg-[#0e1420]/70 border border-white/[0.06] p-3.5 space-y-4">
                  <div className="text-[11px] font-bold text-blue-300 tracking-wide">
                    {tx('目・眉・表情', 'Eyes, Brows & Expression', 'Ojos, Cejas y Expresión')}
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('眉の形', 'Eyebrows', 'Cejas')}</div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {([
                        { id: 'natural', label: tx('標準', 'Natural', 'Normal') },
                        { id: 'thick', label: tx('太め', 'Thick', 'Gruesas') },
                        { id: 'sharp', label: tx('鋭い', 'Sharp', 'Rectas') },
                        { id: 'arched', label: tx('アーチ', 'Arched', 'Arco') },
                        { id: 'soft', label: tx('柔らかめ', 'Soft', 'Suaves') }
                      ] as Array<{ id: ManagerEyebrowStyle; label: string }>).map(eb => (
                        <button
                          key={eb.id}
                          type="button"
                          onClick={() => updateAppearance('eyebrowStyle', eb.id)}
                          className={`min-h-[36px] px-2 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                            (appearance.eyebrowStyle || 'natural') === eb.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#121926] border-white/[0.08] text-slate-300'
                          }`}
                        >
                          {eb.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('目の形', 'Eye Style', 'Ojos')}</div>
                      <div className="grid grid-cols-4 rounded-lg bg-[#121926] border border-white/[0.08] p-1 gap-1">
                        {([
                          { id: 'standard', label: tx('標準', 'Std', 'Std') },
                          { id: 'focused', label: tx('眼光鋭い', 'Sharp', 'Firme') },
                          { id: 'gentle', label: tx('穏やか', 'Gentle', 'Suave') },
                          { id: 'narrow', label: tx('細め', 'Narrow', 'Finos') }
                        ] as Array<{ id: ManagerEyeStyle; label: string }>).map(es => (
                          <button
                            key={es.id}
                            type="button"
                            onClick={() => updateAppearance('eyeStyle', es.id)}
                            className={`py-1.5 px-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                              (appearance.eyeStyle || 'standard') === es.id ? 'bg-blue-600 text-white' : 'text-slate-300'
                            }`}
                          >
                            {es.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('表情', 'Expression', 'Expresión')}</div>
                      <div className="grid grid-cols-4 rounded-lg bg-[#121926] border border-white/[0.08] p-1 gap-1">
                        {([
                          { id: 'smile', label: tx('笑顔', 'Smile', 'Sonr.') },
                          { id: 'calm', label: tx('冷静', 'Calm', 'Serio') },
                          { id: 'determined', label: tx('気迫', 'Fierce', 'Firme') },
                          { id: 'smirk', label: tx('不敵', 'Smirk', 'Seg.') }
                        ] as Array<{ id: ManagerExpression; label: string }>).map(ex => (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => updateAppearance('expression', ex.id)}
                            className={`py-1.5 px-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                              (appearance.expression || 'smile') === ex.id ? 'bg-blue-600 text-white' : 'text-slate-300'
                            }`}
                          >
                            {ex.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-2">{tx('目の色', 'Eye Color', 'Color de Ojos')}</div>
                    <div className="flex flex-wrap gap-2.5">
                      {MANAGER_EYE_COLORS.map(sw => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => updateAppearance('eyeColor', sw.hex)}
                          aria-label={sw.label}
                          title={sw.label}
                          className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                            (appearance.eyeColor || '#1e242d') === sw.hex ? 'border-white scale-110 ring-2 ring-blue-500' : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* GROUP 4: 髭・眼鏡・アクセサリ */}
                <div className="rounded-xl bg-[#0e1420]/70 border border-white/[0.06] p-3.5 space-y-4">
                  <div className="text-[11px] font-bold text-blue-300 tracking-wide">
                    {tx('髭・眼鏡・アクセサリ', 'Beard, Eyewear & Accessories', 'Barba, Gafas y Accesorios')}
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('髭スタイル', 'Beard', 'Barba')}</div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {([
                        { id: 'none', label: tx('なし', 'None', 'No') },
                        { id: 'stubble', label: tx('無精髭', 'Stubble', 'Sombra') },
                        { id: 'mustache', label: tx('口髭', 'Stache', 'Bigote') },
                        { id: 'goatee', label: tx('顎髭', 'Goatee', 'Perilla') },
                        { id: 'chinstrap', label: tx('あごライン', 'Strap', 'Contorno') },
                        { id: 'full', label: tx('フル髭', 'Full', 'Completa') }
                      ] as Array<{ id: ManagerBeardStyle; label: string }>).map(b => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => updateAppearance('beard', b.id)}
                          className={`min-h-[36px] px-2 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                            appearance.beard === b.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#121926] border-white/[0.08] text-slate-300'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('眼鏡・サングラス', 'Eyewear', 'Gafas')}</div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {([
                        { id: 'none', label: tx('なし', 'None', 'No') },
                        { id: 'square', label: tx('スクエア', 'Square', 'Cuad.') },
                        { id: 'round', label: tx('丸眼鏡', 'Round', 'Red.') },
                        { id: 'rimless', label: tx('縁なし', 'Rimless', 'Al aire') },
                        { id: 'sunglasses', label: tx('サングラス', 'Shades', 'Sol') }
                      ] as Array<{ id: ManagerGlassesStyle; label: string }>).map(g => {
                        const activeStyle = appearance.glassesStyle ?? (appearance.glasses ? 'square' : 'none');
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              setAppearance(prev => ({
                                ...prev,
                                glassesStyle: g.id,
                                glasses: g.id !== 'none'
                              }));
                            }}
                            className={`min-h-[36px] px-2 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                              activeStyle === g.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#121926] border-white/[0.08] text-slate-300'
                            }`}
                          >
                            {g.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('アクセサリ', 'Accessory', 'Accesorio')}</div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {([
                        { id: 'none', label: tx('なし', 'None', 'No') },
                        { id: 'badge', label: tx('クラブバッジ', 'Badge', 'Insignia') },
                        { id: 'earpiece', label: tx('インカム', 'Comms', 'Pinganillo') },
                        { id: 'cap', label: tx('キャップ', 'Cap', 'Gorra') },
                        { id: 'scarf', label: tx('マフラー', 'Scarf', 'Bufanda') }
                      ] as Array<{ id: ManagerAccessory; label: string }>).map(ac => (
                        <button
                          key={ac.id}
                          type="button"
                          onClick={() => updateAppearance('accessory', ac.id)}
                          className={`min-h-[36px] px-2 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                            (appearance.accessory || 'none') === ac.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#121926] border-white/[0.08] text-slate-300'
                          }`}
                        >
                          {ac.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* GROUP 5: 服装・体型・カラー */}
                <div className="rounded-xl bg-[#0e1420]/70 border border-white/[0.06] p-3.5 space-y-4">
                  <div className="text-[11px] font-bold text-blue-300 tracking-wide">
                    {tx('服装・体型・カラー', 'Outfit, Build & Colors', 'Ropa, Complexión y Colores')}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('服装タイプ', 'Outfit Style', 'Estilo')}</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {([
                          { id: 'suit', label: tx('スーツ', 'Suit', 'Traje') },
                          { id: 'turtleneck', label: tx('タートル+上着', 'Turtleneck', 'Cuello alto') },
                          { id: 'vest', label: tx('ベスト+シャツ', 'Vest', 'Chaleco') },
                          { id: 'tracksuit', label: tx('ジャージ', 'Tracksuit', 'Chándal') }
                        ] as Array<{ id: ManagerOutfitStyle; label: string }>).map(o => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => updateAppearance('outfitStyle', o.id)}
                            className={`min-h-[36px] px-2 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                              (appearance.outfitStyle || 'suit') === o.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#121926] border-white/[0.08] text-slate-300'
                            }`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <div className="text-xs font-medium text-slate-400 mb-1.5">{tx('体型', 'Build', 'Complexión')}</div>
                        <div className="grid grid-cols-3 rounded-lg bg-[#121926] border border-white/[0.08] p-1 gap-1">
                          {([
                            { id: 'slim', label: tx('細身', 'Slim', 'Delg.') },
                            { id: 'standard', label: tx('標準', 'Avg', 'Med.') },
                            { id: 'broad', label: tx('がっしり', 'Broad', 'Fuerte') }
                          ] as Array<{ id: ManagerBodyBuild; label: string }>).map(b => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => updateAppearance('bodyBuild', b.id)}
                              className={`py-1.5 rounded-md text-[11px] font-bold cursor-pointer ${
                                appearance.bodyBuild === b.id ? 'bg-blue-600 text-white' : 'text-slate-300'
                              }`}
                            >
                              {b.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {((appearance.outfitStyle || 'suit') === 'suit' || appearance.outfitStyle === 'vest') && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-400">{tx('ネクタイ', 'Tie', 'Corbata')}</span>
                          <div className="inline-flex rounded-lg bg-[#121926] border border-white/[0.08] p-1 gap-1">
                            {[true, false].map(val => (
                              <button
                                key={String(val)}
                                type="button"
                                onClick={() => updateAppearance('hasTie', val)}
                                className={`px-4 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                                  appearance.hasTie === val ? 'bg-blue-600 text-white' : 'text-slate-300'
                                }`}
                              >
                                {val ? tx('あり', 'On', 'Sí') : tx('なし', 'Off', 'No')}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-2">{tx('ジャケット・服の色', 'Outfit Color', 'Color de Ropa')}</div>
                    <div className="flex flex-wrap gap-2.5">
                      {MANAGER_SUIT_COLORS.map(sw => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => updateAppearance('suitColor', sw.hex)}
                          aria-label={sw.label}
                          title={sw.label}
                          className={`w-9 h-9 rounded-full border-2 cursor-pointer transition-transform ${
                            appearance.suitColor === sw.hex ? 'border-white scale-110 ring-2 ring-blue-500' : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  {appearance.outfitStyle !== 'tracksuit' && (
                    <div>
                      <div className="text-xs font-medium text-slate-400 mb-2">{tx('シャツ・インナー色', 'Shirt Color', 'Color de Camisa')}</div>
                      <div className="flex flex-wrap gap-2.5">
                        {MANAGER_SHIRT_COLORS.map(sw => (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => updateAppearance('shirtColor', sw.hex)}
                            aria-label={sw.label}
                            title={sw.label}
                            className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                              (appearance.shirtColor || '#f8fafc') === sw.hex ? 'border-white scale-110 ring-2 ring-blue-500' : 'border-white/25 hover:scale-105'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {((appearance.outfitStyle || 'suit') === 'suit' || appearance.outfitStyle === 'vest') && appearance.hasTie && (
                    <div>
                      <div className="text-xs font-medium text-slate-400 mb-2">{tx('ネクタイ・アクセント色', 'Tie / Accent Color', 'Color de Corbata')}</div>
                      <div className="flex flex-wrap gap-2.5">
                        {MANAGER_TIE_COLORS.map(sw => (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => updateAppearance('tieColor', sw.hex)}
                            aria-label={sw.label}
                            title={sw.label}
                            className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                              appearance.tieColor === sw.hex ? 'border-white scale-110 ring-2 ring-blue-500' : 'border-white/20 hover:scale-105'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {(appearance.outfitStyle === 'tracksuit' || appearance.outfitStyle === 'turtleneck' || appearance.accessory === 'scarf' || appearance.accessory === 'cap' || appearance.accessory === 'badge') && (
                    <div>
                      <div className="text-xs font-medium text-slate-400 mb-2">{tx('アクセント色（マフラー・バッジ・ライン等）', 'Accent Color', 'Color de Acento')}</div>
                      <div className="flex flex-wrap gap-2.5">
                        {MANAGER_TIE_COLORS.map(sw => (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() => updateAppearance('tieColor', sw.hex)}
                            aria-label={sw.label}
                            title={sw.label}
                            className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                              appearance.tieColor === sw.hex ? 'border-white scale-110 ring-2 ring-blue-500' : 'border-white/20 hover:scale-105'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3D Fine Sculpture & Studio Controls */}
                <div className="pt-4 border-t border-white/[0.08] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-blue-300 tracking-wide">
                      {tx('3Dモデル詳細調整（ドラッグ回転・ズーム対応）', '3D Model Fine Tuning', 'Ajuste fino del modelo 3D')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setAvatar3d(DEFAULT_MANAGER_3D_CONFIG);
                        setPreviewMode('3d');
                      }}
                      className="px-2.5 py-1 rounded bg-[#0e1420] border border-white/[0.1] text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
                    >
                      {tx('初期値に戻す', 'Reset 3D', 'Restablecer')}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    {[
                      { key: 'headWidth' as const, label: tx('輪郭の幅', 'Head Width'), min: 0.88, max: 1.14, step: 0.01 },
                      { key: 'headHeight' as const, label: tx('顔の長さ', 'Head Height'), min: 0.90, max: 1.12, step: 0.01 },
                      { key: 'jawSharpness' as const, label: tx('アゴのシャープさ', 'Jaw Sharpness'), min: 0, max: 1, step: 0.05 },
                      { key: 'noseSize' as const, label: tx('鼻の大きさ', 'Nose Size'), min: 0.78, max: 1.28, step: 0.02 },
                      { key: 'browHeight' as const, label: tx('眉の高さ', 'Brow Height'), min: -1, max: 1, step: 0.1 },
                      { key: 'browAngle' as const, label: tx('眉の角度', 'Brow Angle'), min: -1, max: 1, step: 0.1 },
                      { key: 'shoulderWidth' as const, label: tx('肩幅', 'Shoulder Width'), min: 0.88, max: 1.18, step: 0.01 },
                      { key: 'hairVolume' as const, label: tx('髪のボリューム', 'Hair Volume'), min: 0.80, max: 1.35, step: 0.05 },
                      { key: 'beardLength' as const, label: tx('ヒゲの長さ', 'Beard Length'), min: 0.60, max: 1.50, step: 0.05 },
                      { key: 'skinShine' as const, label: tx('肌のツヤ', 'Skin Sheen'), min: 0, max: 1, step: 0.05 }
                    ].map(ctrl => (
                      <div key={ctrl.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-300 font-medium">{ctrl.label}</span>
                          <span className="font-mono text-blue-300 tabular-nums">{Number(avatar3d[ctrl.key]).toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          step={ctrl.step}
                          value={avatar3d[ctrl.key]}
                          onChange={e => {
                            setPreviewMode('3d');
                            updateAvatar3d(ctrl.key, Number(e.target.value));
                          }}
                          className="w-full accent-blue-500 cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 mb-1.5">{tx('ポーズ', 'Pose', 'Pose')}</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          { id: 'arms_crossed', label: tx('腕組み', 'Crossed') },
                          { id: 'standing', label: tx('直立', 'Stand') },
                          { id: 'pointing', label: tx('指示', 'Direct') }
                        ] as const).map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setPreviewMode('3d');
                              updateAvatar3d('pose', p.id);
                            }}
                            className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              avatar3d.pose === p.id
                                ? 'bg-blue-600 border-blue-500 text-white'
                                : 'bg-[#0e1420] border-white/[0.08] text-slate-300 hover:text-white'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 mb-1.5">{tx('照明・背景', 'Lighting', 'Iluminación')}</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          { id: 'studio', label: tx('スタジオ', 'Studio') },
                          { id: 'stadium', label: tx('スタジアム', 'Stadium') },
                          { id: 'press', label: tx('会見場', 'Press') }
                        ] as const).map(l => (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => {
                              setPreviewMode('3d');
                              updateAvatar3d('lighting', l.id);
                            }}
                            className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              avatar3d.lighting === l.id
                                ? 'bg-blue-600 border-blue-500 text-white'
                                : 'bg-[#0e1420] border-white/[0.08] text-slate-300 hover:text-white'
                            }`}
                          >
                            {l.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* STEP 3: TACTICS */}
            {step === 3 && (
              <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-bold text-white flex items-center gap-2.5">
                    <span className="font-mono text-xs text-blue-400">03</span>
                    <span>{tx('得意戦術・システム', 'Preferred Tactics', 'Táctica Preferida')}</span>
                  </h2>
                  <span className="text-[11px] text-slate-400">{tx('チームスタイルの初期値になります', 'Sets initial style', 'Estilo inicial')}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {TACTICAL_TYPES.map(tac => {
                    const active = tacticalType === tac.id;
                    return (
                      <button
                        key={tac.id}
                        type="button"
                        onClick={() => {
                          setTacticalType(tac.id);
                          setPreferredFormation(tac.defaultForm);
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer space-y-2 ${
                          active ? 'bg-blue-600/20 border-blue-500' : 'bg-[#0e1420] border-white/[0.08]'
                        }`}
                      >
                        <MiniFormationPitch dots={FORMATION_DOTS[tac.defaultForm] || FORMATION_DOTS['4-2-3-1']} />
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs sm:text-sm font-bold text-white">
                              {tac.name} <span className="font-mono text-blue-400 text-[11px]">{tac.defaultForm}</span>
                            </span>
                            {active && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{tac.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Formation (Unified 22-formation mini-pitch picker) */}
                <div className="pt-2 border-t border-white/[0.08]">
                  <FormationPicker
                    value={(preferredFormation as FormationName) || '3-1-4-2'}
                    onChange={f => setPreferredFormation(f)}
                    compact
                  />
                </div>

                {/* 5 Tactical Sliders */}
                <div className="space-y-4 pt-2 border-t border-white/[0.08]">
                  {[
                    {
                      label: tx('守備ライン', 'Defensive Line', 'Línea Defensiva'),
                      value: defensiveLine,
                      onChange: setDefensiveLine,
                      tag: sliderLabel(defensiveLine, tx('低い', 'Low'), tx('標準', 'Mid'), tx('高い', 'High'))
                    },
                    {
                      label: tx('プレス強度', 'Press Intensity', 'Presión'),
                      value: pressIntensity,
                      onChange: setPressIntensity,
                      tag: sliderLabel(pressIntensity, tx('弱め', 'Low'), tx('標準', 'Mid'), tx('激しい', 'High'))
                    },
                    {
                      label: tx('ビルドアップ', 'Build-Up', 'Salida'),
                      value: buildUp,
                      onChange: setBuildUp,
                      tag: sliderLabel(buildUp, tx('ショート', 'Short'), tx('バランス', 'Mixed'), tx('ロング', 'Long'))
                    },
                    {
                      label: tx('攻撃の幅', 'Attacking Width', 'Amplitud'),
                      value: attackingWidth,
                      onChange: setAttackingWidth,
                      tag: sliderLabel(attackingWidth, tx('中央重視', 'Narrow'), tx('標準', 'Mid'), tx('ワイド', 'Wide'))
                    },
                    {
                      label: tx('テンポ', 'Tempo', 'Ritmo'),
                      value: tempo,
                      onChange: setTempo,
                      tag: sliderLabel(tempo, tx('遅攻', 'Slow'), tx('標準', 'Mid'), tx('速攻', 'Fast'))
                    }
                  ].map(sl => (
                    <div key={sl.label} className="grid grid-cols-[96px_1fr_76px] items-center gap-3 text-xs">
                      <span className="text-slate-300 font-semibold">{sl.label}</span>
                      <input
                        type="range"
                        min={10}
                        max={95}
                        value={sl.value}
                        onChange={e => sl.onChange(Number(e.target.value))}
                        className="w-full accent-blue-500 cursor-pointer"
                      />
                      <span className="font-mono font-bold text-right text-slate-200 whitespace-nowrap tabular-nums">
                        {sl.value} <span className="text-[10px] text-slate-400 font-sans">{sl.tag}</span>
                      </span>
                    </div>
                  ))}
                  {(() => {
                    const eff = computeTacticalSliderEffects({ defensiveLine, pressIntensity, buildUp, attackingWidth, tempo });
                    const fmt = (m: number) => `${m >= 1 ? '+' : ''}${Math.round((m - 1) * 100)}%`;
                    return (
                      <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-slate-400">
                        <span className="text-slate-300 font-sans font-semibold">{tx('試合影響目安:', 'Match Impact:')}</span>
                        <span>{tx('支配率', 'Poss')} <strong className={eff.possessionBonus >= 0 ? 'text-green-400' : 'text-amber-300'}>{eff.possessionBonus >= 0 ? '+' : ''}{eff.possessionBonus.toFixed(1)}%</strong></span>
                        <span>{tx('好機数', 'Pace')} <strong className="text-white">{fmt(eff.tempoPaceMult)}</strong></span>
                        <span>{tx('パス精度', 'Pass')} <strong className={eff.passAccuracyDelta >= 0 ? 'text-green-400' : 'text-amber-300'}>{eff.passAccuracyDelta >= 0 ? '+' : ''}{eff.passAccuracyDelta.toFixed(1)}%</strong></span>
                        <span>{tx('CK', 'CK')} <strong className="text-white">{fmt(eff.cornerRateMult)}</strong></span>
                        <span>{tx('ファウル', 'Fouls')} <strong className={eff.foulRateMult <= 1 ? 'text-green-400' : 'text-amber-300'}>{fmt(eff.foulRateMult)}</strong></span>
                        <span>{tx('消耗', 'Drain')} <strong className={eff.fatigueMult <= 1 ? 'text-green-400' : 'text-amber-300'}>{fmt(eff.fatigueMult)}</strong></span>
                      </div>
                    );
                  })()}
                </div>
              </section>
            )}

            {/* STEP 4: PERSONALITY & POLICY */}
            {step === 4 && (
              <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-bold text-white flex items-center gap-2.5">
                    <span className="font-mono text-xs text-blue-400">04</span>
                    <span>{tx('性格・方針', 'Personality & Policy', 'Carácter y Filosofía')}</span>
                  </h2>
                  <span className="text-[11px] text-slate-400">{tx('会見の反応とフロント評価に影響', 'Affects press & trust', 'Influye en prensa')}</span>
                </div>

                {/* Personality */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('性格', 'Personality', 'Personalidad')}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PERSONALITIES.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPersonality(p.id)}
                        className={`p-3 rounded-xl border text-center cursor-pointer ${
                          personality === p.id ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                        }`}
                      >
                        <div className="text-sm font-bold">{p.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{p.note}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Media Approach */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('メディア対応', 'Media Approach', 'Trato con Prensa')}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {MEDIA_OPTIONS.map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMediaApproach(m.id)}
                        className={`p-3 rounded-xl border text-center cursor-pointer ${
                          mediaApproach === m.id ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold">{m.label}</div>
                        <div className="text-[10px] text-blue-300 mt-0.5">{m.note}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Youth Trust Slider */}
                <div className="grid grid-cols-[120px_1fr_72px] items-center gap-3 text-xs pt-1">
                  <span className="text-slate-300 font-semibold">{tx('若手起用の積極性', 'Youth Trust', 'Uso de Cantera')}</span>
                  <input
                    type="range"
                    min={10}
                    max={95}
                    value={youthTrust}
                    onChange={e => setYouthTrust(Number(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <span className="font-mono font-bold text-right text-white tabular-nums whitespace-nowrap">
                    {youthTrust} <span className="text-[10px] text-slate-400 font-sans">{sliderLabel(youthTrust, tx('慎重', 'Low'), tx('標準', 'Mid'), tx('積極', 'High'))}</span>
                  </span>
                </div>

                {/* Transfer Policy & Contract Years */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-2">{tx('移籍方針', 'Transfer Policy', 'Política Fichajes')}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TRANSFER_POLICIES.map(tp => (
                        <button
                          key={tp.id}
                          type="button"
                          onClick={() => setTransferPolicy(tp.id)}
                          className={`min-h-[40px] px-1 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                            transferPolicy === tp.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                          }`}
                        >
                          {tp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-2">{tx('契約希望年数', 'Contract Length', 'Duración Contrato')}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([1, 2, 3] as const).map(yr => (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => setPreferredContractYears(yr)}
                          className={`min-h-[40px] rounded-lg border text-xs font-bold cursor-pointer ${
                            preferredContractYears === yr ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                          }`}
                        >
                          {yr}{tx('年', 'yr', 'a')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Personal Ambition */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('目標', 'Personal Goal', 'Objetivo Personal')}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {AMBITIONS.map(a => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setPersonalAmbition(a.id)}
                        className={`p-3 rounded-xl border text-left cursor-pointer ${
                          personalAmbition === a.id ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold">{a.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{a.note}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Rivalry Intensity */}
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('ライバル意識', 'Rivalry Intensity', 'Rivalidad')}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {RIVALRIES.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRivalryIntensity(r.id)}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                          rivalryIntensity === r.id ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Step Prev / Next controls */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep(prev => Math.max(1, prev - 1) as CreationStep)}
                className="min-h-[42px] px-4 rounded-xl bg-[#121926] border border-white/[0.1] text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {tx('← 前のステップ', '← Previous', '← Anterior')}
              </button>
              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep(prev => Math.min(4, prev + 1) as CreationStep)}
                  className="min-h-[42px] px-5 rounded-xl bg-[#182234] hover:bg-[#22304a] border border-blue-500/40 text-blue-300 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {tx('次のステップ →', 'Next Step →', 'Siguiente →')}
                </button>
              ) : (
                <span className="text-xs text-slate-400">{tx('下のボタンでクラブ選択へ進みます', 'Ready to choose a club below', 'Listo para elegir club')}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar (clean, compact, non-overlapping on 390px) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#0b0f17]/95 backdrop-blur-md border-t border-white/[0.08] px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] px-4 rounded-xl bg-[#182234] hover:bg-[#202d44] border border-white/[0.1] text-slate-200 text-sm font-semibold cursor-pointer shrink-0"
            >
              {tx('← 戻る', '← Back', '← Volver')}
            </button>
          ) : (
            <div />
          )}

          <div className="hidden md:block text-xs text-slate-400 truncate font-mono">
            {name.trim() || '—'} · {activeStyleObj.name} · {activeTacticObj.name} {preferredFormation} · {tx('監督評価', 'Rating')} {stats.ovr}
          </div>

          <button
            type="button"
            onClick={() => handleSubmit()}
            className="min-h-[46px] px-6 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-extrabold text-sm flex items-center gap-2 cursor-pointer shrink-0"
          >
            <span>{tx('クラブ選択へ', 'Select Club', 'Elegir Club')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
