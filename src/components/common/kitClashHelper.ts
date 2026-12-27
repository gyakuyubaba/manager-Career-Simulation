import { Club } from '../../types/game';
import { getContrastInkColor } from './FootballVisuals';

interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface ResolvedMatchKits {
  homeColor: string;
  homeInk: '#0f172a' | '#ffffff';
  awayColor: string;
  awayInk: '#0f172a' | '#ffffff';
  awayUsingSecondKit: boolean;
  awayUsingFallbackKit: boolean;
}

const FALLBACK_AWAY_KITS = ['#f8fafc', '#0f172a', '#facc15', '#38bdf8', '#a855f7'];
const TURF_GREEN: RGB = { r: 26, g: 102, b: 56 };
/** Perceptual redmean RGB distance threshold below which two kits clash visually */
const CLASH_THRESHOLD = 165;

function parseHexToRgb(hex?: string): RGB | null {
  if (!hex || typeof hex !== 'string') return null;
  const cleaned = hex.trim().replace('#', '');
  const full =
    /^[0-9a-fA-F]{3}$/.test(cleaned)
      ? cleaned
          .split('')
          .map(c => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16)
  };
}

/**
 * Perceptual "redmean" RGB color distance (0..~765).
 * Much better than naive Euclidean distance for detecting red-vs-red,
 * dark-blue-vs-black, and white-vs-cream football kit clashes.
 */
export function colorDistance(hexA?: string, hexB?: string): number {
  const a = parseHexToRgb(hexA);
  const b = parseHexToRgb(hexB);
  if (!a || !b) return 999;
  const rMean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db
  );
}

function turfDistance(hex: string): number {
  const c = parseHexToRgb(hex);
  if (!c) return 999;
  const dr = c.r - TURF_GREEN.r;
  const dg = c.g - TURF_GREEN.g;
  const db = c.b - TURF_GREEN.b;
  return Math.sqrt(2 * dr * dr + 4 * dg * dg + 2 * db * db);
}

/**
 * Resolves Home and Away match jersey colors, automatically switching the Away
 * team to their 2nd kit (`secondaryColor`) when primary colors clash (e.g. Red vs Red),
 * and falling back to a crisp high-contrast 3rd kit if the 2nd kit also clashes.
 */
export function resolveMatchKitColors(
  homeClub: Pick<Club, 'primaryColor' | 'secondaryColor'> | undefined,
  awayClub: Pick<Club, 'primaryColor' | 'secondaryColor'> | undefined
): ResolvedMatchKits {
  const homeColor = homeClub?.primaryColor || '#2563eb';
  const awayPrimary = awayClub?.primaryColor || '#dc2626';
  const awaySecondary = awayClub?.secondaryColor;

  const homeInk = getContrastInkColor(homeColor);

  // Primary vs Primary clearly distinguishable
  if (colorDistance(homeColor, awayPrimary) >= CLASH_THRESHOLD) {
    return {
      homeColor,
      homeInk,
      awayColor: awayPrimary,
      awayInk: getContrastInkColor(awayPrimary),
      awayUsingSecondKit: false,
      awayUsingFallbackKit: false
    };
  }

  // Primary clashes (e.g. Red vs Red) → prefer Away 2nd kit!
  if (
    awaySecondary &&
    colorDistance(homeColor, awaySecondary) >= CLASH_THRESHOLD &&
    turfDistance(awaySecondary) >= 110
  ) {
    return {
      homeColor,
      homeInk,
      awayColor: awaySecondary,
      awayInk: getContrastInkColor(awaySecondary),
      awayUsingSecondKit: true,
      awayUsingFallbackKit: false
    };
  }

  // Fallback 3rd kit with maximum perceptual separation from Home primary + turf
  let best = FALLBACK_AWAY_KITS[0];
  let bestScore = -1;
  for (const cand of FALLBACK_AWAY_KITS) {
    const score = colorDistance(homeColor, cand) * 0.8 + turfDistance(cand) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return {
    homeColor,
    homeInk,
    awayColor: best,
    awayInk: getContrastInkColor(best),
    awayUsingSecondKit: true,
    awayUsingFallbackKit: true
  };
}
