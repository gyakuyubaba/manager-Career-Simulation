import React, { useMemo, useState } from 'react';
import { ManagerProfile, ManagerStyle, TacticalType, ManagerSpecialty } from '../types/game';
import { ArrowLeft, ChevronRight, Check } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import {
  ManagerAvatarSvg,
  ManagerAvatarStyleId,
  MANAGER_AVATAR_STYLES,
  MANAGER_SUIT_COLORS,
  encodeManagerAvatar
} from './common/ManagerAvatarSvg';

interface Props {
  onComplete: (manager: ManagerProfile, startMode?: 'preseason' | 'midseason') => void;
  onBack?: () => void;
}

type ExperienceLevel = 'rookie' | 'domestic' | 'international';

const NAT_CODES: Record<string, string> = {
  日本: 'JP',
  イングランド: 'GB',
  スペイン: 'ES',
  ドイツ: 'DE',
  イタリア: 'IT',
  フランス: 'FR',
  オランダ: 'NL',
  ブラジル: 'BR',
  アルゼンチン: 'AR'
};

const MiniFormationPitch: React.FC<{ dots: Array<[number, number]> }> = ({ dots }) => (
  <svg viewBox="0 0 100 62" className="w-full h-14 rounded-md bg-[#123c26] border border-white/10" aria-hidden="true">
    <rect x="3" y="3" width="94" height="56" rx="2" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
    <line x1="50" y1="3" x2="50" y2="59" stroke="rgba(255,255,255,0.18)" strokeWidth="0.9" />
    <circle cx="50" cy="31" r="8" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.9" />
    <rect x="3" y="18" width="12" height="26" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.9" />
    <rect x="85" y="18" width="12" height="26" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.9" />
    {dots.map(([x, y], i) => (
      <circle
        key={i}
        cx={x}
        cy={y}
        r="2.9"
        fill={i === 0 ? '#f59e0b' : '#3b82f6'}
        stroke="#f8fafc"
        strokeWidth="0.9"
      />
    ))}
  </svg>
);

const DEFAULT_FORMATION_DOTS: Array<[number, number]> = [[9, 31], [25, 12], [23, 25], [23, 37], [25, 50], [45, 22], [45, 40], [64, 31], [78, 13], [83, 31], [78, 49]];

const TACTIC_DOTS: Partial<Record<TacticalType, Array<[number, number]>>> = {
  ゲーゲンプレス: DEFAULT_FORMATION_DOTS,
  'ティキタカ（ポゼッション）': [[9, 31], [26, 17], [23, 31], [26, 45], [42, 31], [54, 10], [56, 23], [56, 39], [54, 52], [79, 23], [79, 39]],
  '堅守速攻（カウンター）': [[9, 31], [22, 12], [20, 25], [20, 37], [22, 50], [39, 13], [38, 25], [38, 37], [39, 50], [74, 24], [74, 38]],
  ハイブリッドプレッシング: [[9, 31], [25, 12], [22, 26], [22, 36], [25, 50], [44, 18], [44, 44], [61, 14], [61, 31], [61, 48], [82, 31]],
  トータルフットボール: [[9, 31], [27, 13], [24, 31], [27, 49], [46, 21], [46, 41], [61, 10], [64, 31], [61, 52], [80, 21], [80, 41]]
};

