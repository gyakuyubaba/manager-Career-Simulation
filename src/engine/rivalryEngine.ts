import { Club, GameWorldState, Player } from '../types/game';

export interface DerbyMeta {
  isRival: boolean;
  isDerby: boolean;
  derbyNameJa: string;
  derbyNameEn: string;
  derbyNameEs: string;
  intensity: 'legendary' | 'fierce' | 'regional';
}

export interface HeadToHeadRecord {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  recentMeetings: Array<{
    date: string;
    scoreStr: string;
    outcome: 'W' | 'D' | 'L';
    competitionName: string;
  }>;
}

export interface ReunionPlayerInfo {
  player: Player;
  side: 'opponent_ex_user' | 'user_ex_opponent';
  lastDate?: string;
}

const NAMED_DERBIES: Array<{
  a: string[];
  b: string[];
  ja: string;
  en: string;
  es: string;
  intensity: DerbyMeta['intensity'];
}> = [
  {
    a: ['barcelona', 'fc_barcelona'],
    b: ['real_madrid'],
    ja: 'エル・クラシコ',
    en: 'El Clásico',
    es: 'El Clásico',
    intensity: 'legendary'
  },
  {
    a: ['real_madrid'],
    b: ['atletico_madrid'],
    ja: 'マドリード・ダービー',
    en: 'Madrid Derby',
    es: 'Derbi Madrileño',
    intensity: 'fierce'
  },
  {
    a: ['arsenal'],
    b: ['tottenham', 'spurs'],
    ja: 'ノースロンドン・ダービー',
    en: 'North London Derby',
    es: 'Derbi del Norte de Londres',
    intensity: 'fierce'
  },
  {
    a: ['manchester_city', 'man_city'],
    b: ['manchester_united', 'man_utd'],
    ja: 'マンチェスター・ダービー',
    en: 'Manchester Derby',
    es: 'Derbi de Mánchester',
    intensity: 'fierce'
  },
  {
    a: ['liverpool'],
    b: ['manchester_united', 'man_utd'],
    ja: 'ノースウェスト・ダービー',
    en: 'North West Derby',
    es: 'Clásico del Noroeste',
    intensity: 'legendary'
  },
  {
    a: ['liverpool'],
    b: ['everton'],
    ja: 'マージーサイド・ダービー',
    en: 'Merseyside Derby',
    es: 'Derbi de Merseyside',
    intensity: 'fierce'
  },
  {
    a: ['ac_milan', 'milan'],
    b: ['inter_milan', 'inter'],
    ja: 'デルビー・デッラ・マドンニーナ',
    en: 'Derby della Madonnina',
    es: 'Derbi de la Madonnina',
    intensity: 'legendary'
  },
  {
    a: ['juventus'],
    b: ['inter_milan', 'inter'],
    ja: 'イタリア・ダービー',
    en: "Derby d'Italia",
    es: 'Derbi de Italia',
    intensity: 'legendary'
  },
  {
    a: ['bayern_munich', 'bayern'],
    b: ['borussia_dortmund', 'dortmund'],
    ja: 'デア・クラシカー',
    en: 'Der Klassiker',
    es: 'Der Klassiker',
    intensity: 'legendary'
  },
  {
    a: ['psg'],
    b: ['marseille'],
    ja: 'ル・クラスィク',
    en: 'Le Classique',
    es: 'Le Classique',
    intensity: 'legendary'
  },
  {
    a: ['benfica'],
    b: ['porto'],
    ja: 'オ・クラシコ',
    en: 'O Clássico',
    es: 'O Clássico',
    intensity: 'legendary'
  },
  {
    a: ['benfica'],
    b: ['sporting'],
    ja: 'リスボン・ダービー',
    en: 'Lisbon Derby',
    es: 'Derbi de Lisboa',
    intensity: 'fierce'
  },
  {
    a: ['fc_tokyo', 'tokyo'],
    b: ['kawasaki_frontale', 'kawasaki'],
    ja: '多摩川クラシコ',
    en: 'Tamagawa Clasico',
    es: 'Clásico de Tamagawa',
    intensity: 'fierce'
  },
  {
    a: ['gamba_osaka'],
    b: ['cerezo_osaka'],
    ja: '大阪ダービー',
    en: 'Osaka Derby',
    es: 'Derbi de Osaka',
    intensity: 'fierce'
  },
  {
    a: ['kashima_antlers'],
    b: ['urawa_reds'],
    ja: 'ナショナル・ダービー',
    en: 'J-League Classic',
    es: 'Clásico de la J-League',
    intensity: 'legendary'
  }
];

