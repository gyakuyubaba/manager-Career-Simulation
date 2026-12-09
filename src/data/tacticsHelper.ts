import { Club, Player, Position, TeamTactics } from '../types/game';
import { updateTacticsFormation } from '../engine/tacticsEngine';

export function getDefaultTacticsForClub(club: Club, players: Record<string, Player>): TeamTactics {
  const clubPlayers = club.playerIds.map(id => players[id]).filter(Boolean);

  // Sort players by OVR descending
  const sorted = [...clubPlayers].sort((a, b) => b.ovr - a.ovr);

  // CRITICAL REQUIREMENT: Complete separation of GK and Outfield players
  // GKs must NEVER be assigned to outfield positions (CB, LB, RB, etc.)
  const gks = sorted.filter(p => p.position === 'GK');
  const outfield = sorted.filter(p => p.position !== 'GK');

  // Starter GK: highest OVR GK
  const starterGk = gks[0] || sorted[0];
  // Bench GK: 2nd highest OVR GK (guaranteed backup GK on bench)
  const benchGk = gks.find(p => p.id !== starterGk?.id);
  // Reserve GKs: 3rd+ GK (reserves / out of squad)
  const reserveGks = gks.filter(p => p.id !== starterGk?.id && p.id !== benchGk?.id);

  // Position slots for outfield ONLY
  const defs = outfield.filter(p => ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position));
  const mids = outfield.filter(p => ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p.position));
  const fwds = outfield.filter(p => ['ST', 'CF', 'LW', 'RW'].includes(p.position));

  // Pick starters with preferred positions (STRICTLY FROM OUTFIELD!)
  const rb = defs.find(p => p.position === 'RB' || p.position === 'RWB') || defs[0] || outfield[0];
  const cb1 = defs.find(p => p.position === 'CB' && p.id !== rb?.id) || defs.find(p => p.id !== rb?.id) || outfield.find(p => p.id !== rb?.id);
  const cb2 = defs.find(p => p.position === 'CB' && p.id !== rb?.id && p.id !== cb1?.id) || defs.find(p => p.id !== rb?.id && p.id !== cb1?.id) || outfield.find(p => p.id !== rb?.id && p.id !== cb1?.id);
  const lb = defs.find(p => (p.position === 'LB' || p.position === 'LWB') && p.id !== rb?.id && p.id !== cb1?.id && p.id !== cb2?.id) || defs.find(p => p.id !== rb?.id && p.id !== cb1?.id && p.id !== cb2?.id) || outfield.find(p => p.id !== rb?.id && p.id !== cb1?.id && p.id !== cb2?.id);

  const cdm = mids.find(p => p.position === 'CDM') || mids[0] || outfield[4];
  const cm1 = mids.find(p => (p.position === 'CM' || p.position === 'CAM') && p.id !== cdm?.id) || mids.find(p => p.id !== cdm?.id) || outfield[5];
  const cm2 = mids.find(p => p.id !== cdm?.id && p.id !== cm1?.id) || mids.find(p => p.id !== cdm?.id && p.id !== cm1?.id) || outfield[6];

  const rw = fwds.find(p => p.position === 'RW' || p.position === 'RM') || fwds[0] || outfield[7];
  const st = fwds.find(p => (p.position === 'ST' || p.position === 'CF') && p.id !== rw?.id) || fwds.find(p => p.id !== rw?.id) || outfield[8];
  const lw = fwds.find(p => (p.position === 'LW' || p.position === 'LM') && p.id !== rw?.id && p.id !== st?.id) || fwds.find(p => p.id !== rw?.id && p.id !== st?.id) || outfield[9];

  const starterCandidates = [
    { p: starterGk, pos: 'GK' as Position, x: 50, y: 92 },
    { p: rb, pos: 'RB' as Position, x: 85, y: 72 },
    { p: cb1, pos: 'CB' as Position, x: 63, y: 75 },
    { p: cb2, pos: 'CB' as Position, x: 37, y: 75 },
    { p: lb, pos: 'LB' as Position, x: 15, y: 72 },
    { p: cdm, pos: 'CDM' as Position, x: 50, y: 55 },
    { p: cm1, pos: 'CM' as Position, x: 70, y: 45 },
    { p: cm2, pos: 'CM' as Position, x: 30, y: 45 },
    { p: rw, pos: 'RW' as Position, x: 82, y: 25 },
    { p: st, pos: 'ST' as Position, x: 50, y: 20 },
    { p: lw, pos: 'LW' as Position, x: 18, y: 25 },
  ];

  const pickedIds = new Set<string>();
  const starters = starterCandidates.map((slot, idx) => {
    let chosen = slot.p;
    if (idx === 0) {
      chosen = starterGk || gks[0];
    } else {
      if (!chosen || pickedIds.has(chosen.id) || chosen.position === 'GK') {
        chosen = outfield.find(p => !pickedIds.has(p.id)) || outfield[0];
      }
    }
    if (chosen) pickedIds.add(chosen.id);
    return {
      playerId: chosen?.id || '',
      position: slot.pos,
      pitchX: slot.x,
      pitchY: slot.y
    };
  });

  // Bench: Always put benchGk on bench first, then remaining outfield up to 9
  const remainingOutfield = outfield.filter(p => !pickedIds.has(p.id));
  const benchIds: string[] = [];
  if (benchGk && !pickedIds.has(benchGk.id)) {
    benchIds.push(benchGk.id);
  }
  for (const op of remainingOutfield) {
    if (benchIds.length >= 9) break;
    benchIds.push(op.id);
  }

  // Reserves: Reserve GKs (bench out) + rest of outfield
  const benchSet = new Set(benchIds);
  const reserveIds: string[] = [];
  reserveGks.forEach(rg => {
    if (!pickedIds.has(rg.id) && !benchSet.has(rg.id)) {
      reserveIds.push(rg.id);
    }
  });
  remainingOutfield.forEach(op => {
    if (!benchSet.has(op.id)) {
      reserveIds.push(op.id);
    }
  });

  const baseTactics: TeamTactics = {
    formation: '4-3-3',
    lineup: {
      starters,
      bench: benchIds,
      reserves: reserveIds
    },
    instructions: {
      attackingStyle: 'ポゼッション・パス',
      defensiveStyle: 'ハイプレス',
      pressIntensity: '標準的',
      defensiveLine: 'ハイライン',
      tempo: '高速テンポ',
      counterUrgency: 'ボール奪取時即カウンター'
    },
    roles: {
      captainId: starters[2]?.playerId || starters[0]?.playerId,
      penaltyTakerId: starters[9]?.playerId || starters[8]?.playerId,
      freeKickTakerId: starters[6]?.playerId,
      cornerTakerId: starters[8]?.playerId
    }
  };

  if (club.currentFormation && club.currentFormation !== '4-3-3') {
    return updateTacticsFormation(baseTactics, club.currentFormation, players);
  }

  return baseTactics;
}