export const ManagerCreationModal: React.FC<Props> = ({ onComplete, onBack }) => {
  const { tx, localizeNat } = useI18n();
  const [name, setName] = useState('森本 圭介');
  const [nationality, setNationality] = useState('日本');
  const [age, setAge] = useState(44);
  const [experience, setExperience] = useState<ExperienceLevel>('domestic');
  const [avatarStyle, setAvatarStyle] = useState<ManagerAvatarStyleId>('short');
  const [suitHex, setSuitHex] = useState<string>(MANAGER_SUIT_COLORS[0].hex);
  const [style, setStyle] = useState<ManagerStyle>('戦術至上主義');
  const [tacticalType, setTacticalType] = useState<TacticalType>('ゲーゲンプレス');
  const [specialty, setSpecialty] = useState<ManagerSpecialty>('攻撃戦術');
  const [startMode, setStartMode] = useState<'preseason' | 'midseason'>('preseason');

  const MANAGER_STYLES: Array<{ id: ManagerStyle; name: string; desc: string }> = [
    { id: '戦術至上主義', name: tx('戦術家', 'Tactician'), desc: tx('ポジショニングと戦術浸透を高める', 'Raises tactical familiarity and structure') },
    { id: '情熱型モチベーター', name: tx('情熱型', 'Motivator'), desc: tx('士気と逆境での闘争心を引き出す', 'Lifts morale and resilience under pressure') },
    { id: '名伯楽（若手育成）', name: tx('育成型', 'Developer'), desc: tx('21歳以下の若手成長速度を加速', 'Accelerates U21 player development') },
    { id: '厳格なディシプリン', name: tx('規律重視', 'Disciplinarian'), desc: tx('守備組織と規律の崩壊を防ぐ', 'Maintains strict shape and discipline') },
    { id: '現実主義（結果重視）', name: tx('現実主義', 'Pragmatist'), desc: tx('格上相手でも堅実に勝ち点を拾う', 'Result-focused football against tough sides') }
  ];

  const TACTICAL_TYPES: Array<{ id: TacticalType; name: string; desc: string }> = [
    { id: 'ゲーゲンプレス', name: tx('ゲーゲンプレス', 'Gegenpressing'), desc: tx('即時奪還とハイインテンシティ', 'High pressing and quick recovery') },
    { id: 'ティキタカ（ポゼッション）', name: tx('ポゼッション', 'Possession'), desc: tx('保持率を高めパスで崩す', 'Ball retention and positional play') },
    { id: '堅守速攻（カウンター）', name: tx('カウンター', 'Counter-Attack'), desc: tx('堅固なブロックからの縦速攻', 'Compact block and fast transitions') },
    { id: 'ハイブリッドプレッシング', name: tx('ハイブリッド', 'Hybrid'), desc: tx('相手に応じてプレス位置を変更', 'Adaptive pressing triggers') },
    { id: 'トータルフットボール', name: tx('トータル', 'Total Football'), desc: tx('全員攻撃・全員守備の流動布陣', 'Fluid positional rotation') }
  ];

  const SPECIALTIES: Array<{ id: ManagerSpecialty; name: string; desc: string }> = [
    { id: '攻撃戦術', name: tx('攻撃戦術', 'Attacking'), desc: tx('決定力と創出率', 'Chance creation') },
    { id: '守備構築', name: tx('守備構築', 'Defense'), desc: tx('被シュート抑制', 'Low xGA') },
    { id: '若手育成', name: tx('若手育成', 'Youth'), desc: tx('潜在能力の開花', 'Prospect growth') },
    { id: '選手マネジメント', name: tx('選手管理', 'Man-Mgmt'), desc: tx('信頼度と士気', 'Squad harmony') },
    { id: '移籍交渉', name: tx('移籍交渉', 'Negotiation'), desc: tx('移籍金と年俸', 'Better deal terms') }
  ];

  const EXPERIENCE_OPTIONS: Array<{ id: ExperienceLevel; label: string; desc: string; rep: number }> = [
    { id: 'rookie', label: tx('新人', 'Rookie'), desc: tx('初挑戦・期待値高め', 'Fresh start'), rep: 58 },
    { id: 'domestic', label: tx('国内で実績', 'Domestic'), desc: tx('J・国内リーグ経験', 'Proven locally'), rep: 72 },
    { id: 'international', label: tx('海外で実績', 'International'), desc: tx('欧州・国際舞台経験', 'Global pedigree'), rep: 84 }
  ];

  const stats = useMemo(() => {
    const base = experience === 'international' ? 76 : experience === 'domestic' ? 68 : 58;
    const tact = base + (style === '戦術至上主義' ? 10 : 0) + (specialty === '攻撃戦術' || specialty === '守備構築' ? 5 : 0);
    const lead = base + (style === '情熱型モチベーター' ? 11 : 0) + (specialty === '選手マネジメント' ? 6 : 0);
    const dev = base + (style === '名伯楽（若手育成）' ? 12 : 0) + (specialty === '若手育成' ? 6 : 0);
    const neg = base - 2 + (specialty === '移籍交渉' ? 12 : 0) + (experience === 'international' ? 4 : 0);
    const disc = base + (style === '厳格なディシプリン' ? 12 : style === '現実主義（結果重視）' ? 6 : 0);
    const clamp = (v: number) => Math.max(45, Math.min(95, Math.round(v)));
    const s = { tact: clamp(tact), lead: clamp(lead), dev: clamp(dev), neg: clamp(neg), disc: clamp(disc) };
    const ovr = Math.round((s.tact + s.lead + s.dev + s.neg + s.disc) / 5);
    return { ...s, ovr };
  }, [experience, style, specialty]);

  const activeExp = EXPERIENCE_OPTIONS.find(e => e.id === experience) || EXPERIENCE_OPTIONS[1];
  const activeStyleObj = MANAGER_STYLES.find(s => s.id === style) || MANAGER_STYLES[0];
  const activeTacticObj = TACTICAL_TYPES.find(t => t.id === tacticalType) || TACTICAL_TYPES[0];
  const encodedAvatar = encodeManagerAvatar(avatarStyle, suitHex);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const profile: ManagerProfile = {
      name: name.trim(),
      nationality,
      age: Math.max(30, Math.min(75, Number(age) || 44)),
      avatar: encodedAvatar,
      style,
      tacticalType,
      specialty,
      reputation: activeExp.rep,
      careerTrophies: experience === 'international' ? 2 : experience === 'domestic' ? 1 : 0,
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
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 pb-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
        {/* Top Navigation & Stepper */}
        <div className="flex items-center justify-between gap-3 mb-6">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#121926] border border-white/[0.1] hover:bg-[#182234] text-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{tx('タイトル', 'Title')}</span>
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
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {tx('監督プロフィールを作成', 'Create Manager Profile')}
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
            {tx(
              'あなたの分身となる監督を決めます。タイプと得意戦術は、選手の成長や試合の進み方に影響します。',
              'Configure your manager identity. Your style and tactical approach shape squad development and matchdays.'
            )}
          </p>
        </div>

        <form id="manager-create-form" onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Right Sticky Live Manager Card (shown first on mobile just like reference) */}
          <div className="lg:col-span-4 lg:order-2 lg:sticky lg:top-6">
            <div className="rounded-2xl overflow-hidden bg-[#121926] border border-white/[0.1] shadow-2xl">
              <div className="relative h-56 manager-card-stripes flex items-end justify-center px-5 pt-4">
                <div className="absolute top-4 left-5">
                  <div className="text-5xl font-black text-white font-num leading-none tracking-tight">
                    {stats.ovr}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-300 mt-1">
                    {tx('監督評価', 'Rating')}
                  </div>
                </div>
                <div className="absolute top-4 right-5 px-2.5 py-1 rounded border border-white/25 bg-[#0b0f17]/50 text-xs font-bold font-mono text-white">
                  {NAT_CODES[nationality] || 'JP'}
                </div>
                <ManagerAvatarSvg styleId={avatarStyle} suitColor={suitHex} size={172} />
              </div>

              <div className="p-5 space-y-4">
                <div className="border-b border-white/[0.08] pb-3.5">
                  <div className="text-xl font-black text-white truncate">
                    {name.trim() || tx('名前未入力', 'Unnamed')}
                  </div>
                  <div className="text-xs text-slate-400 mt-1 font-mono">
                    {localizeNat(nationality)} · {age}{tx('歳', 'y')} · {activeExp.label}
                  </div>
                  <div className="text-xs text-blue-400 font-semibold mt-2">
                    {activeStyleObj.name} · {activeTacticObj.name}
                  </div>
                </div>

                {/* Live Ability Bars */}
                <div className="space-y-2.5">
                  {[
                    { label: tx('戦術', 'Tactics'), val: stats.tact },
                    { label: tx('統率', 'Leadership'), val: stats.lead },
                    { label: tx('育成', 'Youth Dev'), val: stats.dev },
                    { label: tx('交渉', 'Negotiation'), val: stats.neg },
                    { label: tx('規律', 'Discipline'), val: stats.disc }
                  ].map(bar => (
                    <div key={bar.label} className="grid grid-cols-[52px_30px_1fr] items-center gap-2 text-xs">
                      <span className="text-slate-400 font-medium">{bar.label}</span>
                      <span className="font-mono font-bold text-white text-right tabular-nums">{bar.val}</span>
                      <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-500 transition-all duration-200"
                          style={{ width: `${bar.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Left Column Form Sections */}
          <div className="lg:col-span-8 lg:order-1 space-y-5">
            {/* 01 基本情報 */}
            <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white flex items-center gap-2.5">
                  <span className="font-mono text-xs text-blue-400">01</span>
                  <span>{tx('基本情報', 'Basic Info')}</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">{tx('名前', 'Name')}</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    required
                    className="w-full min-h-[42px] bg-[#0e1420] border border-white/[0.1] rounded-lg px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">{tx('国籍', 'Nationality')}</label>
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
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">{tx('年齢', 'Age')}</label>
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

              <div>
                <div className="text-xs font-medium text-slate-400 mb-2">{tx('指導経験', 'Experience')}</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {EXPERIENCE_OPTIONS.map(opt => {
                    const active = experience === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExperience(opt.id)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0e1420] border-white/[0.08] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <div className="text-sm font-bold">{opt.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 02 監督タイプ */}
            <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-3.5">
              <h2 className="text-base font-bold text-white flex items-center gap-2.5">
                <span className="font-mono text-xs text-blue-400">02</span>
                <span>{tx('監督タイプ', 'Manager Style')}</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {MANAGER_STYLES.map(s => {
                  const active = style === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStyle(s.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-600/20 border-blue-500'
                          : 'bg-[#0e1420] border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">{s.name}</span>
                        {active && <Check className="w-4 h-4 text-blue-400 shrink-0" />}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 leading-snug">{s.desc}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 03 得意戦術 */}
            <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-3.5">
              <h2 className="text-base font-bold text-white flex items-center gap-2.5">
                <span className="font-mono text-xs text-blue-400">03</span>
                <span>{tx('得意戦術', 'Preferred Tactics')}</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {TACTICAL_TYPES.map(tac => {
                  const active = tacticalType === tac.id;
                  return (
                    <button
                      key={tac.id}
                      type="button"
                      onClick={() => setTacticalType(tac.id)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-2 ${
                        active
                          ? 'bg-blue-600/20 border-blue-500'
                          : 'bg-[#0e1420] border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <MiniFormationPitch dots={TACTIC_DOTS[tac.id] || DEFAULT_FORMATION_DOTS} />
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs sm:text-sm font-bold text-white">{tac.name}</span>
                          {active && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{tac.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 04 見た目 + 特化スキル + 開始時期 */}
            <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-5">
              <h2 className="text-base font-bold text-white flex items-center gap-2.5">
                <span className="font-mono text-xs text-blue-400">04</span>
                <span>{tx('見た目・専門分野', 'Appearance & Specialty')}</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('アバター', 'Avatar')}</div>
                  <div className="grid grid-cols-4 gap-2">
                    {MANAGER_AVATAR_STYLES.map(av => {
                      const active = avatarStyle === av.id;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => setAvatarStyle(av.id)}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                            active
                              ? 'bg-blue-600/20 border-blue-500'
                              : 'bg-[#0e1420] border-white/[0.08] hover:border-white/20'
                          }`}
                        >
                          <div className="w-12 h-12 rounded-lg overflow-hidden manager-card-stripes flex items-end justify-center">
                            <ManagerAvatarSvg styleId={av.id} suitColor={suitHex} size={46} />
                          </div>
                          <span className="text-[10px] font-semibold text-slate-200 whitespace-nowrap">{av.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">{tx('スーツの色', 'Suit Color')}</div>
                  <div className="flex flex-wrap gap-2.5">
                    {MANAGER_SUIT_COLORS.map(sw => {
                      const active = suitHex === sw.hex;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setSuitHex(sw.hex)}
                          title={sw.label}
                          aria-label={sw.label}
                          className={`w-10 h-10 rounded-full cursor-pointer transition-transform border-2 ${
                            active ? 'border-white scale-110' : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400 mb-2">{tx('特化スキル', 'Core Specialty')}</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {SPECIALTIES.map(sp => {
                    const active = specialty === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setSpecialty(sp.id)}
                        className={`p-2.5 rounded-xl border text-center cursor-pointer transition-colors ${
                          active
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0e1420] border-white/[0.08] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <div className="text-xs font-bold">{sp.name}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate">{sp.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400 mb-2">{tx('開始タイミング', 'Start Timing')}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStartMode('preseason')}
                    className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      startMode === 'preseason'
                        ? 'bg-blue-600/20 border-blue-500'
                        : 'bg-[#0e1420] border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div className="text-sm font-bold text-white">{tx('プレシーズン開幕', 'Pre-Season Start')}</div>
                    <div className="text-xs font-mono text-blue-300 mt-0.5">2026-07-01</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStartMode('midseason')}
                    className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      startMode === 'midseason'
                        ? 'bg-blue-600/20 border-blue-500'
                        : 'bg-[#0e1420] border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div className="text-sm font-bold text-white">{tx('シーズン途中就任', 'Mid-Season Start')}</div>
                    <div className="text-xs font-mono text-blue-300 mt-0.5">2026-10-15</div>
                  </button>
                </div>
              </div>
            </section>
          </div>
        </form>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#0b0f17]/95 backdrop-blur-md border-t border-white/[0.08] px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] px-4 rounded-xl bg-[#182234] hover:bg-[#202d44] border border-white/[0.1] text-slate-200 text-sm font-semibold cursor-pointer shrink-0"
            >
              {tx('← 戻る', '← Back')}
            </button>
          ) : (
            <div />
          )}

          <div className="hidden sm:block text-xs text-slate-400 truncate font-mono">
            {name.trim() || '—'} · {activeStyleObj.name} · {activeTacticObj.name} · {tx('監督評価', 'Rating')} {stats.ovr}
          </div>

          <button
            type="submit"
            form="manager-create-form"
            className="min-h-[46px] px-6 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-extrabold text-sm flex items-center gap-2 cursor-pointer shrink-0"
          >
            <span>{tx('クラブ選択へ', 'Select Club')}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