function matchClubAlias(clubId: string, aliases: string[]): boolean {
  const id = (clubId || '').toLowerCase();
  return aliases.some(a => id === a || id.includes(a));
}

export function getDerbyMeta(clubA?: Club | null, clubB?: Club | null): DerbyMeta | null {
  if (!clubA || !clubB || clubA.id === clubB.id) return null;

  for (const d of NAMED_DERBIES) {
    const ab = matchClubAlias(clubA.id, d.a) && matchClubAlias(clubB.id, d.b);
    const ba = matchClubAlias(clubB.id, d.a) && matchClubAlias(clubA.id, d.b);
    if (ab || ba) {
      return {
        isRival: true,
        isDerby: true,
        derbyNameJa: d.ja,
        derbyNameEn: d.en,
        derbyNameEs: d.es,
        intensity: d.intensity
      };
    }
  }

  const isListedRival = Boolean(
    clubA.rivalClubIds?.includes(clubB.id) || clubB.rivalClubIds?.includes(clubA.id)
  );
  if (isListedRival) {
    return {
      isRival: true,
      isDerby: true,
      derbyNameJa: 'ライバルダービー',
      derbyNameEn: 'Rivalry Derby',
      derbyNameEs: 'Derbi de Rivalidad',
      intensity: 'regional'
    };
  }

  return null;
}

export function getHeadToHeadRecord(
  state: GameWorldState,
  userClubId: string,
  oppClubId: string
): HeadToHeadRecord {
  const matches = (state.fixtures || [])
    .filter(
      f =>
        f.status === 'finished' &&
        ((f.homeClubId === userClubId && f.awayClubId === oppClubId) ||
          (f.homeClubId === oppClubId && f.awayClubId === userClubId))
    )
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;
  const recentMeetings: HeadToHeadRecord['recentMeetings'] = [];

  for (const m of matches) {
    const isHome = m.homeClubId === userClubId;
    const gf = isHome ? (m.homeScore ?? 0) : (m.awayScore ?? 0);
    const ga = isHome ? (m.awayScore ?? 0) : (m.homeScore ?? 0);
    goalsFor += gf;
    goalsAgainst += ga;
    let outcome: 'W' | 'D' | 'L' = 'D';
    if (gf > ga) {
      wins++;
      outcome = 'W';
    } else if (gf < ga) {
      losses++;
      outcome = 'L';
    } else {
      draws++;
    }
    if (recentMeetings.length < 5) {
      recentMeetings.push({
        date: m.date,
        scoreStr: `${gf}-${ga}`,
        outcome,
        competitionName: m.competitionName
      });
    }
  }

  return {
    played: matches.length,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    recentMeetings
  };
}

export function getFormerPlayerReunions(
  state: GameWorldState,
  userClubId: string,
  oppClubId: string
): ReunionPlayerInfo[] {
  const results: ReunionPlayerInfo[] = [];
  const seen = new Set<string>();
  const worldTransfers = state.transferHistory || [];

  const findLastClubLink = (player: Player, targetClubId: string): string | undefined => {
    if (Array.isArray(player.transferHistory)) {
      const hit = player.transferHistory.find(
        th => th.fromClubId === targetClubId || (th.toClubId === targetClubId && player.clubId !== targetClubId)
      );
      if (hit) return hit.date;
    }
    const worldHit = worldTransfers.find(
      tr =>
        tr.playerId === player.id &&
        (tr.sellerClubId === targetClubId || (tr.buyerClubId === targetClubId && player.clubId !== targetClubId))
    );
    return worldHit?.date;
  };

  for (const p of Object.values(state.players || {})) {
    if (!p || p.isRetired || seen.has(p.id)) continue;
    if (p.clubId === oppClubId) {
      const lastDate = findLastClubLink(p, userClubId);
      if (lastDate) {
        seen.add(p.id);
        results.push({ player: p, side: 'opponent_ex_user', lastDate });
      }
    } else if (p.clubId === userClubId) {
      const lastDate = findLastClubLink(p, oppClubId);
      if (lastDate) {
        seen.add(p.id);
        results.push({ player: p, side: 'user_ex_opponent', lastDate });
      }
    }
  }

  return results
    .sort((a, b) => (b.player.ovr || 0) - (a.player.ovr || 0))
    .slice(0, 6);
}
