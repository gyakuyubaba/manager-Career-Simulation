export type SupportedNameLanguage = 'ja' | 'en' | 'es';

const SURNAME_PARTICLES = new Set([
  'de',
  'da',
  'do',
  'dos',
  'das',
  'del',
  'della',
  'des',
  'du',
  'di',
  'van',
  'von',
  'der',
  'den',
  'ter',
  'ten',
  'te',
  'la',
  'le',
  'les',
  'el',
  'al',
  'st',
  'st.',
  'saint',
  'san',
  'ben',
  'bin',
  'ibn',
  'o',
  'mac',
  'mc'
]);

const GENERATIONAL_SUFFIXES = new Set(['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii', 'iv']);

const CJK_REGEX = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

interface DualScriptParts {
  primary: string;
  parenthetical: string | null;
}

function splitDualScriptName(rawName: string): DualScriptParts {
  const trimmed = String(rawName || '').trim();
  if (!trimmed) {
    return { primary: '', parenthetical: null };
  }
  const match = trimmed.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (match) {
    return {
      primary: match[1].trim(),
      parenthetical: match[2].trim()
    };
  }
  // Handle unclosed trailing parenthesis defensively without ever returning ")"
  const cleaned = trimmed.replace(/[()]/g, '').trim();
  return { primary: cleaned, parenthetical: null };
}

function extractLatinSurname(latinName: string): string {
  const tokens = latinName.replace(/[()]/g, '').trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return '';
  if (tokens.length === 1) return tokens[0];

  let endIdx = tokens.length - 1;
  // Keep generational suffix attached to surname (e.g., "Vinícius Jr." or "Silva Jr.")
  if (endIdx > 0 && GENERATIONAL_SUFFIXES.has(tokens[endIdx].toLowerCase())) {
    const startIdx = Math.max(0, endIdx - 1);
    let particleStart = startIdx;
    while (particleStart > 1 && SURNAME_PARTICLES.has(tokens[particleStart - 1].toLowerCase())) {
      particleStart--;
    }
    return tokens.slice(particleStart, endIdx + 1).join(' ');
  }

  let startIdx = endIdx;
  while (startIdx > 1 && SURNAME_PARTICLES.has(tokens[startIdx - 1].toLowerCase())) {
    startIdx--;
  }
  // Special case: 3+ token names where particle is at index 1 (e.g. "Kevin De Bruyne", "Virgil van Dijk")
  if (startIdx === endIdx && endIdx >= 2 && SURNAME_PARTICLES.has(tokens[endIdx - 1].toLowerCase())) {
    startIdx = endIdx - 1;
  }

  return tokens.slice(startIdx).join(' ');
}

function extractCjkSurname(cjkName: string): string {
  const cleaned = cjkName.replace(/[()]/g, '').trim();
  if (!cleaned) return '';
  // Split on standard space, ideographic space, or nakaguro dot
  const spaceParts = cleaned.split(/[\s\u3000]+/).filter(Boolean);
  if (spaceParts.length >= 2) {
    return spaceParts[0];
  }
  if (cleaned.includes('・')) {
    const dotParts = cleaned.split('・').filter(Boolean);
    if (dotParts.length > 0) {
      return dotParts[0];
    }
  }
  return cleaned;
}

/**
 * Formats a player's full display name cleanly for the active UI language
 * without modifying the canonical underlying player.name string.
 */
export function formatPlayerDisplayName(
  rawName: string | undefined | null,
  language: SupportedNameLanguage = 'ja'
): string {
  if (!rawName) return '';
  const { primary, parenthetical } = splitDualScriptName(rawName);
  if (!parenthetical) return primary;

  if (language === 'ja') {
    return primary || parenthetical;
  }
  // In English / Spanish, prefer the Latin parenthetical when primary is CJK
  if (CJK_REGEX.test(primary) && !CJK_REGEX.test(parenthetical)) {
    return parenthetical;
  }
  return primary || parenthetical;
}

/**
 * Formats a concise player surname / pitch badge label safely across Japanese,
 * European (including multi-word surnames like "De Bruyne", "van Dijk"),
 * mononyms ("Rodri", "Son"), and dual-script strings like
 * "藤本 寛也 (Kanya Fujimoto)" without ever leaving trailing parentheses.
 */
export function formatPlayerShortName(
  rawName: string | undefined | null,
  language: SupportedNameLanguage = 'ja'
): string {
  if (!rawName) return '';
  const { primary, parenthetical } = splitDualScriptName(rawName);

  if (language === 'ja') {
    const chosen = primary || parenthetical || '';
    if (!chosen) return '';
    if (CJK_REGEX.test(chosen)) {
      return extractCjkSurname(chosen);
    }
    return extractLatinSurname(chosen);
  }

  // English / Spanish
  if (parenthetical && !CJK_REGEX.test(parenthetical)) {
    return extractLatinSurname(parenthetical);
  }
  if (!primary) return '';
  if (CJK_REGEX.test(primary)) {
    return extractCjkSurname(primary);
  }
  return extractLatinSurname(primary);
}
