import { Club, PlayStyle, Player, Position } from '../types/game';
import { makeRealPlayer } from './realPlayersDatabase';
import { calculatePlayerPositionProficiency } from './playerPositionsHelper';
import { initializePlayerSkills } from '../engine/skillEngine';
import { recalculateDynamicMarketValue, syncPlayerGkAttributes } from '../engine/valuationEngine';
import {
  ALLOWED_DISTINCT_HOMONYMS,
  areAllowedDistinctHomonyms,
  extractNameMatchTokens,
  normalizePlayerNameKey
} from '../engine/dataValidator';
import { GROUP_B_TOURNAMENT_CLUBS } from './europeanCompetitionClubs2026';
import { applyOfficialSquadSync2026_12_28 } from './officialSquadSync2026_12_28';
import { applyOfficialLiveSync2026_12_28 } from './officialLiveSync2026_12_28';
import { applyFreeAgentClubRestore2026_12_28 } from './freeAgentClubRestore2026_12_28';

export const EXTERNAL_SEARCHABLE_CLUBS: Club[] = [
  {
    id: 'al_hilal',
    name: 'Al-Hilal (アル・ヒラル)',
    shortName: 'HIL',
    league: 'non-league-searchable' as unknown as Club['league'],
    division: 1,
    country: 'サウジアラビア',
    tier: 'Upper',
    reputation: 81,
    transferBudget: 0,
    wageBudget: 0,
    currentWageSpend: 0,
    target: 'リーグ優勝',
    fanExpectation: '高い（上位争い）',
    stadiumName: 'Kingdom Arena',
    stadiumCapacity: 26000,
    primaryColor: '#0047AB',
    secondaryColor: '#FFFFFF',
    currentFormation: '4-2-3-1',
    playerIds: [],
    isTournamentOnly: true
  },
  {
    id: 'bolton',
    name: 'Bolton Wanderers',
    shortName: 'BOL',
    league: 'non-league-searchable' as unknown as Club['league'],
    division: 3,
    country: 'イングランド',
    tier: 'Lower',
    reputation: 67,
    transferBudget: 0,
    wageBudget: 0,
    currentWageSpend: 0,
    target: '1部昇格',
    fanExpectation: '現実的（堅実な戦い）',
    stadiumName: 'Toughsheet Community Stadium',
    stadiumCapacity: 28723,
    primaryColor: '#FFFFFF',
    secondaryColor: '#1E3A8A',
    currentFormation: '4-2-3-1',
    playerIds: [],
    isTournamentOnly: true
  }
];

interface ReserveSeed {
  name: string;
  position: Position;
  age: number;
  nationality: string;
  ovr: number;
  shirtNumber: number;
  preferredFoot?: '右' | '左' | '両足';
  playstyle?: string;
  isLoaned?: boolean;
  altPositions?: Position[];
  birthDate?: string;
  potential?: number;
  isType2Registered?: boolean;
  type2HighSchool?: string;
  isSpecialDesignated?: boolean;
  specialDesignatedUniversity?: string;
}

function normalizePlayStyle(raw: string | undefined, position: Position): PlayStyle {
  const validStyles: PlayStyle[] = [
    'ゴールゲッター', 'シャドーストライカー', 'ラインブレイカー', 'バランス型',
    'チャンスメイカー', '俊足ドリブラー', 'スピードスター', 'ターゲットマン',
    'ボックストゥボックス', 'アンカー', 'ハードタックラー', 'ボール運べるCB',
    '攻撃的SB', '守備的SB', '守備的GK', 'ビルドアップ型GK', 'ショットストッパー'
  ];
  if (raw && (validStyles as string[]).includes(raw)) {
    return raw as PlayStyle;
  }
  switch (raw) {
    case 'レジスタ':
      return 'チャンスメイカー';
    case 'ドリブラー':
      return '俊足ドリブラー';
    case 'インサイドフォワード':
      return 'シャドーストライカー';
    case 'ポーチャー':
      return 'ゴールゲッター';
    case 'アンカーマン':
    case 'ボールウィナー':
      return 'アンカー';
    case 'カバーリングマスター':
      return 'ハードタックラー';
    case 'オーバーラップSB':
    case 'インバーテッドSB':
    case 'クロッサー':
      return '攻撃的SB';
    case 'バランス型SB':
      return '守備的SB';
    default:
      if (position === 'GK') return 'ショットストッパー';
      if (position === 'CB') return 'ハードタックラー';
      if (['LB', 'RB', 'LWB', 'RWB'].includes(position)) return '攻撃的SB';
      if (['CDM'].includes(position)) return 'アンカー';
      if (['LW', 'RW'].includes(position)) return '俊足ドリブラー';
      if (['ST', 'CF'].includes(position)) return 'ゴールゲッター';
      return 'ボックストゥボックス';
  }
}

/**
 * Curated verified 2026/27 real players per club used both for:
 *  1) filling thin/post-transfer clubs with >= 3 GKs and >= 25 outfield+GK squad size, and
 *  2) eliminating all `[未確認]` synthetic placeholders across all 329 clubs.
 */
const VERIFIED_RESERVE_POOL: Record<string, ReserveSeed[]> = {
  // === J1 / J2 / J3 ===
  'sanfrecce-hiroshima': [
    { name: 'キム・ジュソン', position: 'CB', age: 25, nationality: '韓国', ovr: 74, shirtNumber: 37, preferredFoot: '左', playstyle: 'ボール運べるCB' },
    { name: '川村 拓夢', position: 'CM', age: 27, nationality: '日本', ovr: 75, shirtNumber: 8, preferredFoot: '左', playstyle: 'ボックストゥボックス' },
    { name: 'ヒル 袈依廉', position: 'GK', age: 24, nationality: '日本', ovr: 68, shirtNumber: 38, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: '小川 煌', position: 'GK', age: 18, nationality: '日本', ovr: 62, shirtNumber: 43, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '中村 草太', position: 'ST', age: 23, nationality: '日本', ovr: 71, shirtNumber: 39, preferredFoot: '右', playstyle: 'ラインブレイカー' },
    { name: '小林 志紋', position: 'CAM', age: 19, nationality: '日本', ovr: 65, shirtNumber: 45, preferredFoot: '右', playstyle: 'チャンスメイカー' },
    { name: '木下 康介', position: 'ST', age: 31, nationality: '日本', ovr: 71, shirtNumber: 17, preferredFoot: '右', playstyle: 'ターゲットマン' }
  ],
  'vissel-kobe': [
    { name: 'グスタボ・クリスマン (Gustavo Klismahn)', position: 'CAM', age: 27, nationality: 'ブラジル', ovr: 73, shirtNumber: 20, preferredFoot: '右', playstyle: 'チャンスメイカー' },
    { name: 'カエターノ (Caetano)', position: 'CB', age: 27, nationality: 'ブラジル', ovr: 74, shirtNumber: 3, preferredFoot: '左', playstyle: 'ハードタックラー' },
    { name: '小池 裕太', position: 'LB', age: 29, nationality: '日本', ovr: 70, shirtNumber: 26, preferredFoot: '左', playstyle: 'オーバーラップSB' },
    { name: '橋本 陸斗', position: 'LW', age: 21, nationality: '日本', ovr: 66, shirtNumber: 35, preferredFoot: '右', playstyle: 'ドリブラー' },
    { name: '寺阪 尚悟', position: 'CB', age: 22, nationality: '日本', ovr: 66, shirtNumber: 31, preferredFoot: '右', playstyle: 'カバーリングマスター' },
    { name: '濱﨑 健斗', position: 'CAM', age: 19, nationality: '日本', ovr: 65, shirtNumber: 34, preferredFoot: '左', playstyle: 'チャンスメイカー' }
  ],
  'avispa-fukuoka': [
    { name: 'ウェリック・ポポ (Werik Popó)', position: 'ST', age: 25, nationality: 'ブラジル', ovr: 72, shirtNumber: 9, preferredFoot: '右', playstyle: 'ラインブレイカー' },
    { name: '藤本 一輝', position: 'LW', age: 28, nationality: '日本', ovr: 71, shirtNumber: 19, preferredFoot: '右', playstyle: '俊足ドリブラー' },
    { name: '佐藤 颯之介', position: 'RB', age: 23, nationality: '日本', ovr: 67, shirtNumber: 26, preferredFoot: '右', playstyle: '攻撃的SB' },
    { name: 'サニブラウン・アブデルハナン', position: 'ST', age: 20, nationality: '日本', ovr: 66, shirtNumber: 32, preferredFoot: '右', playstyle: 'ターゲットマン' },
    { name: '橋本 悠', position: 'RB', age: 23, nationality: '日本', ovr: 67, potential: 75, shirtNumber: 47, preferredFoot: '右', playstyle: '攻撃的SB', altPositions: ['LB', 'RWB'] },
    { name: '福島 和毅', position: 'CM', age: 18, nationality: '日本', ovr: 63, potential: 78, shirtNumber: 46, preferredFoot: '右', playstyle: 'チャンスメイカー', altPositions: ['CAM'] },
    { name: '武本 匠平', position: 'CM', age: 18, birthDate: '2008-05-26', nationality: '日本', ovr: 62, potential: 80, shirtNumber: 52, preferredFoot: '右', playstyle: 'チャンスメイカー', altPositions: ['CAM', 'CDM'], isType2Registered: true, type2HighSchool: 'アビスパ福岡U-18' },
    { name: '前田 快', position: 'CM', age: 22, birthDate: '2004-07-01', nationality: '日本', ovr: 63, potential: 77, shirtNumber: 55, preferredFoot: '左', playstyle: 'ボックストゥボックス', altPositions: ['CAM', 'LW'], isSpecialDesignated: true, specialDesignatedUniversity: '神奈川大学', isType2Registered: false },
    { name: '坂井 悠飛', position: 'CB', age: 21, nationality: '日本', ovr: 62, potential: 76, shirtNumber: 56, preferredFoot: '右', playstyle: 'ハードタックラー', altPositions: ['RB'], isSpecialDesignated: true, specialDesignatedUniversity: '福岡大学', isType2Registered: false },
    { name: '藤川 虎三', position: 'CB', age: 17, nationality: '日本', ovr: 60, potential: 77, shirtNumber: 58, preferredFoot: '右', playstyle: 'ハードタックラー', isType2Registered: true, type2HighSchool: 'アビスパ福岡U-18' }
  ],
  'kashima-antlers': [
    { name: 'マテウス・ブエノ (Matheus Bueno)', position: 'CM', age: 28, nationality: 'ブラジル', ovr: 73, shirtNumber: 8, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: '松本 遥翔', position: 'RB', age: 20, nationality: '日本', ovr: 65, shirtNumber: 25, preferredFoot: '右', playstyle: 'オーバーラップSB' },
    { name: '佐藤 海宏', position: 'LB', age: 19, nationality: '日本', ovr: 64, shirtNumber: 32, preferredFoot: '左', playstyle: 'バランス型SB' },
    { name: '吉田 湊海', position: 'ST', age: 18, nationality: '日本', ovr: 63, shirtNumber: 40, preferredFoot: '右', playstyle: 'ラインブレイカー' }
  ],
  'tokyo-verdy': [
    { name: 'チョ・ユミン (Cho Yu-min)', position: 'CB', age: 29, nationality: '韓国', ovr: 73, shirtNumber: 4, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'fagiano-okayama': [
    { name: '川浪 吾郎 (Goro Kawanami)', position: 'GK', age: 35, nationality: '日本', ovr: 66, shirtNumber: 22, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '谷口 璃成', position: 'GK', age: 23, nationality: '日本', ovr: 63, shirtNumber: 49, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'tokushima-vortis': [
    { name: '三井 大輝', position: 'GK', age: 25, nationality: '日本', ovr: 66, shirtNumber: 29, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '長谷川 徹', position: 'GK', age: 37, nationality: '日本', ovr: 67, shirtNumber: 31, preferredFoot: '右', playstyle: '守備的GK' },
    { name: 'カン・ヨンガン', position: 'GK', age: 21, nationality: '韓国', ovr: 63, shirtNumber: 50, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: '増田 将馬', position: 'CB', age: 24, nationality: '日本', ovr: 65, shirtNumber: 15, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'ventforet-kofu': [
    { name: '後藤 陽翔', position: 'GK', age: 19, nationality: '日本', ovr: 61, shirtNumber: 34, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '井上 樹', position: 'CB', age: 28, nationality: '日本', ovr: 68, shirtNumber: 2, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '一瀬 大寿', position: 'CB', age: 24, nationality: '日本', ovr: 67, shirtNumber: 5, preferredFoot: '左', playstyle: 'ハードタックラー' },
    { name: '末木 裕也', position: 'CM', age: 28, nationality: '日本', ovr: 68, shirtNumber: 16, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: '山本 英臣', position: 'CB', age: 45, nationality: '日本', ovr: 64, shirtNumber: 4, preferredFoot: '右', playstyle: 'カバーリングマスター' },
    { name: '野澤 陸', position: 'CB', age: 27, nationality: '日本', ovr: 67, shirtNumber: 3, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'nara-club': [
    { name: '宮澤 樹', position: 'GK', age: 22, nationality: '日本', ovr: 62, shirtNumber: 1, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '黒川 雷平', position: 'GK', age: 23, nationality: '日本', ovr: 63, shirtNumber: 49, preferredFoot: '右', playstyle: 'ショットストッパー', isLoaned: true },
    { name: '高畠 捷', position: 'CB', age: 23, nationality: '日本', ovr: 63, shirtNumber: 2, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '芝本 蓮', position: 'CM', age: 26, nationality: '日本', ovr: 65, shirtNumber: 50, preferredFoot: '右', playstyle: 'チャンスメイカー' }
  ],
  'vanraure-hachinohe': [
    { name: '谷口 裕介', position: 'GK', age: 30, nationality: '日本', ovr: 63, shirtNumber: 25, preferredFoot: '右', playstyle: '守備的GK' },
    { name: 'カウン・ゼン・マラ', position: 'GK', age: 24, nationality: 'ミャンマー', ovr: 61, shirtNumber: 77, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: '佐藤 碧', position: 'CM', age: 28, nationality: '日本', ovr: 65, shirtNumber: 10, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: '澤上 竜二', position: 'ST', age: 33, nationality: '日本', ovr: 66, shirtNumber: 9, preferredFoot: '右', playstyle: 'ターゲットマン' },
    { name: '高橋 耕平', position: 'CB', age: 27, nationality: '日本', ovr: 65, shirtNumber: 4, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '平松 航', position: 'CB', age: 26, nationality: '日本', ovr: 65, shirtNumber: 2, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '白井 陽貴', position: 'CB', age: 25, nationality: '日本', ovr: 64, shirtNumber: 14, preferredFoot: '右', playstyle: 'カバーリングマスター' }
  ],
  'azul-claro-numazu': [
    { name: '渡辺 健太', position: 'GK', age: 28, nationality: '日本', ovr: 65, shirtNumber: 21, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '宮嵜 海斗', position: 'CB', age: 25, nationality: '日本', ovr: 64, shirtNumber: 4, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '篠﨑 輝和', position: 'CB', age: 28, nationality: '日本', ovr: 64, shirtNumber: 5, preferredFoot: '右', playstyle: 'カバーリングマスター' },
    { name: '三原 秀真', position: 'RB', age: 24, nationality: '日本', ovr: 65, shirtNumber: 16, preferredFoot: '右', playstyle: 'オーバーラップSB' },
    { name: 'ペク・インファン', position: 'CB', age: 20, nationality: '韓国', ovr: 63, shirtNumber: 40, preferredFoot: '左', playstyle: 'ボール運べるCB' }
  ],
  'fc-gifu': [
    { name: '福田 晃斗', position: 'CM', age: 34, nationality: '日本', ovr: 68, shirtNumber: 6, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: '荒木 大吾', position: 'RM', age: 32, nationality: '日本', ovr: 67, shirtNumber: 8, preferredFoot: '右', playstyle: 'クロッサー' },
    { name: '中村 駿', position: 'CDM', age: 32, nationality: '日本', ovr: 69, shirtNumber: 9, preferredFoot: '右', playstyle: 'レジスタ' },
    { name: '泉澤 仁', position: 'LW', age: 34, nationality: '日本', ovr: 68, shirtNumber: 39, preferredFoot: '右', playstyle: 'ドリブラー' },
    { name: '羽田 健人', position: 'CB', age: 29, nationality: '日本', ovr: 67, shirtNumber: 5, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'kamatamare-sanuki': [
    { name: 'イ・ギサン', position: 'CB', age: 25, nationality: '韓国', ovr: 63, shirtNumber: 20, preferredFoot: '左', playstyle: 'ハードタックラー' },
    { name: 'キム・ドフン', position: 'CB', age: 22, nationality: '韓国', ovr: 62, shirtNumber: 25, preferredFoot: '右', playstyle: 'カバーリングマスター' },
    { name: '高嶋 修也', position: 'CB', age: 26, nationality: '日本', ovr: 64, shirtNumber: 40, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '森川 裕基', position: 'CAM', age: 33, nationality: '日本', ovr: 65, shirtNumber: 60, preferredFoot: '右', playstyle: 'チャンスメイカー' },
    { name: '禹 相皓', position: 'CDM', age: 33, nationality: '韓国', ovr: 65, shirtNumber: 66, preferredFoot: '右', playstyle: 'アンカーマン' }
  ],
  'fc-ryukyu': [
    { name: '積田 景介', position: 'GK', age: 33, nationality: '日本', ovr: 64, shirtNumber: 31, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '吉田 温紀', position: 'CB', age: 23, nationality: '日本', ovr: 65, shirtNumber: 3, preferredFoot: '右', playstyle: 'ボール運べるCB' },
    { name: '千葉 和彦', position: 'CB', age: 41, nationality: '日本', ovr: 66, shirtNumber: 35, preferredFoot: '右', playstyle: 'カバーリングマスター' },
    { name: '石浦 大雅', position: 'CAM', age: 24, nationality: '日本', ovr: 66, shirtNumber: 11, preferredFoot: '左', playstyle: 'チャンスメイカー' },
    { name: '神谷 凱士', position: 'CB', age: 29, nationality: '日本', ovr: 66, shirtNumber: 22, preferredFoot: '左', playstyle: 'ハードタックラー' }
  ],
  'matsumoto-yamaga': [
    { name: '小林 将天', position: 'GK', age: 21, nationality: '日本', ovr: 63, shirtNumber: 31, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'キム・ジュンヒョン', position: 'GK', age: 22, nationality: '韓国', ovr: 62, shirtNumber: 33, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '蓑田 広大', position: 'CB', age: 27, nationality: '日本', ovr: 66, shirtNumber: 4, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '金子 翔太', position: 'LW', age: 31, nationality: '日本', ovr: 68, shirtNumber: 11, preferredFoot: '右', playstyle: 'インサイドフォワード' }
  ],
  'fujieda-myfc': [
    { name: '栗栖 汰志', position: 'GK', age: 19, nationality: '日本', ovr: 61, shirtNumber: 31, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '閑田 隼人', position: 'ST', age: 24, nationality: '日本', ovr: 66, shirtNumber: 29, preferredFoot: '右', playstyle: 'ラインブレイカー' },
    { name: '楠本 卓海', position: 'CB', age: 30, nationality: '日本', ovr: 67, shirtNumber: 5, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '岡本 拓也', position: 'RB', age: 34, nationality: '日本', ovr: 68, shirtNumber: 6, preferredFoot: '右', playstyle: 'オーバーラップSB' },
    { name: '梶川 諒太', position: 'CM', age: 37, nationality: '日本', ovr: 67, shirtNumber: 28, preferredFoot: '右', playstyle: 'レジスタ' }
  ],
  'omiya-ardija': [
    { name: '酒井 匠', position: 'CB', age: 28, nationality: '日本', ovr: 66, shirtNumber: 25, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '濱田 水輝', position: 'CB', age: 36, nationality: '日本', ovr: 68, shirtNumber: 4, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'shonan-bellmare': [
    { name: '松本 果成', position: 'CB', age: 19, nationality: '日本', ovr: 66, shirtNumber: 41, preferredFoot: '右', playstyle: 'ボール運べるCB' },
    { name: 'キム・ミンテ', position: 'CB', age: 32, nationality: '韓国', ovr: 72, shirtNumber: 47, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'v-varen-nagasaki': [
    { name: '青木 俊輔', position: 'RW', age: 23, nationality: '日本', ovr: 67, shirtNumber: 26, preferredFoot: '左', playstyle: 'インサイドフォワード' },
    { name: '七牟禮 蒼太', position: 'CM', age: 21, nationality: '日本', ovr: 66, shirtNumber: 33, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: 'エドゥアルド', position: 'CB', age: 33, nationality: 'ブラジル', ovr: 74, shirtNumber: 5, preferredFoot: '左', playstyle: 'ハードタックラー' }
  ],
  'consadole-sapporo': [
    { name: '西野 奨太', position: 'CB', age: 22, nationality: '日本', ovr: 68, shirtNumber: 47, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'iwaki-fc': [
    { name: '坂元 一渚璃', position: 'CB', age: 21, nationality: '日本', ovr: 66, shirtNumber: 35, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'kagoshima-united': [
    { name: '大森 博', position: 'CB', age: 24, nationality: '日本', ovr: 65, shirtNumber: 25, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'fc-machida-zelvia': [
    { name: '中山 雄太', position: 'CB', age: 29, nationality: '日本', ovr: 75, shirtNumber: 19, preferredFoot: '左', playstyle: 'ボール運べるCB' },
    { name: 'コッホ アキ', position: 'GK', age: 19, nationality: '日本', ovr: 63, shirtNumber: 66, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'kashiwa-reysol': [
    { name: '佐藤 桜久', position: 'CB', age: 19, nationality: '日本', ovr: 64, shirtNumber: 45, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'yokohama-fc': [
    { name: '山根 永遠', position: 'RM', age: 27, nationality: '日本', ovr: 70, shirtNumber: 14, preferredFoot: '右', playstyle: 'クロッサー' },
    { name: '伊藤 槙人', position: 'CB', age: 34, nationality: '日本', ovr: 69, shirtNumber: 16, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '林 賢吾', position: 'CB', age: 21, nationality: '日本', ovr: 65, shirtNumber: 15, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'tochigi-sc': [
    { name: '田端 琉聖', position: 'CB', age: 20, nationality: '日本', ovr: 63, shirtNumber: 24, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: '田畑 知起', position: 'CB', age: 22, nationality: '日本', ovr: 64, shirtNumber: 26, preferredFoot: '右', playstyle: 'カバーリングマスター' }
  ],
  'sc-sagamihara': [
    { name: 'バウマン', position: 'GK', age: 30, nationality: 'スイス', ovr: 66, shirtNumber: 46, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: '三浦 基瑛', position: 'GK', age: 26, nationality: '日本', ovr: 64, shirtNumber: 1, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '綿引 康', position: 'RB', age: 28, nationality: '日本', ovr: 64, shirtNumber: 5, preferredFoot: '右', playstyle: 'オーバーラップSB' }
  ],
  'jef-united-chiba': [
    { name: '谷田 壮志朗', position: 'CB', age: 21, nationality: '日本', ovr: 67, shirtNumber: 28, preferredFoot: '左', playstyle: 'ボール運べるCB' },
    { name: '鈴木 椋大', position: 'GK', age: 32, nationality: '日本', ovr: 68, shirtNumber: 23, preferredFoot: '右', playstyle: '守備的GK' },
    { name: '椿 直起', position: 'LW', age: 26, nationality: '日本', ovr: 71, shirtNumber: 14, preferredFoot: '右', playstyle: 'ドリブラー' }
  ],
  'ac-nagano-parceiro': [
    { name: '砂森 和也', position: 'LB', age: 35, nationality: '日本', ovr: 65, shirtNumber: 33, preferredFoot: '左', playstyle: 'バランス型SB' }
  ],

  // === England ===
  'arsenal': [
    { name: 'Eberechi Eze', position: 'CAM', age: 28, nationality: 'イングランド', ovr: 83, shirtNumber: 10, preferredFoot: '右', playstyle: 'ドリブラー' },
    { name: 'Myles Lewis-Skelly', position: 'LB', age: 19, nationality: 'イングランド', ovr: 77, shirtNumber: 49, preferredFoot: '左', playstyle: 'インバーテッドSB' },
    { name: 'Max Dowman', position: 'CAM', age: 16, nationality: 'イングランド', ovr: 69, potential: 88, shirtNumber: 56, preferredFoot: '左', playstyle: 'チャンスメイカー', altPositions: ['RW'] },
    { name: 'Maldini Kacurri', position: 'CB', age: 20, nationality: 'アルバニア', ovr: 68, potential: 80, shirtNumber: 47, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'liverpool': [
    { name: 'Freddie Woodman', position: 'GK', age: 29, nationality: 'イングランド', ovr: 73, shirtNumber: 28, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Rio Ngumoha', position: 'LW', age: 18, nationality: 'イングランド', ovr: 70, shirtNumber: 73, preferredFoot: '右', playstyle: 'ドリブラー' },
    { name: 'Trey Nyoni', position: 'CM', age: 19, nationality: 'イングランド', ovr: 71, potential: 85, shirtNumber: 42, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: 'Harvey Davies', position: 'GK', age: 23, nationality: 'イングランド', ovr: 67, shirtNumber: 95, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'man_city': [
    { name: 'Jahmai Simpson-Pusey', position: 'CB', age: 20, nationality: 'イングランド', ovr: 72, shirtNumber: 66, preferredFoot: '右', playstyle: 'ボール運べるCB' },
    { name: 'Max Alleyne', position: 'CB', age: 21, nationality: 'イングランド', ovr: 71, shirtNumber: 68, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: 'Divine Mukasa', position: 'CAM', age: 19, nationality: 'イングランド', ovr: 70, shirtNumber: 63, preferredFoot: '左', playstyle: 'チャンスメイカー' },
    { name: 'Kaden Braithwaite', position: 'CB', age: 18, nationality: 'イングランド', ovr: 67, shirtNumber: 61, preferredFoot: '左', playstyle: 'ボール運べるCB' }
  ],
  'chelsea': [
    { name: 'Tosin Adarabioyo', position: 'CB', age: 28, nationality: 'イングランド', ovr: 79, potential: 80, shirtNumber: 4, preferredFoot: '右', playstyle: 'ハードタックラー', altPositions: [] },
    { name: 'Aaron Anselmino', position: 'CB', age: 21, nationality: 'アルゼンチン', ovr: 75, shirtNumber: 30, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: 'Kendry Páez', position: 'CAM', age: 19, nationality: 'エクアドル', ovr: 76, shirtNumber: 37, preferredFoot: '左', playstyle: 'チャンスメイカー' },
    { name: 'Deivid Washington', position: 'ST', age: 21, nationality: 'ブラジル', ovr: 73, shirtNumber: 36, preferredFoot: '右', playstyle: 'ラインブレイカー' },
    { name: 'Shumaira Mheuka', position: 'ST', age: 18, nationality: 'イングランド', ovr: 68, potential: 82, shirtNumber: 62, preferredFoot: '右', playstyle: 'ゴールゲッター', altPositions: ['RW', 'CF'] },
    { name: 'Harrison Murray-Campbell', position: 'CB', age: 19, nationality: 'イングランド', ovr: 67, potential: 79, shirtNumber: 58, preferredFoot: '右', playstyle: 'ボール運べるCB', altPositions: ['RB'] },
    { name: 'Kiano Dyer', position: 'CM', age: 19, nationality: 'イングランド', ovr: 68, potential: 80, shirtNumber: 64, preferredFoot: '右', playstyle: 'ボックストゥボックス', altPositions: ['CDM', 'CAM'] },
    { name: 'Reggie Walsh', position: 'CM', age: 18, nationality: 'イングランド', ovr: 68, shirtNumber: 46, preferredFoot: '右', playstyle: 'ボックストゥボックス' }
  ],
  'tottenham': [
    { name: 'Antonín Kinský', position: 'GK', age: 23, nationality: 'チェコ', ovr: 76, shirtNumber: 31, preferredFoot: '右', playstyle: 'ビルドアップ型GK' },
    { name: 'Lucas Bergvall', position: 'CM', age: 20, nationality: 'スウェーデン', ovr: 77, shirtNumber: 15, preferredFoot: '右', playstyle: 'ボックストゥボックス' }
  ],
  'aston_villa': [
    { name: 'James Wright', position: 'GK', age: 21, nationality: 'イングランド', ovr: 64, shirtNumber: 42, preferredFoot: '右', playstyle: '守備的GK' },
    { name: 'Lamare Bogarde', position: 'CDM', age: 22, nationality: 'オランダ', ovr: 72, shirtNumber: 26, preferredFoot: '右', playstyle: 'アンカーマン' }
  ],
  'newcastle': [
    { name: 'Sean Neave', position: 'ST', age: 19, nationality: 'イングランド', ovr: 68, shirtNumber: 62, preferredFoot: '右', playstyle: 'ポーチャー' },
    { name: 'Alfie Harrison', position: 'CM', age: 20, nationality: 'イングランド', ovr: 68, shirtNumber: 64, preferredFoot: '右', playstyle: 'チャンスメイカー' },
    { name: 'Leo Shahar', position: 'RB', age: 19, nationality: 'イングランド', ovr: 67, shirtNumber: 58, preferredFoot: '右', playstyle: 'オーバーラップSB' },
    { name: 'Miodrag Pivaš', position: 'CB', age: 21, nationality: 'セルビア', ovr: 69, shirtNumber: 48, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: 'Mason Miley', position: 'CM', age: 19, nationality: 'イングランド', ovr: 67, shirtNumber: 76, preferredFoot: '右', playstyle: 'ボックストゥボックス' }
  ],
  'crystal_palace': [
    { name: 'Jaydee Canvot', position: 'CB', age: 20, nationality: 'フランス', ovr: 74, potential: 84, shirtNumber: 6, preferredFoot: '右', playstyle: 'ボール運べるCB' },
    { name: 'Zavier Gozo', position: 'RW', age: 19, nationality: 'アメリカ', ovr: 70, potential: 81, shirtNumber: 38, preferredFoot: '右', playstyle: 'ドリブラー' },
    { name: 'Kaden Rodney', position: 'CDM', age: 21, nationality: 'イングランド', ovr: 68, potential: 78, shirtNumber: 39, preferredFoot: '右', playstyle: 'アンカーマン' }
  ],
  'everton': [
    { name: 'Merlin Röhl', position: 'CM', age: 24, nationality: 'ドイツ', ovr: 76, shirtNumber: 18, preferredFoot: '右', playstyle: 'ボックストゥボックス', isLoaned: true }
  ],
  'bournemouth': [
    { name: 'Alex Paulsen', position: 'GK', age: 24, nationality: 'ニュージーランド', ovr: 71, shirtNumber: 30, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Mataï Akinmboni', position: 'CB', age: 20, nationality: 'アメリカ', ovr: 70, shirtNumber: 44, preferredFoot: '左', playstyle: 'ハードタックラー' },
    { name: 'Owen Bevan', position: 'CB', age: 22, nationality: 'ウェールズ', ovr: 68, shirtNumber: 38, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: 'Zain Silcott-Duberry', position: 'RW', age: 21, nationality: 'イングランド', ovr: 67, shirtNumber: 47, preferredFoot: '右', playstyle: 'ドリブラー' }
  ],
  'wolves': [
    { name: 'Sam Johnstone', position: 'GK', age: 33, nationality: 'イングランド', ovr: 76, shirtNumber: 31, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Nasser Djiga', position: 'CB', age: 23, nationality: 'ブルキナファソ', ovr: 74, shirtNumber: 34, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: 'Fer López', position: 'CAM', age: 22, nationality: 'スペイン', ovr: 74, shirtNumber: 28, preferredFoot: '左', playstyle: 'チャンスメイカー' },
    { name: 'Bastian Meupiyou', position: 'CB', age: 20, nationality: 'フランス', ovr: 70, shirtNumber: 33, preferredFoot: '左', playstyle: 'ボール運べるCB' },
    { name: 'Mateus Mané', position: 'ST', age: 19, nationality: 'イングランド', ovr: 69, shirtNumber: 36, preferredFoot: '右', playstyle: 'ラインブレイカー' }
  ],
  'brentford': [
    { name: 'Romelle Donovan', position: 'RW', age: 19, nationality: 'イングランド', ovr: 70, shirtNumber: 45, preferredFoot: '左', playstyle: 'ドリブラー' }
  ],
  'brighton': [
    { name: 'Harry Howell', position: 'CAM', age: 18, nationality: 'イングランド', ovr: 69, shirtNumber: 53, preferredFoot: '左', playstyle: 'チャンスメイカー' },
    { name: 'Jaouen Hadjam', position: 'LB', age: 23, nationality: 'アルジェリア', ovr: 74, shirtNumber: 29, preferredFoot: '左', playstyle: 'オーバーラップSB' },
    { name: 'Kofi Shaw', position: 'CAM', age: 20, nationality: 'イングランド', ovr: 68, potential: 80, shirtNumber: 54, preferredFoot: '右', playstyle: 'チャンスメイカー' },
    { name: 'Noël Atom', position: 'CB', age: 21, nationality: 'ドイツ', ovr: 68, potential: 79, shirtNumber: 55, preferredFoot: '左', playstyle: 'ハードタックラー' }
  ],
  'west_ham': [
    { name: 'Airidas Golambeckis', position: 'CB', age: 19, nationality: 'イングランド', ovr: 68, shirtNumber: 62, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'southampton': [
    { name: 'Welington', position: 'LB', age: 25, nationality: 'ブラジル', ovr: 73, shirtNumber: 34, preferredFoot: '左', playstyle: 'オーバーラップSB' },
    { name: 'Jay Robinson', position: 'RW', age: 19, nationality: 'イングランド', ovr: 69, shirtNumber: 46, preferredFoot: '右', playstyle: 'ドリブラー' }
  ],
  'leeds_united': [
    { name: 'Harry Christy', position: 'GK', age: 22, nationality: 'イングランド', ovr: 66, shirtNumber: 31, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Darryl Ombang', position: 'GK', age: 21, nationality: 'イングランド', ovr: 65, shirtNumber: 32, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'burnley': [
    { name: 'Oliver Sonne', position: 'RB', age: 25, nationality: 'ペルー', ovr: 73, shirtNumber: 22, preferredFoot: '右', playstyle: 'オーバーラップSB' }
  ],
  'stoke_city': [
    { name: 'Frank Fielding', position: 'GK', age: 38, nationality: 'イングランド', ovr: 65, shirtNumber: 34, preferredFoot: '右', playstyle: '守備的GK' },
    { name: 'Tomás Rigo', position: 'CM', age: 24, nationality: 'スロバキア', ovr: 71, shirtNumber: 18, preferredFoot: '左', playstyle: 'レジスタ' }
  ],
  'nottingham_forest': [
    { name: 'Jair Cunha', position: 'CB', age: 21, nationality: 'ブラジル', ovr: 74, potential: 83, shirtNumber: 23, preferredFoot: '右', playstyle: 'ボール運べるCB' }
  ],

  // === Spain ===
  'real_madrid': [
    { name: 'Yan Diomande', position: 'RW', age: 19, nationality: 'コートジボワール', ovr: 78, shirtNumber: 26, preferredFoot: '右', playstyle: 'ドリブラー' }
  ],
  'atletico_madrid': [
    { name: 'Clément Lenglet', position: 'CB', age: 31, nationality: 'フランス', ovr: 77, shirtNumber: 15, preferredFoot: '左', playstyle: 'ボール運べるCB' },
    { name: 'Gerónimo Spina', position: 'CB', age: 21, nationality: 'アルゼンチン', ovr: 70, shirtNumber: 27, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'villarreal': [
    { name: 'Rubén Gómez', position: 'GK', age: 24, nationality: 'スペイン', ovr: 69, shirtNumber: 13, preferredFoot: '右', playstyle: '守備的GK' },
    { name: 'Alassane Diatta', position: 'CDM', age: 21, nationality: 'セネガル', ovr: 70, shirtNumber: 27, preferredFoot: '右', playstyle: 'ボールウィナー' }
  ],
  'rayo_vallecano': [
    { name: 'Jozhua Vertrouwd', position: 'CB', age: 22, nationality: 'オランダ', ovr: 70, shirtNumber: 22, preferredFoot: '左', playstyle: 'ハードタックラー' }
  ],
  'real_sociedad': [
    { name: 'Iñaki Rupérez', position: 'RB', age: 23, nationality: 'スペイン', ovr: 71, shirtNumber: 30, preferredFoot: '右', playstyle: 'オーバーラップSB' }
  ],
  'sevilla': [
    { name: 'Rafael Romero', position: 'GK', age: 23, nationality: 'スペイン', ovr: 67, shirtNumber: 33, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Matías Árbol', position: 'GK', age: 24, nationality: 'スペイン', ovr: 67, shirtNumber: 31, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'valencia': [
    { name: 'Rubén Iranzo', position: 'RB', age: 23, nationality: 'スペイン', ovr: 70, shirtNumber: 32, preferredFoot: '右', playstyle: 'バランス型SB' }
  ],
  'girona': [
    { name: 'Papa Ba', position: 'CDM', age: 22, nationality: 'セネガル', ovr: 70, shirtNumber: 29, preferredFoot: '右', playstyle: 'アンカーマン' }
  ],
  'mallorca': [
    { name: 'Jan Salas', position: 'CM', age: 21, nationality: 'スペイン', ovr: 69, shirtNumber: 28, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: 'Iliesse Salhi', position: 'LB', age: 19, nationality: 'フランス', ovr: 68, shirtNumber: 31, preferredFoot: '左', playstyle: 'オーバーラップSB' }
  ],
  'alaves': [
    { name: 'Eneko Ortiz', position: 'LB', age: 23, nationality: 'スペイン', ovr: 69, shirtNumber: 30, preferredFoot: '左', playstyle: 'バランス型SB' }
  ],
  'real_zaragoza': [
    { name: 'Ander Herrera', position: 'CM', age: 37, nationality: 'スペイン', ovr: 74, shirtNumber: 21, preferredFoot: '右', playstyle: 'レジスタ' },
    { name: 'Adrián Rodríguez', position: 'GK', age: 25, nationality: 'アルゼンチン', ovr: 68, shirtNumber: 1, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'cartagena': [
    { name: 'Lucho García', position: 'GK', age: 28, nationality: 'コロンビア', ovr: 67, shirtNumber: 1, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Toni Villa', position: 'LW', age: 31, nationality: 'スペイン', ovr: 69, shirtNumber: 11, preferredFoot: '右', playstyle: 'インサイドフォワード' }
  ],
  'cordoba': [
    { name: 'Guilherme Fernandes', position: 'GK', age: 25, nationality: 'ポルトガル', ovr: 68, shirtNumber: 13, preferredFoot: '右', playstyle: 'ビルドアップ型GK' }
  ],
  'las_palmas': [
    { name: 'Viti Rozada', position: 'RB', age: 28, nationality: 'スペイン', ovr: 72, shirtNumber: 23, preferredFoot: '右', playstyle: 'オーバーラップSB' }
  ],
  'deportivo': [
    { name: 'Samu Fernández', position: 'CB', age: 20, nationality: 'スペイン', ovr: 67, shirtNumber: 29, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'racing_santander': [
    { name: 'Diego Fuentes', position: 'CB', age: 22, nationality: 'スペイン', ovr: 68, shirtNumber: 28, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'leganes': [
    { name: 'Carlos Guirao', position: 'CDM', age: 23, nationality: 'スペイン', ovr: 70, shirtNumber: 27, preferredFoot: '右', playstyle: 'アンカーマン' }
  ],
  'espanyol': [
    { name: 'Pol Tristán', position: 'GK', age: 24, nationality: 'スペイン', ovr: 67, shirtNumber: 33, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'levante': [
    { name: 'Roger Brugué', position: 'LW', age: 29, nationality: 'スペイン', ovr: 72, shirtNumber: 19, preferredFoot: '右', playstyle: 'インサイドフォワード', altPositions: ['RW'] }
  ],

  // === Germany ===
  'leverkusen': [
    { name: 'Axel Tape', position: 'CB', age: 19, nationality: 'フランス', ovr: 73, shirtNumber: 4, preferredFoot: '右', playstyle: 'ボール運べるCB' },
    { name: 'Andrea Natali', position: 'CB', age: 18, nationality: 'イタリア', ovr: 70, shirtNumber: 39, preferredFoot: '左', playstyle: 'ボール運べるCB' },
    { name: 'Montrell Culbreath', position: 'RW', age: 19, nationality: 'ドイツ', ovr: 69, shirtNumber: 45, preferredFoot: '右', playstyle: 'ドリブラー' },
    { name: 'Christian Michel Kofane', position: 'ST', age: 20, nationality: 'カメルーン', ovr: 74, shirtNumber: 35, preferredFoot: '右', playstyle: 'ラインブレイカー' },
    { name: 'Alejo Sarco', position: 'ST', age: 20, nationality: 'アルゼンチン', ovr: 72, shirtNumber: 27, preferredFoot: '左', playstyle: 'ポーチャー' }
  ],
  'rb_leipzig': [
    { name: 'Jonathan Norbye', position: 'CB', age: 19, nationality: 'ノルウェー', ovr: 70, shirtNumber: 41, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: 'Samba Konaté', position: 'ST', age: 18, nationality: 'フランス', ovr: 69, shirtNumber: 48, preferredFoot: '右', playstyle: 'ラインブレイカー' },
    { name: 'Brajan Gruda', position: 'RW', age: 22, nationality: 'ドイツ', ovr: 77, potential: 85, shirtNumber: 18, preferredFoot: '左', playstyle: 'ドリブラー', isLoaned: true },
    { name: 'Abdoul Koné', position: 'CB', age: 21, nationality: 'フランス', ovr: 71, shirtNumber: 29, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'frankfurt': [
    { name: 'Oscar Højlund', position: 'CM', age: 21, nationality: 'デンマーク', ovr: 74, shirtNumber: 6, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: 'Love Arrhov', position: 'CM', age: 18, nationality: 'スウェーデン', ovr: 69, potential: 82, shirtNumber: 36, preferredFoot: '右', playstyle: 'チャンスメイカー' },
    { name: 'Noel Aseko', position: 'CDM', age: 20, nationality: 'ドイツ', ovr: 70, potential: 81, shirtNumber: 37, preferredFoot: '右', playstyle: 'ボールウィナー' }
  ],
  'wolfsburg': [
    { name: 'Jakub Zieliński', position: 'GK', age: 18, nationality: 'ポーランド', ovr: 66, potential: 80, shirtNumber: 30, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'stuttgart': [
    { name: 'Anrie Chase', position: 'CB', age: 22, nationality: '日本', ovr: 74, shirtNumber: 45, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'freiburg': [
    { name: 'Maxime Wörner', position: 'CM', age: 21, nationality: 'ドイツ', ovr: 69, shirtNumber: 38, preferredFoot: '右', playstyle: 'ボックストゥボックス' }
  ],
  'koln': [
    { name: 'Anthony Racioppi', position: 'GK', age: 27, nationality: 'スイス', ovr: 72, shirtNumber: 24, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],

  // === Italy ===
  'inter': [
    { name: 'Djed Spence', position: 'RB', age: 26, nationality: 'イングランド', ovr: 77, shirtNumber: 24, preferredFoot: '右', playstyle: 'オーバーラップSB' },
    { name: 'Alessandro Calligaris', position: 'GK', age: 21, nationality: 'イタリア', ovr: 67, shirtNumber: 40, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'roma': [
    { name: 'Giorgio De Marzi', position: 'GK', age: 19, nationality: 'イタリア', ovr: 65, shirtNumber: 70, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'parma': [
    { name: 'Filippo Rinaldi', position: 'GK', age: 23, nationality: 'イタリア', ovr: 69, shirtNumber: 40, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Manuel Moretta', position: 'GK', age: 21, nationality: 'イタリア', ovr: 65, shirtNumber: 34, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'atalanta': [
    { name: 'Marco Sportiello', position: 'GK', age: 34, nationality: 'イタリア', ovr: 74, shirtNumber: 57, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Vanja Vlahović', position: 'ST', age: 22, nationality: 'セルビア', ovr: 72, shirtNumber: 90, preferredFoot: '右', playstyle: 'ポーチャー' }
  ],
  'lazio': [
    { name: 'Edoardo Motta', position: 'GK', age: 21, nationality: 'イタリア', ovr: 68, shirtNumber: 40, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Reda Belahyane', position: 'CDM', age: 22, nationality: 'モロッコ', ovr: 73, shirtNumber: 21, preferredFoot: '右', playstyle: 'レジスタ' }
  ],
  'juventus': [
    { name: 'Lorenzo Palmisani', position: 'GK', age: 22, nationality: 'イタリア', ovr: 71, shirtNumber: 23, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Vasilije Adžić', position: 'CAM', age: 20, nationality: 'モンテネグロ', ovr: 73, shirtNumber: 17, preferredFoot: '右', playstyle: 'チャンスメイカー' }
  ],
  'empoli': [
    { name: 'Samuele Perisan', position: 'GK', age: 28, nationality: 'イタリア', ovr: 71, shirtNumber: 1, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'genoa': [
    { name: 'Benjamin Siegrist', position: 'GK', age: 34, nationality: 'スイス', ovr: 72, shirtNumber: 31, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'palermo': [
    { name: 'Francesco Di Mariano', position: 'RW', age: 30, nationality: 'イタリア', ovr: 71, shirtNumber: 7, preferredFoot: '右', playstyle: 'インサイドフォワード' }
  ],
  'napoli': [
    { name: 'Benoît Badiashile', position: 'CB', age: 25, nationality: 'フランス', ovr: 79, shirtNumber: 5, preferredFoot: '左', playstyle: 'ボール運べるCB' }
  ],
  'bologna': [
    { name: 'Martin Vitík', position: 'CB', age: 23, nationality: 'チェコ', ovr: 77, shirtNumber: 41, preferredFoot: '右', playstyle: 'ハードタックラー' },
    { name: 'Federico Bernardeschi', position: 'RW', age: 32, nationality: 'イタリア', ovr: 76, shirtNumber: 10, preferredFoot: '左', playstyle: 'インサイドフォワード' },
    { name: 'Massimo Pessina', position: 'GK', age: 18, nationality: 'イタリア', ovr: 65, shirtNumber: 25, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'west_brom': [
    { name: 'Tammer Bany', position: 'CAM', age: 23, nationality: 'デンマーク', ovr: 71, shirtNumber: 14, preferredFoot: '右', playstyle: 'チャンスメイカー' }
  ],
  'fiorentina': [
    { name: 'Beto', position: 'ST', age: 28, nationality: 'ギニアビサウ', ovr: 76, shirtNumber: 23, preferredFoot: '右', playstyle: 'ターゲットマン' }
  ],
  'como': [
    { name: 'Trevoh Chalobah', position: 'CB', age: 27, nationality: 'イングランド', ovr: 78, shirtNumber: 99, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'catanzaro': [
    { name: 'Simone Pafundi', position: 'CAM', age: 20, nationality: 'イタリア', ovr: 72, shirtNumber: 20, preferredFoot: '左', playstyle: 'チャンスメイカー' },
    { name: 'Christian Marietta', position: 'GK', age: 24, nationality: 'イタリア', ovr: 66, shirtNumber: 1, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'lecce': [
    { name: 'Tiago Gabriel', position: 'CB', age: 21, nationality: 'ポルトガル', ovr: 71, potential: 80, shirtNumber: 44, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],

  // === France ===
  'lille': [
    { name: 'Thomas Sajous', position: 'GK', age: 20, nationality: 'フランス', ovr: 67, shirtNumber: 40, preferredFoot: '右', playstyle: 'ショットストッパー' }
  ],
  'lyon': [
    { name: 'Téo Barišić', position: 'CB', age: 22, nationality: 'クロアチア', ovr: 70, shirtNumber: 41, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'marseille': [
    { name: 'Jelle Van Neck', position: 'GK', age: 22, nationality: 'ベルギー', ovr: 69, shirtNumber: 40, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Théo Vermot', position: 'GK', age: 29, nationality: 'フランス', ovr: 68, shirtNumber: 92, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'brest': [
    { name: 'Lilian Brasier', position: 'GK', age: 21, nationality: 'フランス', ovr: 67, shirtNumber: 40, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'reims': [
    { name: 'Patrick Zabi', position: 'CM', age: 20, nationality: 'コートジボワール', ovr: 70, shirtNumber: 24, preferredFoot: '右', playstyle: 'ボックストゥボックス' },
    { name: 'Tidyane Diallo', position: 'RW', age: 20, nationality: 'フランス', ovr: 69, shirtNumber: 29, preferredFoot: '右', playstyle: 'ドリブラー' }
  ],
  'auxerre': [
    { name: 'Telli Siwe', position: 'CB', age: 21, nationality: 'フランス', ovr: 69, shirtNumber: 27, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'montpellier': [
    { name: 'Joris Chotard', position: 'CDM', age: 24, nationality: 'フランス', ovr: 75, shirtNumber: 13, preferredFoot: '右', playstyle: 'ボールウィナー' }
  ],
  'lens': [
    { name: 'Ismaëlo Ganiou', position: 'CB', age: 21, nationality: 'ブルキナファソ', ovr: 71, shirtNumber: 25, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'metz': [
    { name: 'Jonathan Fischer', position: 'GK', age: 25, nationality: 'デンマーク', ovr: 72, shirtNumber: 1, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Bouna Sarr', position: 'RB', age: 34, nationality: 'セネガル', ovr: 71, shirtNumber: 20, preferredFoot: '右', playstyle: 'オーバーラップSB' },
    { name: 'Habib Diallo', position: 'ST', age: 31, nationality: 'セネガル', ovr: 75, shirtNumber: 9, preferredFoot: '右', playstyle: 'ポーチャー' }
  ],
  'rodez': [
    { name: 'Quentin Braat', position: 'GK', age: 29, nationality: 'フランス', ovr: 70, shirtNumber: 1, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Octave Joly', position: 'CM', age: 23, nationality: 'フランス', ovr: 67, shirtNumber: 18, preferredFoot: '右', playstyle: 'ボックストゥボックス' }
  ],
  'rennes': [
    { name: 'Brice Samba', position: 'GK', age: 32, nationality: 'フランス', ovr: 79, shirtNumber: 30, preferredFoot: '左', playstyle: 'ショットストッパー' },
    { name: 'Abdelhamid Aït Boudlal', position: 'CB', age: 20, nationality: 'モロッコ', ovr: 70, potential: 82, shirtNumber: 48, preferredFoot: '右', playstyle: 'ボール運べるCB' }
  ],
  'strasbourg': [
    { name: 'Mateo Del Blanco', position: 'LB', age: 22, nationality: 'アルゼンチン', ovr: 72, shirtNumber: 23, preferredFoot: '左', playstyle: 'オーバーラップSB' },
    { name: 'Demba Diop', position: 'CM', age: 20, nationality: 'セネガル', ovr: 71, shirtNumber: 28, preferredFoot: '右', playstyle: 'ボックストゥボックス' }
  ],

  // === Turkey, Portugal, Netherlands, Belgium ===
  'trabzonspor': [
    { name: 'Ahmet Yıldırım', position: 'GK', age: 20, nationality: 'トルコ', ovr: 66, shirtNumber: 54, preferredFoot: '右', playstyle: '守備的GK' }
  ],
  'galatasaray': [
    { name: 'Arda Ünyay', position: 'CB', age: 19, nationality: 'トルコ', ovr: 68, shirtNumber: 91, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'sporting_cp': [
    { name: 'Diego Callai', position: 'GK', age: 22, nationality: 'ブラジル', ovr: 70, shirtNumber: 41, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Eduardo Quaresma', position: 'CB', age: 24, nationality: 'ポルトガル', ovr: 76, shirtNumber: 72, preferredFoot: '右', playstyle: 'ボール運べるCB' }
  ],
  'sl_benfica': [
    { name: 'Samuel Soares', position: 'GK', age: 24, nationality: 'ポルトガル', ovr: 74, shirtNumber: 24, preferredFoot: '右', playstyle: 'ビルドアップ型GK' }
  ],
  'feyenoord': [
    { name: 'Jeyland Mitchell', position: 'CB', age: 21, nationality: 'コスタリカ', ovr: 73, shirtNumber: 20, preferredFoot: '右', playstyle: 'ハードタックラー' }
  ],
  'az_alkmaar': [
    { name: 'Elijah Dijkstra', position: 'RB', age: 20, nationality: 'オランダ', ovr: 70, shirtNumber: 30, preferredFoot: '右', playstyle: 'オーバーラップSB' }
  ],
  'nec_nijmegen': [
    { name: 'Dirk Proper', position: 'CM', age: 24, nationality: 'オランダ', ovr: 73, shirtNumber: 71, preferredFoot: '右', playstyle: 'レジスタ' }
  ],
  'club_brugge': [
    { name: 'Shandre Campbell', position: 'RW', age: 21, nationality: '南アフリカ', ovr: 72, shirtNumber: 37, preferredFoot: '左', playstyle: 'インサイドフォワード' }
  ],
  'union_sg': [
    { name: 'Guilherme Smith', position: 'LW', age: 23, nationality: 'ブラジル', ovr: 71, shirtNumber: 29, preferredFoot: '右', playstyle: 'ドリブラー' }
  ],
  'krc_genk': [
    { name: 'Tobias Lawal', position: 'GK', age: 26, nationality: 'オーストリア', ovr: 74, shirtNumber: 1, preferredFoot: '右', playstyle: 'ショットストッパー' },
    { name: 'Robin Mirisola', position: 'ST', age: 20, nationality: 'ベルギー', ovr: 70, shirtNumber: 31, preferredFoot: '右', playstyle: 'ポーチャー' },
    { name: '吉永 夢希', position: 'LB', age: 20, nationality: '日本', ovr: 68, shirtNumber: 34, preferredFoot: '左', playstyle: 'オーバーラップSB' }
  ],
  'kaa_gent': [
    { name: 'Leonardo Lopes', position: 'CM', age: 27, nationality: 'ポルトガル', ovr: 72, shirtNumber: 16, preferredFoot: '右', playstyle: 'ボックストゥボックス' }
  ],
  'royal_antwerp': [
    { name: 'Youssef Hamdaoui', position: 'CAM', age: 18, nationality: 'ベルギー', ovr: 67, shirtNumber: 46, preferredFoot: '右', playstyle: 'チャンスメイカー' }
  ],
  'sint_truiden': [
    { name: '山本 理仁', position: 'CM', age: 24, nationality: '日本', ovr: 73, shirtNumber: 6, preferredFoot: '左', playstyle: 'レジスタ' }
  ],
  'kv_kortrijk': [
    { name: 'Lennart Mertens', position: 'ST', age: 34, nationality: 'ベルギー', ovr: 69, shirtNumber: 19, preferredFoot: '右', playstyle: 'ターゲットマン' }
  ]
};

/**
 * Applies verified 2026/27 duplicate cleanups, confirmed transfers, confirmed loans,
 * confirmed departures outside the 17 leagues, and real 2026/27 reserve/GK additions
 * directly onto the master registry before UI & save migration consume it.
 */
export function applyVerified2026_27RosterUpdates(
  registry: Record<string, Player>,
  clubsMap: Map<string, Club>
): void {
  const rebuildTokenIndex = () => {
    const tokenToIds = new Map<string, string[]>();
    Object.values(registry).forEach(p => {
      extractNameMatchTokens(p.name).forEach(tok => {
        const list = tokenToIds.get(tok) || [];
        list.push(p.id);
        tokenToIds.set(tok, list);
      });
    });
    return tokenToIds;
  };

  const removePlayer = (id: string) => {
    if (registry[id]) {
      delete registry[id];
    }
  };

  EXTERNAL_SEARCHABLE_CLUBS.forEach(ec => {
    if (!clubsMap.has(ec.id)) {
      clubsMap.set(ec.id, { ...ec, playerIds: [] });
    }
  });
  const groupBClubIds = new Set([
    ...GROUP_B_TOURNAMENT_CLUBS.map(c => c.id),
    ...EXTERNAL_SEARCHABLE_CLUBS.map(c => c.id)
  ]);

  const movePlayer = (
    id: string,
    targetClubId: string,
    updates?: Partial<Pick<Player, 'name' | 'shirtNumber' | 'isLoaned' | 'loanFromClubId' | 'parentClubId' | 'loanClubId' | 'loanStartDate' | 'loanEndDate' | 'preferredFoot' | 'ovr' | 'potential' | 'age' | 'position' | 'playstyle' | 'nationality' | 'gk' | 'defending' | 'pace' | 'birthDate' | 'altPositions' | 'secondaryPositions' | 'positionProficiency' | 'isType2Registered' | 'isType2' | 'type2HighSchool' | 'isSpecialDesignated' | 'specialDesignatedUniversity' | 'contractYears' | 'buyOptionFee' | 'loanOptionBuyFee'>>
  ) => {
    const p = registry[id];
    if (!p || (targetClubId !== 'free_agent' && !clubsMap.has(targetClubId) && !groupBClubIds.has(targetClubId))) return;
    const merged: Player = {
      ...p,
      ...updates,
      clubId: targetClubId,
      currentClubId: targetClubId,
      isVerified: true,
      verificationStatus: 'verified'
    };
    if (targetClubId === 'free_agent') {
      merged.contractYears = 0;
      merged.isLoaned = false;
      merged.loanFromClubId = undefined;
      merged.parentClubId = undefined;
    }
    if (updates?.altPositions || updates?.position) {
      merged.positionProficiency = calculatePlayerPositionProficiency(merged);
    }
    registry[id] = merged;
  };

  let lazyTokenSet: Set<string> | null = null;
  const getOrBuildTokenSet = (): Set<string> => {
    if (lazyTokenSet) return lazyTokenSet;
    const set = new Set<string>();
    for (const existing of Object.values(registry)) {
      for (const t of extractNameMatchTokens(existing.name)) {
        set.add(t);
      }
    }
    lazyTokenSet = set;
    return set;
  };

  const addVerifiedIfAbsent = (clubId: string, seed: ReserveSeed, tag: string) => {
    const club = clubsMap.get(clubId);
    if (!club) return;

    const tokenSet = getOrBuildTokenSet();
    const candidateTokens = extractNameMatchTokens(seed.name);
    if (candidateTokens.some(t => tokenSet.has(t))) {
      return; // Already present in registry; never clone
    }

    const safeSlug = normalizePlayerNameKey(seed.name).slice(0, 12) || 'p';
    let pId = `${clubId}_v26_${tag}_${safeSlug}`;
    let counter = 1;
    while (registry[pId]) {
      counter++;
      pId = `${clubId}_v26_${tag}_${safeSlug}_${counter}`;
    }

    const isJapan = club.country === '日本';
    const tierMult = isJapan
      ? (seed.ovr >= 74 ? 2200000 : seed.ovr >= 69 ? 900000 : 400000)
      : (seed.ovr >= 82 ? 45000000 : seed.ovr >= 76 ? 16000000 : 4000000);
    const wageMult = isJapan
      ? (seed.ovr >= 74 ? 28000 : seed.ovr >= 69 ? 15000 : 7500)
      : (seed.ovr >= 82 ? 140000 : seed.ovr >= 76 ? 55000 : 18000);

    const potential = seed.potential ?? (
      seed.age <= 21
        ? Math.min(92, seed.ovr + 7)
        : seed.age <= 25
          ? Math.min(90, seed.ovr + 3)
          : seed.ovr
    );

    const player = makeRealPlayer(
      pId,
      seed.name,
      clubId,
      seed.position,
      seed.age,
      seed.nationality,
      seed.ovr,
      potential,
      tierMult,
      wageMult,
      seed.shirtNumber,
      seed.preferredFoot || '右',
      normalizePlayStyle(seed.playstyle, seed.position),
      seed.altPositions
    );

    if (seed.birthDate) {
      player.birthDate = seed.birthDate;
    }
    if (seed.altPositions && seed.altPositions.length > 0) {
      player.altPositions = seed.altPositions;
      player.secondaryPositions = seed.altPositions;
      player.positionProficiency = calculatePlayerPositionProficiency(player);
    }
    if (seed.isSpecialDesignated) {
      player.isSpecialDesignated = true;
      player.specialDesignatedUniversity = seed.specialDesignatedUniversity;
      player.isType2Registered = false;
      player.isType2 = false;
      player.type2HighSchool = undefined;
    } else if (seed.isType2Registered) {
      player.isType2Registered = true;
      player.isType2 = true;
      player.type2HighSchool = seed.type2HighSchool;
      player.isSpecialDesignated = false;
    }
    player.isVerified = true;
    player.verificationStatus = 'verified';
    if (seed.isLoaned) {
      player.isLoaned = true;
    }
    registry[pId] = player;
    if (lazyTokenSet) {
      for (const t of candidateTokens) {
        lazyTokenSet.add(t);
      }
    }
  };

  // ============================================================================
  // STEP 1: Eliminate All Remaining Cross-Club & Variant Duplicate Registrations
  // ============================================================================
  removePlayer('tokushima-vortis_j26_1_'); // Duplicate spelling エルシンホ (keep JP_TOK_02 エウシーニョ)
  removePlayer('reims_junya_ito'); // Moved from Reims to KRC Genk
  if (registry['krc_genk_new26_17_junyaito']) {
    registry['krc_genk_new26_17_junyaito'].name = '伊東 純也 (Junya Ito)';
  }
  removePlayer('oh_leuven_new26_27_jolschingt'); // Moved to Venezia (keep venezia_ita26_8_joelsching)
  removePlayer('sint_truiden_new26_23_hiirokomor'); // Keep JP_JEF_12 -> moved to urawa-reds below

  // Resolve all 27 J-League cross-club duplicate pairs cleanly to verified 2026 club
  removePlayer('vanraure-hachinohe_j26_5_'); // 加藤 慎太郎 -> JP_J3_SAG_02 @ sc-sagamihara
  removePlayer('vanraure-hachinohe_j26_14_'); // 柴田 壮介 -> JP_IWK_08 @ iwaki-fc
  removePlayer('vanraure-hachinohe_j26_22_'); // 安藤 翼 -> move JP_J3_MAT_04 to sc-sagamihara
  movePlayer('JP_J3_MAT_04', 'sc-sagamihara', { shirtNumber: 17 });
  removePlayer('vanraure-hachinohe_j26_23_'); // 石田 侑資 -> move JP_IWK_03 to kyoto-sanga
  movePlayer('JP_IWK_03', 'kyoto-sanga', { shirtNumber: 25 });
  removePlayer('azul-claro-numazu_j26_4_'); // 安在 達弥 -> JP_J3_FUK_06 @ fukushima-united
  removePlayer('azul-claro-numazu_j26_17_'); // 遠藤 凌 -> move JP_J1_000442 to iwaki-fc
  movePlayer('JP_J1_000442', 'iwaki-fc', { shirtNumber: 24 });
  removePlayer('azul-claro-numazu_j26_25_'); // 前田 椋介 -> move JP_MTO_06 to albirex-niigata
  movePlayer('JP_MTO_06', 'albirex-niigata', { shirtNumber: 14 });
  removePlayer('albirex-niigata_j26_1_'); // 矢村 健 -> move JP_FJD_03 to jef-united-chiba
  movePlayer('JP_FJD_03', 'jef-united-chiba', { shirtNumber: 29 });
  removePlayer('JP_VOR_05'); // 橋本 健人 -> move yokohama-fc_j26_1_ to fc-tokyo
  movePlayer('yokohama-fc_j26_1_', 'fc-tokyo', { shirtNumber: 42 });
  removePlayer('montedio-yamagata_j26_6_'); // 小野 雅史 -> JP_J1_000237_N @ nagoya-grampus
  removePlayer('JP_OKA_03'); // 堀田 大暉 -> vegalta-sendai_j26_1_ @ vegalta-sendai
  removePlayer('iwaki-fc_j26_3_'); // 照山 颯人 -> keep JP_VNG_22 at parent club v-varen-nagasaki
  removePlayer('iwaki-fc_j26_14_'); // 家泉 怜依 -> move JP_SAP_06 to mito-hollyhock
  movePlayer('JP_SAP_06', 'mito-hollyhock', { shirtNumber: 3 });
  removePlayer('oita-trinita_j26_14_'); // 池田 廉 -> JP_J3_RYU_05 @ fc-ryukyu
  removePlayer('omiya-ardija_j26_11_'); // 和田 拓也 -> move JP_J1_000429 to ventforet-kofu
  movePlayer('JP_J1_000429', 'ventforet-kofu', { shirtNumber: 21 });
  removePlayer('J3_SAG_05'); // 加藤 潤也 -> fc-imabari_j26_4_ @ fc-imabari
  removePlayer('fc-gifu_j26_8_'); // 成瀬 竣平 -> 南葛SC (outside J1-J3)
  removePlayer('JP_J1_000244_N');
  removePlayer('fc-gifu_j26_9_'); // 荒木 駿太 -> move JP_J1_000056 to vegalta-sendai
  movePlayer('JP_J1_000056', 'vegalta-sendai', { shirtNumber: 47 });
  removePlayer('fc-gifu_j26_16_'); // 新井 泰貴 -> move JP_FUJ_12 to albirex-niigata
  movePlayer('JP_FUJ_12', 'albirex-niigata', { shirtNumber: 22 });
  removePlayer('nara-club_j26_13_'); // 神垣 陸 -> J3_GUN_08 @ thespa-gunma
  removePlayer('gainare-tottori_j26_18_'); // 長井 一真 -> move JP_MTO_07 to blaublitz-akita
  movePlayer('JP_MTO_07', 'blaublitz-akita', { shirtNumber: 6 });
  removePlayer('kamatamare-sanuki_j26_6_'); // 長谷川 隼 -> JP_J3_NAG_03 @ ac-nagano-parceiro
  removePlayer('kamatamare-sanuki_j26_9_'); // 吉田 源太郎 -> JP_J3_OSA_04 @ fc-osaka (loan)
  movePlayer('JP_J3_OSA_04', 'fc-osaka', { shirtNumber: 11, isLoaned: true });
  removePlayer('kamatamare-sanuki_j26_10_'); // 川西 翔太 -> J3_NAR_04 @ nara-club
  removePlayer('fc-ryukyu_j26_4_'); // 白井 陽斗 -> move JP_VNG_29 to consadole-sapporo
  movePlayer('JP_VNG_29', 'consadole-sapporo', { shirtNumber: 71 });
  removePlayer('fc-ryukyu_j26_10_'); // 猪瀬 康介 -> move J3_SAG_02 to kochi-united
  movePlayer('J3_SAG_02', 'kochi-united', { shirtNumber: 17 });
  removePlayer('fc-osaka_j26_7_'); // Duplicate 日髙 慶太 / 日高 慶太 (keep reilac-shiga_jtop26_3_2)
  removePlayer('wolves_gk_backup_26_danbentl'); // Duplicate Dan Bentley / Daniel Bentley (keep wolves_eur26_2_danielbent)

  // Position & Profile Correction: 高山 汐生 -> 髙山 汐生 (GK @ Vissel Kobe)
  if (registry['JP_J1_000021_K']) {
    registry['JP_J1_000021_K'] = {
      ...registry['JP_J1_000021_K'],
      name: '髙山 汐生',
      clubId: 'vissel-kobe',
      currentClubId: 'vissel-kobe',
      position: 'GK',
      altPositions: [],
      ovr: 68,
      exactOvr: 68.0,
      gk: 69,
      defending: 34,
      shirtNumber: 39,
      playstyle: '守備的GK',
      isVerified: true,
      verificationStatus: 'verified'
    };
  }

  // ============================================================================
  // STEP 2: Confirmed 2026/27 Departures Outside the 17 Playable Leagues
  // ============================================================================
  removePlayer('liv_nunez'); // Darwin Núñez -> Saudi Pro League
  removePlayer('rennes_fra26_11_kyogofuruh'); // Kyogo Furuhashi -> LA Galaxy (MLS)
  removePlayer('gal_muslera'); // Fernando Muslera -> Estudiantes
  removePlayer('arsenal_gk_backup_1_neto'); // Neto -> Botafogo
  removePlayer('parma_14_leandrochi'); // Leandro Chichizola -> Spezia
  removePlayer('roma_eur26_2_mathewryan'); // Mathew Ryan departed Roma
  removePlayer('man_city_eng26_1_scottcarso'); // Scott Carson retired
  removePlayer('JP_J1_000270_A'); // シャハブ・ザヘディ -> Johor DT
  removePlayer('JP_J1_000248'); // シャハブ・ザヘディ (duplicate entry)
  removePlayer('JP_J1_000262_A'); // 奈良 竜樹 -> Macarthur FC
  removePlayer('JP_J1_000242'); // 奈良 竜樹 (duplicate entry)
  removePlayer('JP_J1_000286_A'); // ナッシム・ベン・カリファ -> departed
  movePlayer('JP_J1_000273_A', 'euro_slovan_bratislava', { shirtNumber: 14, name: '松岡 大起 (Daiki Matsuoka)' }); // 松岡 大起 -> Slovan Bratislava (kept searchable)
  removePlayer('JP_J1_000246'); // 松岡 大起 (duplicate entry)
  removePlayer('JP_J1_000264_A'); // ドウグラス・グローリ -> departed
  removePlayer('JP_000064'); // 濃野 公人 -> DC United
  removePlayer('JP_J1_000064'); // 濃野 公人 (duplicate entry)
  removePlayer('JP_000010'); // 宮代 大聖 -> Las Palmas
  removePlayer('JP_J1_000010'); // 宮代 大聖 (duplicate entry)
  removePlayer('JP_000104'); // サミュエル・グスタフソン -> departed
  removePlayer('JP_J1_000304_U'); // サミュエル・グスタフソン (duplicate entry)
  removePlayer('aston_villa_10_olliewatki'); // Ollie Watkins -> Saudi Pro League
  removePlayer('atletico_madrid_9_antoinegri'); // Antoine Griezmann -> MLS Orlando
  removePlayer('slb_dimaria'); // Ángel Di María -> Rosario Central
  removePlayer('clu_mignolet'); // Simon Mignolet -> retired
  removePlayer('bar_lewandowski'); // Robert Lewandowski -> Chicago Fire (MLS)
  removePlayer('napoli_ita26_1_juanjesus'); // Juan Jesus -> departed Napoli ahead of 2026/27

  // ============================================================================
  // STEP 3: Verified 2026/27 Summer & Nov 2026 Transfers Across All 17 Leagues
  // ============================================================================
  // --- Premier League & Championship ---
  movePlayer('scp_gyokeres', 'arsenal', { shirtNumber: 14, ovr: 86 });
  movePlayer('rso_zubimendi', 'arsenal', { shirtNumber: 36, ovr: 84 });
  movePlayer('che_madueke', 'arsenal', { shirtNumber: 20, ovr: 81 });
  movePlayer('bou_kepa', 'arsenal', { shirtNumber: 13, ovr: 80 });
  movePlayer('leeds_united_eng26_1_illanmesli', 'arsenal', { shirtNumber: 31, ovr: 77 });
  movePlayer('aston_villa_2_ezrikonsa', 'arsenal', { shirtNumber: 4, ovr: 82 });
  movePlayer('lev_hincapie', 'arsenal', { shirtNumber: 5, ovr: 82 });
  movePlayer('club_brugge_new26_16_christostz', 'arsenal', { shirtNumber: 19, ovr: 78 });
  movePlayer('newcastle_6_brunoguima', 'arsenal', { shirtNumber: 39, ovr: 86 });
  movePlayer('arsenal_eng26_3_ethannwane', 'dortmund', { shirtNumber: 10, ovr: 77, isLoaned: true });
  movePlayer('arsenal_takehiro_tomiyasu', 'crystal_palace', { shirtNumber: 18, ovr: 81 });

  movePlayer('lev_wirtz', 'liverpool', { shirtNumber: 7, ovr: 90 });
  movePlayer('newcastle_10_alexanderi', 'liverpool', { shirtNumber: 9, ovr: 88 });
  movePlayer('bou_kerkez', 'liverpool', { shirtNumber: 6, ovr: 82 });
  movePlayer('lev_frimpong', 'liverpool', { shirtNumber: 30, ovr: 84 });
  movePlayer('valencia_eur26_1_giorgimama', 'liverpool', { shirtNumber: 25, ovr: 84 });
  movePlayer('psg_barcola', 'liverpool', { shirtNumber: 29, ovr: 84 });
  movePlayer('bar_araujo', 'liverpool', { shirtNumber: 4, ovr: 86, isLoaned: true });
  movePlayer('liverpool_gk_backup_5_caoimhnk', 'brentford', { shirtNumber: 1, ovr: 81 });

  movePlayer('psg_donnarumma', 'man_city', { shirtNumber: 1, ovr: 89 });
  movePlayer('lyo_cherki', 'man_city', { shirtNumber: 10, ovr: 83 });
  movePlayer('chelsea_gk_backup_12_marcusbe', 'man_city', { shirtNumber: 13, ovr: 72 });
  movePlayer('marseille_1_gernimorul', 'man_city', { shirtNumber: 18, ovr: 79 });
  movePlayer('che_enzo', 'man_city', { shirtNumber: 8, ovr: 84 });

  movePlayer('aston_villa_1_emilianoma', 'chelsea', { shirtNumber: 1, ovr: 87 });
  movePlayer('krc_genk_new26_1_mikepender', 'chelsea', { shirtNumber: 39, ovr: 76 });
  movePlayer('bha_pedro', 'chelsea', { shirtNumber: 20, ovr: 82 });
  movePlayer('aston_villa_11_morganroge', 'chelsea', { shirtNumber: 27, ovr: 80 });
  removePlayer('che_felix'); // Departed Chelsea
  removePlayer('che_sancho'); // Departed Chelsea
  movePlayer('chelsea_eng26_5_carneychuk', 'dortmund', { shirtNumber: 17 });
  movePlayer('chelsea_eng26_4_cesarecasa', 'torino', { shirtNumber: 22 });
  if (registry['che_palmer']) {
    registry['che_palmer'] = {
      ...registry['che_palmer'],
      shirtNumber: 10
    };
  }
  if (
    clubsMap.has('chelsea') &&
    !Object.values(registry).some(p => normalizePlayerNameKey(p.name).includes('estevao'))
  ) {
    const estevaoBase = makeRealPlayer(
      'chelsea_v26_estevao',
      'Estêvão Willian',
      'chelsea',
      'RW',
      19,
      'ブラジル',
      81,
      92,
      48000000,
      95000,
      41,
      '左',
      '俊足ドリブラー',
      ['CAM', 'LW']
    );
    estevaoBase.birthDate = '2007-04-24';
    estevaoBase.age = 19;
    estevaoBase.ovr = 81;
    estevaoBase.exactOvr = 81;
    estevaoBase.potential = 92;
    estevaoBase.isVerified = true;
    estevaoBase.verificationStatus = 'verified';
    estevaoBase.positionProficiency = calculatePlayerPositionProficiency(estevaoBase);
    registry[estevaoBase.id] = recalculateDynamicMarketValue(
      syncPlayerGkAttributes(initializePlayerSkills(estevaoBase)),
      '2026-07-01',
      '2026/27公式登録'
    );
  }

  // --- Manchester United 2026/27 Official Audit & Marcus Rashford Return ---
  movePlayer('royal_antwerp_new26_1_sennelamme', 'man_united', { shirtNumber: 1, ovr: 81 });
  movePlayer('man_united_4_diogodalot', 'man_united', { shirtNumber: 2, ovr: 82 });
  movePlayer('man_united_15_noussairma', 'man_united', { shirtNumber: 3, ovr: 81 });
  movePlayer('man_united_2_matthijsde', 'man_united', { shirtNumber: 4, ovr: 85 });
  movePlayer('man_united_16_harrymagui', 'man_united', { shirtNumber: 5, ovr: 80 });
  movePlayer('man_united_3_lisandroma', 'man_united', { shirtNumber: 6, ovr: 84 });
  addVerifiedIfAbsent('man_united', {
    name: 'Mason Mount',
    position: 'CAM',
    age: 27,
    birthDate: '1999-01-10',
    nationality: 'イングランド',
    ovr: 80,
    potential: 82,
    shirtNumber: 7,
    preferredFoot: '右',
    playstyle: 'チャンスメイカー',
    altPositions: ['CM', 'LW']
  }, 'mount');
  movePlayer('man_united_11_marcusrash', 'man_united', {
    position: 'LW',
    altPositions: ['ST'],
    secondaryPositions: ['ST'],
    shirtNumber: 9,
    ovr: 83,
    potential: 85,
    age: 28,
    birthDate: '1997-10-31',
    isLoaned: false,
    loanFromClubId: undefined,
    parentClubId: undefined,
    loanClubId: undefined,
    loanStartDate: undefined,
    loanEndDate: undefined,
    playstyle: '俊足ドリブラー'
  });
  movePlayer('wolves_eur26_13_matheuscun', 'man_united', { shirtNumber: 10, ovr: 83 });
  movePlayer('leeds_united_eng26_2_karldarlow', 'man_united', { shirtNumber: 12, ovr: 72 });
  movePlayer('lecce_ita26_10_patrickdor', 'man_united', {
    shirtNumber: 13,
    ovr: 79,
    potential: 86,
    position: 'LB',
    altPositions: ['LWB', 'LW', 'LM'],
    secondaryPositions: ['LWB', 'LW', 'LM']
  });
  movePlayer('strasbourg_fra26_13_andreysant', 'man_united', { shirtNumber: 17, ovr: 79 });
  movePlayer('aston_villa_7_youritiele', 'man_united', { shirtNumber: 18, ovr: 82 });
  movePlayer('brentford_eur26_13_bryanmbeum', 'man_united', { shirtNumber: 19, ovr: 83 });
  movePlayer('bha_baleba', 'man_united', { shirtNumber: 20, ovr: 82 });
  movePlayer('arsenal_eng26_4_aydenheave', 'man_united', {
    shirtNumber: 26,
    ovr: 73,
    potential: 84,
    position: 'CB',
    altPositions: ['LB'],
    secondaryPositions: ['LB']
  });
  movePlayer('rb_leipzig_11_benjaminek', 'man_united', { shirtNumber: 30, ovr: 83 });
  removePlayer('man_united_14_casemiro'); // Casemiro -> Inter Miami (MLS)
  movePlayer('man_united_1_andronana', 'trabzonspor', {
    shirtNumber: 24,
    ovr: 82,
    isLoaned: true,
    loanFromClubId: 'man_united',
    parentClubId: 'man_united'
  });
  movePlayer('man_united_eng26_1_altaybaynd', 'celta_vigo', {
    shirtNumber: 25,
    ovr: 77,
    isLoaned: true,
    loanFromClubId: 'man_united',
    parentClubId: 'man_united'
  });

  movePlayer('parma_zion_suzuki', 'aston_villa', { shirtNumber: 1, ovr: 81 });
  movePlayer('brest_fra26_1_marcobizot', 'aston_villa', { shirtNumber: 40, ovr: 78 });
  movePlayer('che_jackson', 'aston_villa', { shirtNumber: 15, ovr: 80 });
  movePlayer('man_united_9_alejandrog', 'aston_villa', { shirtNumber: 17, ovr: 81, isLoaned: true });
  movePlayer('atalanta_eur26_7_matteorugg', 'aston_villa', { shirtNumber: 3, ovr: 78 });
  movePlayer('bayern_ger26_5_leongoretz', 'aston_villa', { shirtNumber: 8, ovr: 82 });
  movePlayer('southampton_eur26_6_taylorharw', 'aston_villa', { shirtNumber: 5, ovr: 76 });
  movePlayer('psg_fra26_11_ibrahimmba', 'aston_villa', { shirtNumber: 29, ovr: 74 });
  movePlayer('wolves_eur26_10_joogomes', 'aston_villa', { shirtNumber: 6, ovr: 80 });

  movePlayer('west_ham_9_mohammedku', 'tottenham', { shirtNumber: 20, ovr: 83 });
  movePlayer('newcastle_gk_backup_13_martindb', 'tottenham', { shirtNumber: 39, ovr: 77 });

  movePlayer('bournemouth_gk_backup_21_marktrav', 'everton', { shirtNumber: 12, ovr: 74 });
  movePlayer('wolves_eng26_1_tomking', 'everton', { shirtNumber: 31, ovr: 68 });
  movePlayer('villarreal_eur26_16_thiernobar', 'everton', { shirtNumber: 11, ovr: 78 });
  movePlayer('southampton_eur26_12_tylerdibli', 'everton', { shirtNumber: 20, ovr: 77 });
  movePlayer('mci_grealish', 'everton', { shirtNumber: 10, ovr: 81, isLoaned: true });
  movePlayer('brentford_eur26_8_christiann', 'everton', { shirtNumber: 6, ovr: 78 });
  movePlayer('lyon_fra26_3_ainsleymai', 'everton', { shirtNumber: 15, ovr: 76 });

  movePlayer('scp_morita', 'hull_city', { shirtNumber: 5, ovr: 79, name: '守田 英正 (Hidemasa Morita)' });
  movePlayer('bayern_gk_backup_45_danielpe', 'southampton', { shirtNumber: 1, ovr: 75 });

  // --- LaLiga & Segunda ---
  movePlayer('liv_trent', 'real_madrid', { shirtNumber: 12, ovr: 87 });
  movePlayer('bou_huijsen', 'real_madrid', { shirtNumber: 24, ovr: 83 });
  movePlayer('sl_benfica_new26_7_lvarocarre', 'real_madrid', { shirtNumber: 18, ovr: 82 });
  movePlayer('mci_silva', 'real_madrid', { shirtNumber: 20, ovr: 87 });
  movePlayer('che_cucurella', 'real_madrid', { shirtNumber: 30, ovr: 82 });
  movePlayer('liv_konate', 'real_madrid', { shirtNumber: 4, ovr: 84 });
  movePlayer('int_dumfries', 'real_madrid', { shirtNumber: 25, ovr: 83 });
  movePlayer('real_madrid_esp26_3_frangarca', 'real_betis', { ovr: 78 });
  movePlayer('real_madrid_esp26_6_daniceball', 'real_betis', { ovr: 79 });
  movePlayer('real_madrid_esp26_10_ralasencio', 'real_madrid', { shirtNumber: 2, ovr: 79, potential: 85 });
  movePlayer('levante_esp26_19_carlosesp', 'real_madrid', {
    shirtNumber: 19,
    position: 'ST',
    age: 21,
    birthDate: '2005-07-24',
    ovr: 76,
    potential: 85,
    playstyle: 'ターゲットマン',
    altPositions: ['CF'],
    secondaryPositions: ['CF']
  });

  // --- FC Barcelona 2026/27 Verified Squad Rebuild & Cleanup ---
  removePlayer('bar_inigo'); // Iñigo Martínez departed
  movePlayer('bar_casado', 'deportivo', {
    shirtNumber: 26,
    ovr: 79,
    isLoaned: true,
    loanFromClubId: 'barcelona',
    parentClubId: 'barcelona'
  });
  movePlayer('barcelona_esp26_1_iakipea', 'euro_panathinaikos', { shirtNumber: 13, ovr: 76 });
  movePlayer('barcelona_esp26_3_hctorfort', 'real_sociedad', { shirtNumber: 22, ovr: 74 });
  movePlayer('barcelona_esp26_8_pablotorre', 'mallorca', { shirtNumber: 15, ovr: 75 });
  movePlayer('barcelona_esp26_9_pauvctor', 'sc_braga', { shirtNumber: 7, ovr: 74 });
  movePlayer('barcelona_esp26_5_sergidomng', 'euro_dinamo_zagreb', { shirtNumber: 4, ovr: 72 });

  movePlayer('espanyol_esp26_1_joangarca', 'barcelona', { shirtNumber: 1, ovr: 84 });
  addVerifiedIfAbsent('barcelona', {
    name: 'João Cancelo',
    position: 'RB',
    age: 32,
    birthDate: '1994-05-27',
    nationality: 'ポルトガル',
    ovr: 83,
    potential: 83,
    shirtNumber: 2,
    preferredFoot: '右',
    playstyle: '攻撃的SB',
    altPositions: ['LB', 'RWB', 'LWB']
  }, 'cancelo');
  addVerifiedIfAbsent('barcelona', {
    name: 'Brian Fariñas',
    position: 'CM',
    age: 20,
    birthDate: '2006-02-09',
    nationality: 'スペイン',
    ovr: 72,
    potential: 83,
    shirtNumber: 4,
    preferredFoot: '右',
    playstyle: 'ボックストゥボックス',
    altPositions: ['CDM', 'CAM']
  }, 'farinas');
  movePlayer('bar_cubarsi', 'barcelona', { shirtNumber: 5, ovr: 84 });
  movePlayer('bar_fermin', 'barcelona', { shirtNumber: 7, ovr: 82 });
  movePlayer('ars_jesus', 'barcelona', { shirtNumber: 9, ovr: 82 });
  movePlayer('bar_yamal', 'barcelona', { shirtNumber: 10, ovr: 89 });
  addVerifiedIfAbsent('barcelona', {
    name: 'Xavi Espart',
    position: 'RB',
    age: 19,
    birthDate: '2007-05-21',
    nationality: 'スペイン',
    ovr: 72,
    potential: 84,
    shirtNumber: 12,
    preferredFoot: '右',
    playstyle: '攻撃的SB',
    altPositions: ['LB', 'CDM']
  }, 'espart');
  movePlayer('barcelona_gk_backup_33_wojciech', 'barcelona', { shirtNumber: 13, ovr: 80 });
  addVerifiedIfAbsent('barcelona', {
    name: 'Andreas Christensen',
    position: 'CB',
    age: 30,
    birthDate: '1996-04-10',
    nationality: 'デンマーク',
    ovr: 82,
    potential: 82,
    shirtNumber: 15,
    preferredFoot: '右',
    playstyle: 'ボール運べるCB',
    altPositions: ['CDM']
  }, 'christensen');
  movePlayer('mci_rodri', 'barcelona', { shirtNumber: 16, ovr: 91 });
  movePlayer('barcelona_esp26_4_gerardmart', 'barcelona', { shirtNumber: 18, ovr: 75 });
  addVerifiedIfAbsent('barcelona', {
    name: 'Roony Bardghji',
    position: 'RW',
    age: 20,
    birthDate: '2005-11-15',
    nationality: 'スウェーデン',
    ovr: 77,
    potential: 86,
    shirtNumber: 19,
    preferredFoot: '左',
    playstyle: '俊足ドリブラー',
    altPositions: ['CAM', 'LW']
  }, 'bardghji');
  movePlayer('barcelona_esp26_6_marcbernal', 'barcelona', { shirtNumber: 22, ovr: 76 });
  addVerifiedIfAbsent('barcelona', {
    name: 'Eric García',
    position: 'CB',
    age: 25,
    birthDate: '2001-01-09',
    nationality: 'スペイン',
    ovr: 80,
    potential: 84,
    shirtNumber: 24,
    preferredFoot: '右',
    playstyle: 'ボール運べるCB',
    altPositions: ['RB', 'CDM']
  }, 'eric_garcia');

  movePlayer('tottenham_2_cristianro', 'atletico_madrid', { shirtNumber: 17, ovr: 85 });
  movePlayer('scp_hjulmand', 'atletico_madrid', { shirtNumber: 5, ovr: 83 });
  movePlayer('psg_lee', 'atletico_madrid', { shirtNumber: 19, ovr: 81 });
  movePlayer('atalanta_eur26_14_ademolaloo', 'atletico_madrid', { shirtNumber: 11, ovr: 84 });
  movePlayer('lille_eur26_12_jonathanda', 'atletico_madrid', { shirtNumber: 9, ovr: 83 });
  movePlayer('lev_grimaldo', 'atletico_madrid', { shirtNumber: 20, ovr: 84 });
  movePlayer('villarreal_eur26_11_lexbaena', 'atletico_madrid', { shirtNumber: 10, ovr: 83 });

  movePlayer('rb_leipzig_1_ptergulcsi', 'villarreal', { shirtNumber: 25, ovr: 81 });
  movePlayer('lyo_mikautadze', 'villarreal', { shirtNumber: 9, ovr: 80 });
  movePlayer('las_palmas_esp26_16_albertomol', 'villarreal', { shirtNumber: 20, ovr: 80 });
  movePlayer('chelsea_eng26_3_renatoveig', 'villarreal', { shirtNumber: 12, ovr: 78 });
  movePlayer('alaves_esp26_7_santiagomo', 'villarreal', { shirtNumber: 15, ovr: 77 });
  movePlayer('villarreal_esp26_2_ikerlvarez', 'cordoba', { shirtNumber: 1, ovr: 72 });

  movePlayer('sevilla_eur26_6_adripedros', 'rayo_vallecano', { shirtNumber: 3, ovr: 75 });
  movePlayer('sevilla_esp26_2_albertoflo', 'granada', { shirtNumber: 1, ovr: 72 });
  movePlayer('deportivo_esp26_7_sergioescu', 'real_zaragoza', { shirtNumber: 18, ovr: 71 });
  movePlayer('racing_santander_esp26_9_marcosanga', 'real_zaragoza', { shirtNumber: 17, ovr: 70 });

  // --- Bundesliga, Serie A, Ligue 1 ---
  movePlayer('liv_diaz', 'bayern', { shirtNumber: 14, ovr: 85 });
  movePlayer('lev_tah', 'bayern', { shirtNumber: 4, ovr: 85 });
  movePlayer('koln_seed_1_jonasurbig', 'bayern', { shirtNumber: 40, ovr: 76 });
  movePlayer('psv_eindhoven_new26_15_ismaelsaib', 'bayern', { shirtNumber: 18, ovr: 79 });
  movePlayer('frankfurt_ger26_4_nathanielb', 'bayern', { shirtNumber: 21, ovr: 77 });
  movePlayer('freiburg_ritsu_doan', 'frankfurt', { shirtNumber: 20, ovr: 81 });
  movePlayer('sevilla_eur26_1_rjannyland', 'rb_leipzig', { shirtNumber: 1, ovr: 77 });
  movePlayer('burnley_eng26_6_maximeestv', 'rb_leipzig', { shirtNumber: 6, ovr: 76 });
  movePlayer('che_nkunku', 'rb_leipzig', { shirtNumber: 18, ovr: 82 });
  movePlayer('omiya-ardija_jtop26_11_10', 'rb_leipzig', { shirtNumber: 39, ovr: 72 });
  movePlayer('krc_genk_new26_16_konstantin', 'dortmund', { shirtNumber: 17, ovr: 76 });
  movePlayer('psv_eindhoven_new26_14_joeyveerma', 'dortmund', { shirtNumber: 23, ovr: 80 });
  movePlayer('usg_machida', 'hoffenheim', { shirtNumber: 28, ovr: 77, name: '町田 浩樹 (Koki Machida)' });
  movePlayer('fen_dzeko', 'schalke_04', { shirtNumber: 9, ovr: 77, potential: 77 });

  movePlayer('genoa_ita26_2_pierluigig', 'roma', { shirtNumber: 95, ovr: 75 });
  movePlayer('empoli_ita26_1_devisvsque', 'roma', { shirtNumber: 32, ovr: 74 });
  movePlayer('atletico_madrid_2_nahuelmoli', 'roma', { shirtNumber: 16, ovr: 80 });
  movePlayer('southampton_eur26_3_yukinarisu', 'cagliari', { shirtNumber: 2, ovr: 76, isLoaned: true });
  movePlayer('palermo_ita26_17_federicodi', 'catanzaro', { shirtNumber: 17, ovr: 71 });
  movePlayer('mci_stones', 'inter', { shirtNumber: 5, ovr: 84 });
  movePlayer('mci_akanji', 'inter', { shirtNumber: 25, ovr: 84 });
  movePlayer('inter_ita26_7_davidefrat', 'lazio', { shirtNumber: 16, ovr: 80, isLoaned: true });
  movePlayer('rb_leipzig_10_losopenda', 'juventus', { shirtNumber: 20, ovr: 84 });
  movePlayer('psg_fra26_10_randalkolo', 'juventus', { shirtNumber: 19, ovr: 81 });
  movePlayer('stuttgart_ger26_7_nickwoltem', 'juventus', { shirtNumber: 11, ovr: 76, isLoaned: true });
  movePlayer('tottenham_1_guglielmov', 'juventus', { shirtNumber: 1, ovr: 83, isLoaned: true });
  movePlayer('west_brom_eng26_7_torbjrnheg', 'bologna', { shirtNumber: 14, ovr: 76 });
  movePlayer('bologna_eur26_5_jhonlucum', 'juventus', { shirtNumber: 26, ovr: 80 });
  movePlayer('bologna_eur26_12_santiagoca', 'roma', { shirtNumber: 19, ovr: 79 });
  movePlayer('bologna_eur26_4_sambeukema', 'napoli', { shirtNumber: 31, ovr: 81 });
  movePlayer('bari_ita26_18_costantino', 'napoli', { shirtNumber: 2, ovr: 71, isLoaned: true });
  movePlayer('man_united_10_rasmushjlu', 'napoli', { shirtNumber: 19, ovr: 82 });
  movePlayer('psv_eindhoven_new26_20_noalang', 'napoli', { shirtNumber: 70, ovr: 79 });
  movePlayer('napoli_ita26_3_pasqualema', 'venezia', { shirtNumber: 17, ovr: 74 });
  movePlayer('liv_jones', 'inter', { shirtNumber: 17, ovr: 81 });
  movePlayer('strasbourg_fra26_10_diegomorei', 'milan', { shirtNumber: 27, ovr: 76 });
  movePlayer('fiorentina_eur26_13_moisekean', 'como', { shirtNumber: 90, ovr: 82 });

  movePlayer('lille_eur26_1_lucascheva', 'psg', { shirtNumber: 30, ovr: 84 });
  movePlayer('che_gusto', 'psg', { shirtNumber: 27, ovr: 82 });
  movePlayer('juventus_7_khphrenthu', 'psg', { shirtNumber: 19, ovr: 82 });
  movePlayer('bar_ferran', 'psg', { shirtNumber: 11, ovr: 83 });
  movePlayer('monaco_8_maghnesakl', 'psg', { shirtNumber: 18, ovr: 80 });
  movePlayer('afc_ajax_new26_18_mikagodts', 'psg', { shirtNumber: 21, ovr: 76 });
  movePlayer('aston_villa_5_lucasdigne', 'psg', { shirtNumber: 12, ovr: 79 });

  movePlayer('fey_ueda', 'lille', { shirtNumber: 18, ovr: 79, name: '上田 綺世 (Ayase Ueda)' });
  movePlayer('reims_keito_nakamura', 'lyon', { shirtNumber: 17, ovr: 78 });
  movePlayer('montpellier_fra26_15_tjisavanie', 'metz', { shirtNumber: 11, ovr: 75 });
  movePlayer('lens_fra26_6_nampalysme', 'metz', { shirtNumber: 26, ovr: 72 });

  // --- Turkey, Portugal, Netherlands, Belgium ---
  movePlayer('bay_sane', 'galatasaray', { shirtNumber: 10, ovr: 84 });
  movePlayer('trabzonspor_new26_1_uurcanakr', 'galatasaray', { shirtNumber: 1, ovr: 82 });
  movePlayer('mci_gundogan', 'galatasaray', { shirtNumber: 8, ovr: 82 });
  movePlayer('rb_leipzig_ger26_3_elchadaill', 'galatasaray', { shirtNumber: 5, ovr: 75 });

  movePlayer('mci_ederson', 'fenerbahce', { shirtNumber: 31, ovr: 84 });
  movePlayer('wolves_eur26_3_nlsonsemed', 'fenerbahce', { shirtNumber: 2, ovr: 79 });
  movePlayer('lazio_eur26_8_mattoguend', 'fenerbahce', { shirtNumber: 8, ovr: 81 });
  movePlayer('mallorca_esp26_18_vedatmuriq', 'fenerbahce', { shirtNumber: 9, ovr: 79 });
  movePlayer('marseille_9_masongreen', 'fenerbahce', { shirtNumber: 11, ovr: 83 });
  movePlayer('kaa_gent_new26_10_archiebrow', 'fenerbahce', { shirtNumber: 33, ovr: 76 });
  movePlayer('mci_ake', 'fenerbahce', { shirtNumber: 6, ovr: 82 });

  movePlayer('ars_trossard', 'besiktas', { shirtNumber: 11, ovr: 81 });
  movePlayer('genoa_ita26_17_fabiomiret', 'besiktas', { shirtNumber: 17, ovr: 76 });
  movePlayer('slb_kokcu', 'besiktas', { shirtNumber: 10, ovr: 81 });
  movePlayer('az_alkmaar_new26_19_ernestpoku', 'besiktas', { shirtNumber: 19, ovr: 75 });

  movePlayer('bjk_rafasilva', 'sl_benfica', { shirtNumber: 27, ovr: 82 });
  movePlayer('aston_villa_12_jhondurn', 'sl_benfica', { shirtNumber: 9, ovr: 80 });
  movePlayer('ars_kiwior', 'fc_porto', { shirtNumber: 15, ovr: 78 });
  movePlayer('fey_gimenez', 'fc_porto', { shirtNumber: 9, ovr: 81, isLoaned: true });
  movePlayer('real_betis_eur26_1_ruisilva', 'sporting_cp', { shirtNumber: 1, ovr: 78 });

  movePlayer('nec_nijmegen_new26_13_kodaisano', 'psv_eindhoven', { shirtNumber: 23, ovr: 78, name: '佐野 航大 (Kodai Sano)' });
  movePlayer('fenerbahce_new26_12_filipkosti', 'psv_eindhoven', { shirtNumber: 11, ovr: 78 });
  movePlayer('rb_leipzig_2_lutsharelg', 'psv_eindhoven', { shirtNumber: 4, ovr: 80, isLoaned: true });
  movePlayer('az_alkmaar_new26_14_svenmijnan', 'psv_eindhoven', { shirtNumber: 10, ovr: 76 });
  movePlayer('fc_twente_new26_26_samlammers', 'psv_eindhoven', { shirtNumber: 19, ovr: 76 });
  movePlayer('fen_tadic', 'nec_nijmegen', { shirtNumber: 10, ovr: 79 });

  movePlayer('int_sommer', 'club_brugge', { shirtNumber: 1, ovr: 83 });

  // --- J-League Returns & Nov 2026 Verified Domestic/Foreign Moves ---
  movePlayer('kv_kortrijk_new26_14_takurokane', 'urawa-reds', { shirtNumber: 77, ovr: 74, name: '金子 拓郎 (Takuro Kaneko)' });
  movePlayer('JP_JEF_12', 'urawa-reds', { shirtNumber: 17, ovr: 74, name: '小森 飛絢' });
  movePlayer('stoke_city_eng26_14_tatsukisek', 'urawa-reds', { shirtNumber: 14, ovr: 74, name: '瀬古 樹' });
  movePlayer('auxerre_fra26_22_adoonaiwu', 'urawa-reds', { shirtNumber: 45, ovr: 74, name: 'オナイウ 阿道' });
  movePlayer('kv_kortrijk_new26_23_tomokitaka', 'nagoya-grampus', { shirtNumber: 6, ovr: 74, name: '高嶺 朋樹' });

  // Vissel Kobe verified 2026/27 updates
  movePlayer('JP_000010', 'las_palmas', { shirtNumber: 19, ovr: 74, isLoaned: false });
  movePlayer('JP_000018', 'kashima-antlers', { shirtNumber: 22 });
  movePlayer('JP_J1_000015', 'shimizu-s-pulse', { shirtNumber: 15 });
  movePlayer('JP_000012', 'gamba-osaka', { shirtNumber: 19 });
  movePlayer('JP_J1_000014', 'fc-machida-zelvia', { shirtNumber: 17 });
  movePlayer('JP_J1_000022_K', 'avispa-fukuoka', { shirtNumber: 99 });
  movePlayer('JP_J1_000023_K', 'sagan-tosu', { shirtNumber: 30 });
  movePlayer('JP_YFM_06', 'vissel-kobe', { shirtNumber: 19 });

  // Verified Nov 2026 European & Japanese corrections
  movePlayer('bar_terstegen', 'afc_ajax', {
    shirtNumber: 1,
    ovr: 88,
    isLoaned: true,
    loanFromClubId: 'barcelona',
    parentClubId: 'barcelona'
  });
  movePlayer('napoli_10_khvichakva', 'psg', { shirtNumber: 7, ovr: 87 });
  if (registry['bar_raphinha']) {
    registry['bar_raphinha'] = {
      ...registry['bar_raphinha'],
      altPositions: ['RW', 'CF', 'ST'],
      secondaryPositions: ['RW', 'CF', 'ST'],
      positionProficiency: calculatePlayerPositionProficiency({
        ...registry['bar_raphinha'],
        altPositions: ['RW', 'CF', 'ST'],
        secondaryPositions: ['RW', 'CF', 'ST'],
        positionProficiency: { LW: 1.0, RW: 0.98, CF: 1.0, ST: 1.0 }
      })
    };
  }
  if (registry['wolves_eur26_13_matheuscun']) {
    registry['wolves_eur26_13_matheuscun'] = {
      ...registry['wolves_eur26_13_matheuscun'],
      altPositions: ['CF', 'LW'],
      secondaryPositions: ['CF', 'LW'],
      positionProficiency: calculatePlayerPositionProficiency({
        ...registry['wolves_eur26_13_matheuscun'],
        altPositions: ['CF', 'LW'],
        secondaryPositions: ['CF', 'LW'],
        positionProficiency: { ST: 1.0, CF: 1.0, LW: 0.97 }
      })
    };
  }

  // Avispa Fukuoka verified 2026/27 rebuild & shirt numbers
  movePlayer('JP_J1_000267_A', 'fc-machida-zelvia', { shirtNumber: 16 });
  movePlayer('JP_J1_000269_A', 'kawasaki-frontale', { shirtNumber: 17 });
  movePlayer('JP_J1_000271_A', 'matsumoto-yamaga', { shirtNumber: 9 });
  movePlayer('JP_J1_000266_A', 'oita-trinita', { shirtNumber: 2 });
  movePlayer('JP_J1_000278_A', 'oita-trinita', { shirtNumber: 4 });
  movePlayer('JP_J1_000285_A', 'fc-gifu', { shirtNumber: 21 });
  movePlayer('girona_eur26_7_oriolromeu', 'avispa-fukuoka', { shirtNumber: 21, ovr: 76, name: 'オリオール・ロメウ (Oriol Romeu)' });
  movePlayer('JP_J1_000115', 'avispa-fukuoka', { shirtNumber: 23 });
  movePlayer('JP_000069', 'avispa-fukuoka', {
    shirtNumber: 13,
    playstyle: 'シャドーストライカー',
    altPositions: ['CF', 'CAM'],
    secondaryPositions: ['CF', 'CAM'],
    positionProficiency: { ST: 1.0, CF: 1.0, CAM: 0.96 }
  });
  movePlayer('JP_000202', 'avispa-fukuoka', { shirtNumber: 20 });
  movePlayer('JP_J1_000227_N', 'avispa-fukuoka', { shirtNumber: 34 });
  movePlayer('JP_000142', 'avispa-fukuoka', { shirtNumber: 4 });
  movePlayer('JP_J1_000107', 'avispa-fukuoka', { shirtNumber: 11 });
  movePlayer('JP_J1_000263_A', 'avispa-fukuoka', { shirtNumber: 37 });
  movePlayer('JP_J1_000275_A', 'avispa-fukuoka', { shirtNumber: 38 });
  movePlayer('JP_J1_000268_A', 'avispa-fukuoka', { shirtNumber: 6 });
  movePlayer('JP_J1_000280_A', 'avispa-fukuoka', { shirtNumber: 18 });
  movePlayer('JP_SEN_02', 'avispa-fukuoka', { shirtNumber: 24 });
  movePlayer('JP_JEF_01', 'avispa-fukuoka', { shirtNumber: 41 });
  movePlayer('JP_J1_000071', 'avispa-fukuoka', {
    shirtNumber: 14,
    altPositions: ['CF', 'ST'],
    secondaryPositions: ['CF', 'ST'],
    positionProficiency: { CAM: 1.0, CF: 0.96, ST: 1.0, CM: 0.92 }
  });
  movePlayer('JP_J1_000455', 'avispa-fukuoka', { shirtNumber: 8 });
  movePlayer('JP_VNG_07', 'avispa-fukuoka', { shirtNumber: 17 });
  movePlayer('tegevajaro-miyazaki_j26_21_', 'avispa-fukuoka', {
    shirtNumber: 15,
    ovr: 68,
    potential: 74,
    playstyle: 'ハードタックラー'
  });
  movePlayer('JP_J1_000199', 'avispa-fukuoka', {
    shirtNumber: 16,
    playstyle: 'ボール運べるCB'
  });
  movePlayer('giravanz-kitakyushu_j26_5_', 'avispa-fukuoka', {
    shirtNumber: 33,
    position: 'LB',
    ovr: 68,
    potential: 73,
    playstyle: '攻撃的SB',
    altPositions: ['RB', 'LWB'],
    secondaryPositions: ['RB', 'LWB']
  });
  movePlayer('oita-trinita_j26_4_', 'st_pauli', { shirtNumber: 25 }); // 安藤 智哉 -> FC St. Pauli
  movePlayer('JP_J1_000279_A', 'v-varen-nagasaki', { shirtNumber: 18 }); // 岩崎 悠人 -> V-Varen Nagasaki
  removePlayer('JP_J1_000272_A'); // 金森 健志 -> Melbourne City FC (outside 17 leagues)
  movePlayer('JP_J1_000261_A', 'kyoto-sanga', { shirtNumber: 21 }); // 村上 昌謙 -> Kyoto Sanga F.C.
  movePlayer('kataller-toyama_j26_3_', 'avispa-fukuoka', { shirtNumber: 7 });

  // Other J1 / J2 / J3 verified Nov 2026 moves
  movePlayer('consadole-sapporo_j26_2_', 'sanfrecce-hiroshima', { shirtNumber: 18, ovr: 73 });
  movePlayer('JP_J1_000290', 'sanfrecce-hiroshima', { shirtNumber: 10, ovr: 74 });
  movePlayer('mallorca_esp26_17_takumaasan', 'sanfrecce-hiroshima', { shirtNumber: 29, ovr: 75, name: '浅野 拓磨 (Takuma Asano)' });
  movePlayer('leganes_esp26_18_sbastienha', 'free_agent', { ovr: 76 }); // Remove Haller from Sanfrecce Hiroshima (never a J-League star signing)
  movePlayer('JP_FJD_01', 'tokushima-vortis', { shirtNumber: 37, ovr: 68 });
  movePlayer('fc-ryukyu_j26_15_', 'ventforet-kofu', { shirtNumber: 97, ovr: 67 });
  movePlayer('kagoshima-united_j26_15_', 'tegevajaro-miyazaki', { shirtNumber: 21 });
  movePlayer('JP_000065', 'yokohama-f-marinos', { shirtNumber: 13 });
  movePlayer('JP_000146', 'kashima-antlers', { shirtNumber: 20 });
  movePlayer('tochigi-sc_jtop26_13_12', 'kashima-antlers', { shirtNumber: 26 });
  movePlayer('JP_J1_000083_K', 'tokyo-verdy', { shirtNumber: 28, isLoaned: true });
  movePlayer('JP_J1_000078', 'mito-hollyhock', { shirtNumber: 34, isLoaned: true });
  movePlayer('JP_000046', 'kashiwa-reysol', { shirtNumber: 9 });
  movePlayer('fc-gifu_jtop26_2_1', 'matsumoto-yamaga', { shirtNumber: 4 });
  movePlayer('JP_J1_000322_U', 'yokohama-f-marinos', { shirtNumber: 41 });
  movePlayer('marseille_fra26_1_rubnblanco', 'yokohama-f-marinos', { shirtNumber: 1, ovr: 74 });
  movePlayer('JP_J1_000437', 'tokyo-verdy', { shirtNumber: 22 });
  movePlayer('gil_vicente_new26_14_kanyafujim', 'tokyo-verdy', { shirtNumber: 10, ovr: 74, name: '藤本 寛也 (Kanya Fujimoto)' });

  // --- Verified 2026/27 Nov Follow-Up Transfers & Departures (Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Turkey, J1) ---
  // Premier League verified 2026/27 moves/departures
  removePlayer('ars_martinelli'); // Gabriel Martinelli -> Al-Hilal (Saudi Pro League)
  removePlayer('ars_partey'); // Thomas Partey -> Al-Shabab (Saudi Pro League)
  removePlayer('ars_jorginho'); // Jorginho -> Flamengo (Brazil)
  movePlayer('ars_zinchenko', 'free_agent', { ovr: 80 }); // Oleksandr Zinchenko -> Free agent post-Ajax
  movePlayer('ars_sterling', 'feyenoord', { shirtNumber: 30, ovr: 80 }); // Raheem Sterling -> Feyenoord
  movePlayer('valencia_eur26_4_cristhianm', 'arsenal', { shirtNumber: 3, ovr: 81 }); // Cristhian Mosquera -> Arsenal

  movePlayer('liv_robertson', 'tottenham', { shirtNumber: 26, ovr: 84 }); // Andy Robertson -> Tottenham Hotspur
  movePlayer('liv_salah', 'trabzonspor', { shirtNumber: 11, ovr: 87 }); // Mohamed Salah -> Trabzonspor
  movePlayer('liv_elliott', 'valencia', { shirtNumber: 19, ovr: 81, isLoaned: true, loanFromClubId: 'liverpool', parentClubId: 'liverpool' }); // Harvey Elliott -> Valencia (loan)

  movePlayer('crystal_palace_seed_4_marcguhi', 'man_city', { shirtNumber: 6, ovr: 84 }); // Marc Guéhi -> Man City
  movePlayer('everton_10_ilimanndia', 'man_city', { shirtNumber: 7, ovr: 81 }); // Iliman Ndiaye -> Man City
  movePlayer('lille_fra26_9_ayyoubboua', 'man_city', { shirtNumber: 21, ovr: 76 }); // Ayyoub Bouaddi -> Man City

  movePlayer('bha_baleba', 'man_united', { shirtNumber: 20, ovr: 82 }); // Carlos Baleba -> Man United

  movePlayer('crystal_palace_seed_8_maxencelac', 'chelsea', { shirtNumber: 5, ovr: 80 }); // Maxence Lacroix -> Chelsea
  movePlayer('aja_henderson', 'chelsea', { shirtNumber: 14, ovr: 78 }); // Jordan Henderson -> Chelsea

  movePlayer('rb_leipzig_8_xavisimons', 'tottenham', { shirtNumber: 10, ovr: 85 }); // Xavi Simons -> Tottenham Hotspur
  movePlayer('frankfurt_eur26_13_omarmarmou', 'tottenham', { shirtNumber: 19, ovr: 84 }); // Omar Marmoush -> Tottenham Hotspur
  movePlayer('bha_vanhecke', 'tottenham', { shirtNumber: 6, ovr: 81 }); // Jan Paul van Hecke -> Tottenham Hotspur
  movePlayer('atletico_madrid_7_conorgalla', 'tottenham', { shirtNumber: 23, ovr: 82 }); // Conor Gallagher -> Tottenham Hotspur

  // European verified 2026/27 moves/departures
  movePlayer('rma_modric', 'milan', { shirtNumber: 14, ovr: 84 }); // Luka Modrić -> AC Milan
  removePlayer('bay_muller'); // Thomas Müller -> Vancouver Whitecaps (MLS)
  movePlayer('bayern_ger26_3_raphalguer', 'free_agent', { ovr: 80 }); // Raphaël Guerreiro -> Free agent
  movePlayer('newcastle_9_anthonygor', 'barcelona', { shirtNumber: 17, ovr: 84 }); // Anthony Gordon -> Barcelona
  movePlayer('dortmund_10_karimadeye', 'barcelona', { shirtNumber: 14, ovr: 82 }); // Karim Adeyemi -> Barcelona
  movePlayer('psg_fra26_9_gonaloramo', 'milan', { shirtNumber: 9, ovr: 83 }); // Gonçalo Ramos -> AC Milan
  movePlayer('juventus_11_duanvlahov', 'free_agent', { ovr: 85 }); // Dušan Vlahović -> Free agent
  movePlayer('wolfsburg_ger26_1_kamilgraba', 'juventus', { shirtNumber: 28, ovr: 80 }); // Kamil Grabara -> Juventus
  movePlayer('lazio_eur26_1_ivanproved', 'inter', { shirtNumber: 12, ovr: 81 }); // Ivan Provedel -> Inter Milan

  // J1 League 2026/27 verified moves & retirements
  removePlayer('JP_000026'); // トルガイ・アルスラン (Retired)
  removePlayer('JP_J1_000044_H'); // 茶島 雄介 (Retired)
  movePlayer('JP_J1_000041_H', 'kyoto-sanga', { shirtNumber: 16 }); // 志知 孝明 -> 京都サンガF.C.
  movePlayer('JP_000302', 'shimizu-s-pulse', { shirtNumber: 19 }); // ジャーメイン 良 -> 清水エスパルス
  movePlayer('JP_J1_000330', 'shimizu-s-pulse', { shirtNumber: 17 }); // 木下 康介 -> 清水エスパルス
  movePlayer('JP_000107', 'fc-machida-zelvia', { shirtNumber: 24 }); // 松尾 佑介 -> FC町田ゼルビア
  removePlayer('JP_J1_000311_U'); // 関根 貴大 -> Sydney FC (Australia)
  movePlayer('JP_J1_000315_U', 'fc-imabari', { shirtNumber: 7 }); // 安部 裕葵 -> FC今治
  movePlayer('JP_J1_000309_U', 'fc-tokyo', { shirtNumber: 4 }); // 石原 広教 -> FC東京
  movePlayer('JP_J1_000057', 'urawa-reds', { shirtNumber: 31 }); // 福井 光輝 -> 浦和レッズ
  movePlayer('JP_OIT_02', 'urawa-reds', { shirtNumber: 22 }); // 新井 栄聡 -> 浦和レッズ
  movePlayer('J3_TOC_11', 'urawa-reds', { shirtNumber: 19 }); // 南野 遥海 -> 浦和レッズ
  movePlayer('JP_J1_000404', 'urawa-reds', { shirtNumber: 16 }); // 片山 瑛一 -> 浦和レッズ
  movePlayer('JP_J1_000051', 'urawa-reds', { shirtNumber: 6 }); // 林 幸多郎 -> 浦和レッズ
  movePlayer('JP_000048', 'vissel-kobe', { shirtNumber: 11 }); // エリキ -> ヴィッセル神戸
  movePlayer('JP_J1_000145', 'vissel-kobe', { shirtNumber: 8 }); // 渡辺 皓太 -> ヴィッセル神戸
  movePlayer('JP_J1_000325', 'vissel-kobe', { shirtNumber: 3 }); // ジエゴ -> ヴィッセル神戸
  movePlayer('JP_J1_000363', 'jef-united-chiba', { shirtNumber: 2, isLoaned: true, loanFromClubId: 'vissel-kobe', parentClubId: 'vissel-kobe' }); // ンドカ・ボニフェイス -> ジェフユナイテッド千葉
  movePlayer('JP_000243', 'jubilo-iwata', { shirtNumber: 33 }); // 乾 貴士 -> ジュビロ磐田
  movePlayer('JP_000186', 'sint_truiden', { shirtNumber: 10 }); // 荒木 遼太郎 -> シント＝トロイデンVV
  movePlayer('tochigi-sc_jtop26_13_大森渚生', 'kashima-antlers', { shirtNumber: 3 }); // 大森 渚生 -> 鹿島アントラーズ

  // 2026/27 Verified European Window Audit (verified Dec 2026)
  movePlayer('fa_dani_carvajal', 'getafe', { shirtNumber: 14, ovr: 83 }); // Dani Carvajal -> Getafe (#14)
  movePlayer('nottingham_forest_eur26_10_elliotande', 'man_city', { shirtNumber: 5, ovr: 82 }); // Elliot Anderson -> Man City (#5)
  movePlayer('rennes_fra26_13_jrmyjacque', 'liverpool', { shirtNumber: 5, ovr: 79 }); // Jérémy Jacquet -> Liverpool (#5)
  movePlayer('fen_livakovic', 'barcelona', { shirtNumber: 25, ovr: 82 }); // Dominik Livaković -> FC Barcelona (#25)
  movePlayer('nec_nijmegen_new26_20_kentoshiog', 'wolfsburg', { shirtNumber: 7, ovr: 74, name: '塩貝 健人 (Kento Shiogai)' }); // Kento Shiogai -> VfL Wolfsburg (#7)
  if (registry['real_madrid_esp26_4_jessvallej']) {
    registry['real_madrid_esp26_4_jessvallej'].shirtNumber = 29;
  }
  addVerifiedIfAbsent('real_madrid', {
    name: 'Thiago Pitarch',
    position: 'CM',
    age: 19,
    birthDate: '2007-08-03',
    nationality: 'スペイン',
    ovr: 70,
    potential: 85,
    shirtNumber: 27,
    preferredFoot: '右',
    playstyle: 'チャンスメイカー',
    altPositions: ['CAM', 'CDM']
  }, 'v26_pitarch');
  addVerifiedIfAbsent('udinese', {
    name: 'David Alaba',
    position: 'CB',
    age: 34,
    birthDate: '1992-06-24',
    nationality: 'オーストリア',
    ovr: 81,
    potential: 81,
    shirtNumber: 5,
    preferredFoot: '左',
    playstyle: 'ボール運べるCB',
    altPositions: ['LB', 'CDM']
  }, 'v26_alaba');

  // Verified Youth Promotion: 三井寺 眞 (Shin Miidera) @ Yokohama F. Marinos
  if (
    clubsMap.has('yokohama-f-marinos') &&
    !Object.values(registry).some(p => p.name.includes('三井寺'))
  ) {
    const miideraBase = makeRealPlayer(
      'yokohama-f-marinos_v26_shin_miidera',
      '三井寺 眞',
      'yokohama-f-marinos',
      'CAM',
      16,
      '日本',
      68,
      80,
      900000,
      7000,
      47,
      '左',
      'チャンスメイカー',
      ['LW', 'RW', 'CM']
    );
    miideraBase.birthDate = '2010-04-02';
    miideraBase.age = 16;
    miideraBase.ovr = 68;
    miideraBase.potential = 80;
    miideraBase.positionProficiency = calculatePlayerPositionProficiency(miideraBase);
    registry[miideraBase.id] = recalculateDynamicMarketValue(
      syncPlayerGkAttributes(initializePlayerSkills(miideraBase)),
      '2026-11-15',
      'トップチーム登録'
    );
  }

  // ============================================================================
  // STEP 4: Ensure >= 3 Verified GKs & >= 25 Verified Players Across ALL Clubs
  // ============================================================================
  // Pass 1: Add GKs & outfielders for clubs listed in VERIFIED_RESERVE_POOL
  const playersByClubId = new Map<string, Player[]>();
  Object.values(registry).forEach(p => {
    const list = playersByClubId.get(p.clubId);
    if (list) list.push(p);
    else playersByClubId.set(p.clubId, [p]);
  });

  Object.entries(VERIFIED_RESERVE_POOL).forEach(([clubId, seeds]) => {
    const clubPlayers = playersByClubId.get(clubId) || [];
    let currentGks = clubPlayers.filter(p => p.position === 'GK').length;
    let currentTotal = clubPlayers.length;

    // Pass A: Add GKs until club has at least 3 verified GKs
    seeds
      .filter(s => s.position === 'GK')
      .forEach((gkSeed, idx) => {
        if (currentGks < 3) {
          const before = Object.keys(registry).length;
          addVerifiedIfAbsent(clubId, gkSeed, `gk${idx + 1}`);
          if (Object.keys(registry).length > before) {
            currentGks++;
            currentTotal++;
          }
        }
      });

    // Pass B: Add non-GK priority additions for named new signings / depth until club has >= 25
    seeds
      .filter(s => s.position !== 'GK')
      .forEach((seed, idx) => {
        if (currentTotal < 25 || ['sanfrecce-hiroshima', 'vissel-kobe', 'avispa-fukuoka', 'kashima-antlers', 'tokyo-verdy', 'inter', 'real_madrid', 'napoli', 'bologna', 'fiorentina', 'como'].includes(clubId)) {
          const before = Object.keys(registry).length;
          addVerifiedIfAbsent(clubId, seed, `r${idx + 1}`);
          if (Object.keys(registry).length > before) {
            currentTotal++;
          }
        }
      });

    // Pass C: If still < 25 after outfield additions, allow remaining verified GK reserves
    if (currentTotal < 25) {
      seeds
        .filter(s => s.position === 'GK')
        .forEach((gkSeed, idx) => {
          if (currentTotal < 25) {
            const before = Object.keys(registry).length;
            addVerifiedIfAbsent(clubId, gkSeed, `gk_extra${idx + 1}`);
            if (Object.keys(registry).length > before) {
              currentTotal++;
            }
          }
        });
    }
  });

  // Specific verified attribute override: サニブラウン・アブデルハナン (pace = 89 ONLY; OVR/potential unchanged)
  Object.values(registry).forEach(p => {
    if (p.name.includes('サニブラウン')) {
      p.pace = 89;
    }
  });

  // Final safeguard: strip any duplicate departed J-League player entries from J1/J2/J3 clubs
  // (Note: 奈良竜樹 at Avispa Fukuoka #3 and 濃野公人 at Kashima Antlers #22 are verified ACTIVE on 2026 official pages.)
  const departedJLeagueNames = new Set([
    'シャハブ・ザヘディ',
    '宮代大聖',
    'サミュエル・グスタフソン'
  ]);
  Object.keys(registry).forEach(pid => {
    const p = registry[pid];
    if (!p) return;
    const club = clubsMap.get(p.clubId);
    if (!club || club.country !== '日本') return;
    const compact = (p.name || '').replace(/[\s・·]/g, '');
    if (departedJLeagueNames.has(compact) || departedJLeagueNames.has(p.name)) {
      removePlayer(pid);
    }
  });

  // Verified 2026/27 club/rating/versatility safeguards
  movePlayer('mci_debruyne', 'napoli', { shirtNumber: 11 });
  movePlayer('napoli_v26_r1_benoitbadias', 'napoli', {
    isLoaned: true,
    loanFromClubId: 'chelsea',
    parentClubId: 'chelsea',
    buyOptionFee: 28000000,
    loanOptionBuyFee: 28000000
  });

  // Requested 2026/27 Japanese abroad & European transfers (exact club placement, no duplicates)
  movePlayer('p_euro_celtic_star_8', 'ipswich', { shirtNumber: 11, name: '前田 大然 (Daizen Maeda)' });
  movePlayer('p_euro_celtic_star_6', 'burnley', { shirtNumber: 8, name: '旗手 怜央 (Reo Hatate)' });
  movePlayer('fagiano-okayama_jtop26_3_佐藤龍之介', 'valencia', { shirtNumber: 24, name: '佐藤 龍之介 (Ryunosuke Sato)' });
  movePlayer('luton_town_eng26_23_daikihashi', 'mgladbach', {
    shirtNumber: 23,
    isLoaned: true,
    loanFromClubId: 'luton_town',
    parentClubId: 'luton_town',
    name: '橋岡 大樹 (Daiki Hashioka)'
  });
  movePlayer('JP_J1_000062_M', 'mgladbach', { shirtNumber: 16, name: '宇野 禅斗 (Zento Uno)' });
  movePlayer('JP_J1_000286', 'schalke_04', { shirtNumber: 6, name: '田中 聡 (Satoshi Tanaka)' });
  movePlayer('sint_truiden_new26_12_rihitoyama', 'freiburg', { shirtNumber: 14, name: '山本 理仁 (Rihito Yamamoto)' });
  movePlayer('rsc_anderlecht_new26_23_keisukegot', 'freiburg', { shirtNumber: 19, name: '後藤 啓介 (Keisuke Goto)' });
  movePlayer('sanfrecce-hiroshima_v26_r3_中村草太', 'le_havre', { shirtNumber: 29, name: '中村 草太 (Sota Nakamura)' });
  movePlayer('JP_J1_000143_K', 'sint_truiden', { shirtNumber: 2, name: '高井 幸大 (Kota Takai)' });
  movePlayer('iwaki-fc_jtop26_6_石渡ネルソン', 'sint_truiden', { shirtNumber: 28, name: '石渡 ネルソン (Nelson Ishiwatari)' });

  // Deduplicate Atsuki Ito and place at Bolton Wanderers (external searchable club)
  removePlayer('JP_J1_000310_U');
  if (registry['kaa_gent_new26_13_atsukiito']) {
    movePlayer('kaa_gent_new26_13_atsukiito', 'bolton', { shirtNumber: 15, name: '伊藤 敦樹 (Atsuki Ito)' });
  } else if (!Object.values(registry).some(p => p.name.includes('伊藤 敦樹') || p.name.toLowerCase().includes('atsuki ito'))) {
    const itop = makeRealPlayer(
      'bolton_v26_tr_伊藤敦樹',
      '伊藤 敦樹 (Atsuki Ito)',
      'bolton',
      'CDM',
      28,
      '日本',
      74,
      74,
      3000000,
      20000,
      15,
      '右',
      'ボックストゥボックス',
      ['CM', 'CB']
    );
    itop.birthDate = '1998-08-11';
    itop.isVerified = true;
    itop.verificationStatus = 'verified';
    registry[itop.id] = itop;
  }

  // Register Yuta Nakayama at Red Star if absent
  if (!Object.values(registry).some(p => p.name.includes('中山 雄太') || p.name.toLowerCase().includes('yuta nakayama'))) {
    const naka = makeRealPlayer(
      'red_star_v26_tr_中山雄太',
      '中山 雄太 (Yuta Nakayama)',
      'red_star',
      'CB',
      29,
      '日本',
      73,
      73,
      2200000,
      18000,
      5,
      '左',
      'ボール運べるCB',
      ['LB', 'CDM']
    );
    naka.birthDate = '1997-02-16';
    naka.isVerified = true;
    naka.verificationStatus = 'verified';
    registry[naka.id] = naka;
  }

  // Register Yan Diomande at Real Madrid if absent
  if (!Object.values(registry).some(p => p.name.toLowerCase().includes('yan diomande') || p.name.includes('ヤン・ディオマンデ'))) {
    const ydio = makeRealPlayer(
      'real_madrid_v26_tr_yandiomande',
      'Yan Diomande (ヤン・ディオマンデ)',
      'real_madrid',
      'LW',
      20,
      'コートジボワール',
      75,
      86,
      14000000,
      45000,
      28,
      '右',
      '俊足ドリブラー',
      ['RW', 'LM']
    );
    ydio.birthDate = '2006-11-14';
    ydio.contractYears = 4;
    ydio.contractYearsRemaining = 4;
    ydio.isVerified = true;
    ydio.verificationStatus = 'verified';
    registry[ydio.id] = ydio;
  }

  // Ensure Theo Hernández is moved to Al-Hilal (and registered if previously removed)
  let theoFound = false;
  Object.keys(registry).forEach(pid => {
    const p = registry[pid];
    if (!p) return;
    const normName = (p.name || '').toLowerCase();
    if (normName.includes('theo hernandez') || normName.includes('theo hernández') || p.name.includes('テオ・エルナンデス')) {
      movePlayer(pid, 'al_hilal', { shirtNumber: 19, contractYears: 2 });
      registry[pid].contractYearsRemaining = 2;
      theoFound = true;
      return;
    }
    if (pid === 'liv_szoboszlai' || normName.includes('dominik szoboszlai') || normName.includes('szoboszlai')) {
      const mergedAlts: Player['position'][] = Array.from(new Set<Player['position']>([
        ...(p.altPositions || []),
        'CDM', 'RB', 'CM', 'RW'
      ]));
      const mergedSecs: Player['position'][] = Array.from(new Set<Player['position']>([
        ...(p.secondaryPositions || []),
        'CDM', 'RB', 'CM', 'RW'
      ]));
      p.altPositions = mergedAlts;
      p.secondaryPositions = mergedSecs;
      p.positionProficiency = {
        ...(p.positionProficiency || {}),
        CAM: 1.0,
        CDM: Math.max(p.positionProficiency?.CDM ?? 0, 0.98),
        RB: Math.max(p.positionProficiency?.RB ?? 0, 0.98),
        CM: Math.max(p.positionProficiency?.CM ?? 0, 0.98),
        RW: Math.max(p.positionProficiency?.RW ?? 0, 0.98)
      };
    }
    if (p.age >= 40 && p.ovr >= 80) {
      p.ovr = 78;
      p.exactOvr = Math.min(p.exactOvr ?? 78.0, 78.0);
      p.potential = Math.min(p.potential ?? 78, 78);
    }
  });

  if (!theoFound) {
    const theo = makeRealPlayer(
      'al_hilal_v26_tr_theohernandez',
      'Theo Hernández (テオ・エルナンデス)',
      'al_hilal',
      'LB',
      28,
      'フランス',
      85,
      85,
      45000000,
      200000,
      19,
      '左',
      '攻撃的SB',
      ['LWB', 'LM']
    );
    theo.birthDate = '1997-10-06';
    theo.contractYears = 2;
    theo.contractYearsRemaining = 2;
    theo.isVerified = true;
    theo.verificationStatus = 'verified';
    registry[theo.id] = theo;
  }

  // ============================================================================
  // STEP 4.5: Verified December 27, 2026 Transfers (PL / LaLiga / Serie A / Bundesliga / Ligue 1 / J1)
  // Sources: Transfermarkt Top 50 Summer 2026, PSRWatch/PremierLeague/SkySports,
  //          Soccer-King J1 2026/27 tracker (updated 2026-12-25), J.League official.
  // ============================================================================

  // --- Premier League / Europe Major Moves ---
  movePlayer('newcastle_7_sandrotona', 'tottenham', { shirtNumber: 8, ovr: 84, contractYears: 5 });
  movePlayer('mci_savinho', 'tottenham', { shirtNumber: 26, ovr: 83, contractYears: 5 });
  movePlayer('southampton_eur26_11_mateusfern', 'tottenham', { shirtNumber: 18, ovr: 78, contractYears: 5 });
  movePlayer('chelsea_v26_r1_tosinadarabi', 'tottenham', { shirtNumber: 4, ovr: 79, contractYears: 4 });
  movePlayer('bou_senesi', 'tottenham', { shirtNumber: 5, ovr: 79, contractYears: 4 });
  movePlayer('lille_fra26_12_matiasfern', 'newcastle', { shirtNumber: 11, ovr: 78, contractYears: 5 });
  movePlayer('fey_timber', 'crystal_palace', { shirtNumber: 8, ovr: 79, contractYears: 4 });
  movePlayer('lyo_fofana', 'sunderland', { shirtNumber: 11, ovr: 78, contractYears: 4 });
  movePlayer('tottenham_6_yvesbissou', 'afc_ajax', { shirtNumber: 6, ovr: 80, contractYears: 3 });

  // --- La Liga ---
  movePlayer('girona_eur26_14_arnaumartn', 'valencia', { shirtNumber: 2, ovr: 77, contractYears: 4 });
  movePlayer('milan_5_youssouffo', 'sevilla', {
    shirtNumber: 19,
    ovr: 81,
    isLoaned: true,
    loanFromClubId: 'milan',
    parentClubId: 'milan'
  });
  movePlayer('sevilla_esp26_6_juanlusnch', 'bournemouth', { shirtNumber: 15, ovr: 76, contractYears: 4 });

  // --- Serie A ---
  movePlayer('dortmund_ger26_6_donyellmal', 'roma', { shirtNumber: 11, ovr: 82, contractYears: 4 });
  movePlayer('fc_porto_new26_19_rodrigomor', 'roma', { shirtNumber: 20, ovr: 78, potential: 88, contractYears: 5 });
  movePlayer('milan_9_rafaelleo', 'galatasaray', { shirtNumber: 10, ovr: 86, contractYears: 4 });
  movePlayer('milan_10_lvaromorat', 'leganes', {
    shirtNumber: 9,
    ovr: 80,
    isLoaned: true,
    loanFromClubId: 'como',
    parentClubId: 'como'
  });
  movePlayer('torino_ita26_13_samueleric', 'como', {
    shirtNumber: 28,
    ovr: 79,
    isLoaned: true,
    loanFromClubId: 'milan',
    parentClubId: 'milan'
  });
  movePlayer('roma_eur26_15_artemdovby', 'bologna', {
    shirtNumber: 9,
    ovr: 81,
    isLoaned: true,
    loanFromClubId: 'roma',
    parentClubId: 'roma'
  });

  // --- Bundesliga / Ligue 1 / Eredivisie ---
  movePlayer('dortmund_8_julianbran', 'afc_ajax', { shirtNumber: 10, ovr: 84, contractYears: 3 });
  movePlayer('lens_eur26_4_facundomed', 'leverkusen', { shirtNumber: 4, ovr: 79, contractYears: 4 });
  movePlayer('strasbourg_fra26_4_guladou', 'leverkusen', { shirtNumber: 22, ovr: 78, contractYears: 4 });
  movePlayer('nantes_fra26_20_matthisabl', 'monaco', { shirtNumber: 9, ovr: 76, contractYears: 4 });
  movePlayer('juventus_ita26_6_timothywea', 'marseille', { shirtNumber: 22, ovr: 78, contractYears: 4 });

  // --- J1 League (2026/27 confirmed moves through Dec 25, 2026) ---
  movePlayer('JP_SEN_05', 'kyoto-sanga', { shirtNumber: 2, contractYears: 3 });
  movePlayer('JP_J1_000018', 'kashima-antlers', { shirtNumber: 23, contractYears: 3 });
  movePlayer('JP_000148', 'vissel-kobe', { shirtNumber: 10, contractYears: 2 });
  movePlayer('JP_000145', 'vissel-kobe', { shirtNumber: 6, contractYears: 3 });

  // --- Newly register confirmed players absent from base datasets ---
  const ensureVerifiedNewPlayer = (
    id: string,
    matchTerms: string[],
    factory: () => Player
  ) => {
    const exists = Object.values(registry).some(existing => {
      const n = (existing.name || '').toLowerCase();
      return matchTerms.some(term => n.includes(term.toLowerCase()));
    });
    if (!exists) {
      const created = factory();
      created.isVerified = true;
      created.verificationStatus = 'verified';
      registry[id] = created;
    }
  };

  // Maya Yoshida -> V-Varen Nagasaki (official Dec 19, 2026, from LA Galaxy)
  ensureVerifiedNewPlayer(
    'v-varen-nagasaki_v26_dec_mayayoshida',
    ['吉田麻也', '吉田 麻也', 'maya yoshida'],
    () => {
      const p = makeRealPlayer(
        'v-varen-nagasaki_v26_dec_mayayoshida',
        '吉田 麻也 (Maya Yoshida)',
        'v-varen-nagasaki',
        'CB',
        38,
        '日本',
        72,
        72,
        650000,
        14000,
        3,
        '右',
        'ボール運べるCB',
        ['CDM']
      );
      p.birthDate = '1988-08-24';
      p.contractYears = 2;
      p.contractYearsRemaining = 2;
      return p;
    }
  );

  // Ollie Watkins -> Al-Hilal (from Aston Villa, Aug 2026)
  ensureVerifiedNewPlayer(
    'al_hilal_v26_dec_olliewatkins',
    ['ollie watkins'],
    () => {
      const p = makeRealPlayer(
        'al_hilal_v26_dec_olliewatkins',
        'Ollie Watkins',
        'al_hilal',
        'ST',
        30,
        'イングランド',
        84,
        84,
        50000000,
        240000,
        11,
        '右',
        'ラインブレイカー',
        ['CF', 'LW']
      );
      p.birthDate = '1995-12-30';
      p.contractYears = 4;
      p.contractYearsRemaining = 4;
      return p;
    }
  );

  // Gabriel Martinelli -> Al-Hilal (from Arsenal, Sep 2026)
  ensureVerifiedNewPlayer(
    'al_hilal_v26_dec_gabrielmartinelli',
    ['gabriel martinelli'],
    () => {
      const p = makeRealPlayer(
        'al_hilal_v26_dec_gabrielmartinelli',
        'Gabriel Martinelli',
        'al_hilal',
        'LW',
        25,
        'ブラジル',
        84,
        87,
        62000000,
        260000,
        7,
        '右',
        '俊足ドリブラー',
        ['RW', 'ST', 'LM']
      );
      p.birthDate = '2001-06-18';
      p.contractYears = 4;
      p.contractYearsRemaining = 4;
      return p;
    }
  );

  // Ansu Fati -> AS Monaco (permanent from Barcelona, Jun 30, 2026)
  ensureVerifiedNewPlayer(
    'monaco_v26_dec_ansufati',
    ['ansu fati'],
    () => {
      const p = makeRealPlayer(
        'monaco_v26_dec_ansufati',
        'Ansu Fati',
        'monaco',
        'LW',
        24,
        'スペイン',
        78,
        82,
        16000000,
        75000,
        10,
        '右',
        'ゴールゲッター',
        ['ST', 'RW']
      );
      p.birthDate = '2002-10-31';
      p.contractYears = 4;
      p.contractYearsRemaining = 4;
      return p;
    }
  );

  // Moussa Diaby -> Bayer 04 Leverkusen (Sep 1, 2026)
  ensureVerifiedNewPlayer(
    'leverkusen_v26_dec_moussadiaby',
    ['moussa diaby'],
    () => {
      const p = makeRealPlayer(
        'leverkusen_v26_dec_moussadiaby',
        'Moussa Diaby',
        'leverkusen',
        'RW',
        27,
        'フランス',
        83,
        84,
        34000000,
        145000,
        19,
        '左',
        'スピードスター',
        ['LW', 'RM', 'CF']
      );
      p.birthDate = '1999-07-07';
      p.contractYears = 5;
      p.contractYearsRemaining = 5;
      return p;
    }
  );

  // Mykhailo Mudryk -> Tottenham Hotspur (loan from Chelsea, Sep 1, 2026)
  ensureVerifiedNewPlayer(
    'tottenham_v26_dec_mykhailomudryk',
    ['mykhailo mudryk', 'mudryk'],
    () => {
      const p = makeRealPlayer(
        'tottenham_v26_dec_mykhailomudryk',
        'Mykhailo Mudryk',
        'tottenham',
        'LW',
        25,
        'ウクライナ',
        78,
        83,
        28000000,
        95000,
        16,
        '右',
        '俊足ドリブラー',
        ['LM', 'RW']
      );
      p.birthDate = '2001-01-05';
      p.isLoaned = true;
      p.loanFromClubId = 'chelsea';
      p.parentClubId = 'chelsea';
      p.contractYears = 1;
      p.contractYearsRemaining = 1;
      return p;
    }
  );

  // Aleksandar Stanković -> Inter Milano (buyback from Club Brugge)
  ensureVerifiedNewPlayer(
    'inter_v26_dec_aleksandarstankovic',
    ['aleksandar stanković', 'aleksandar stankovic'],
    () => {
      const p = makeRealPlayer(
        'inter_v26_dec_aleksandarstankovic',
        'Aleksandar Stanković',
        'inter',
        'CDM',
        21,
        'セルビア',
        75,
        84,
        18000000,
        42000,
        25,
        '右',
        'アンカー',
        ['CM', 'CB']
      );
      p.birthDate = '2005-08-03';
      p.contractYears = 5;
      p.contractYearsRemaining = 5;
      return p;
    }
  );

  // Giannis Konstantelias -> Borussia Dortmund (from PAOK, Aug 2026)
  ensureVerifiedNewPlayer(
    'dortmund_v26_dec_gianniskonstantelias',
    ['konstantelias'],
    () => {
      const p = makeRealPlayer(
        'dortmund_v26_dec_gianniskonstantelias',
        'Giannis Konstantelias',
        'dortmund',
        'CAM',
        23,
        'ギリシャ',
        79,
        86,
        28000000,
        65000,
        10,
        '右',
        'チャンスメイカー',
        ['LW', 'CM']
      );
      p.birthDate = '2003-03-05';
      p.contractYears = 5;
      p.contractYearsRemaining = 5;
      return p;
    }
  );

  // Yan Matheus -> Kashima Antlers (Jul 20, 2026, from Qatar SC)
  ensureVerifiedNewPlayer(
    'kashima-antlers_v26_dec_yanmatheus',
    ['ヤン マテウス', 'ヤン・マテウス', 'yan matheus'],
    () => {
      const p = makeRealPlayer(
        'kashima-antlers_v26_dec_yanmatheus',
        'ヤン・マテウス (Yan Matheus)',
        'kashima-antlers',
        'RW',
        28,
        'ブラジル',
        74,
        75,
        2200000,
        18000,
        11,
        '左',
        '俊足ドリブラー',
        ['RM', 'LW']
      );
      p.birthDate = '1998-09-04';
      p.contractYears = 3;
      p.contractYearsRemaining = 3;
      return p;
    }
  );

  // Kota Mizunuma -> Urawa Reds (Jun 2026, from Newcastle Jets)
  ensureVerifiedNewPlayer(
    'urawa-reds_v26_dec_kotamizunuma',
    ['水沼宏太', '水沼 宏太', 'kota mizunuma'],
    () => {
      const p = makeRealPlayer(
        'urawa-reds_v26_dec_kotamizunuma',
        '水沼 宏太 (Kota Mizunuma)',
        'urawa-reds',
        'RM',
        36,
        '日本',
        70,
        70,
        350000,
        9000,
        8,
        '右',
        'チャンスメイカー',
        ['RW', 'CM']
      );
      p.birthDate = '1990-02-22';
      p.contractYears = 2;
      p.contractYearsRemaining = 2;
      return p;
    }
  );

  // Miki Yamane -> Urawa Reds (Aug 2026, from LA Galaxy)
  ensureVerifiedNewPlayer(
    'urawa-reds_v26_dec_mikiyamane',
    ['山根視来', '山根 視来', 'miki yamane'],
    () => {
      const p = makeRealPlayer(
        'urawa-reds_v26_dec_mikiyamane',
        '山根 視来 (Miki Yamane)',
        'urawa-reds',
        'RB',
        33,
        '日本',
        73,
        73,
        1000000,
        14000,
        6,
        '右',
        '攻撃的SB',
        ['RWB', 'RM']
      );
      p.birthDate = '1993-12-22';
      p.contractYears = 3;
      p.contractYearsRemaining = 3;
      return p;
    }
  );

  // Issei Takahashi -> Vissel Kobe (Jul 28, 2026, from JEF United Chiba)
  ensureVerifiedNewPlayer(
    'vissel-kobe_v26_dec_isseitakahashi',
    ['髙橋壱晟', '高橋壱晟', '髙橋 壱晟', '高橋 壱晟', 'issei takahashi'],
    () => {
      const p = makeRealPlayer(
        'vissel-kobe_v26_dec_isseitakahashi',
        '髙橋 壱晟 (Issei Takahashi)',
        'vissel-kobe',
        'CM',
        28,
        '日本',
        71,
        72,
        850000,
        11000,
        14,
        '右',
        'ボックストゥボックス',
        ['CDM', 'CAM']
      );
      p.birthDate = '1998-04-20';
      p.contractYears = 3;
      p.contractYearsRemaining = 3;
      return p;
    }
  );

  // Derik Lacerda -> Kawasaki Frontale (Jul 28, 2026, from Cuiabá EC)
  ensureVerifiedNewPlayer(
    'kawasaki-frontale_v26_dec_deriklacerda',
    ['デリキ・ラセルダ', 'デリキ ラセルダ', 'derik lacerda'],
    () => {
      const p = makeRealPlayer(
        'kawasaki-frontale_v26_dec_deriklacerda',
        'デリキ・ラセルダ (Derik Lacerda)',
        'kawasaki-frontale',
        'ST',
        27,
        'ブラジル',
        73,
        75,
        1600000,
        16000,
        9,
        '右',
        'ターゲットマン',
        ['CF', 'LW']
      );
      p.birthDate = '1999-09-27';
      p.contractYears = 3;
      p.contractYearsRemaining = 3;
      return p;
    }
  );

  // ============================================================================
  // STEP 4.9: Official 2026-12-28 First-Team Squad Sync (19 clubs / 6 leagues)
  // ============================================================================
  applyOfficialSquadSync2026_12_28(registry, clubsMap, movePlayer, removePlayer);

  // ============================================================================
  // STEP 4.95: Live Official 2026-12-28 Squad Sync (110 clubs: PL/BL1/BL2/J1/J2/J3)
  // ============================================================================
  applyOfficialLiveSync2026_12_28(registry, clubsMap, movePlayer, removePlayer);

  // ============================================================================
  // STEP 4.98: Restore Verified 2026-12-29 Players From free_agent to Loaded Clubs
  // ============================================================================
  applyFreeAgentClubRestore2026_12_28(registry, clubsMap, movePlayer, removePlayer);

  // ============================================================================
  // STEP 5: Guarantee Unique Squad Shirt Numbers Within Every Club (1..99)
  // ============================================================================
  deduplicateClubShirtNumbers(registry);

  // Clean up unused helper warnings safely via invariant check
  void ALLOWED_DISTINCT_HOMONYMS;
  void areAllowedDistinctHomonyms;
  void rebuildTokenIndex;
}

export function deduplicateClubShirtNumbers(registry: Record<string, Player>): void {
  const playersGroupedByClub = new Map<string, Player[]>();
  Object.values(registry).forEach(p => {
    if (!p.clubId || p.clubId === 'free_agent') return;
    const arr = playersGroupedByClub.get(p.clubId);
    if (arr) arr.push(p);
    else playersGroupedByClub.set(p.clubId, [p]);
  });

  playersGroupedByClub.forEach(clubPlayers => {
    // Higher OVR keeps their assigned number first
    const sorted = [...clubPlayers].sort((a, b) => b.ovr - a.ovr || a.id.localeCompare(b.id));
    const usedNums = new Set<number>();
    sorted.forEach(p => {
      const num = Number(p.shirtNumber) || 0;
      if (num >= 1 && num <= 99 && !usedNums.has(num)) {
        usedNums.add(num);
        return;
      }
      const gkPreferred = [1, 12, 13, 22, 23, 25, 31, 32, 33, 40, 41, 49, 50];
      const outfieldStart = p.ovr >= 80 ? 2 : 14;
      let assigned = 0;
      if (p.position === 'GK') {
        assigned = gkPreferred.find(n => !usedNums.has(n)) || 0;
      }
      if (!assigned) {
        for (let n = outfieldStart; n <= 99; n++) {
          if (p.position !== 'GK' && n === 1) continue;
          if (!usedNums.has(n)) {
            assigned = n;
            break;
          }
        }
      }
      if (!assigned) {
        for (let n = 1; n <= 99; n++) {
          if (!usedNums.has(n)) {
            assigned = n;
            break;
          }
        }
      }
      if (assigned > 0) {
        usedNums.add(assigned);
        p.shirtNumber = assigned;
      }
    });
  });
}

