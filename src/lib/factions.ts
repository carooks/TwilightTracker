import { useEffect, useState } from 'react';

/** Where a faction comes from. 'te' is Thunder's Edge (which also brings in Council Keleres). */
export type FactionSource = 'base' | 'pok' | 'te' | 'ds';

export interface FactionInfo {
  id: string;
  name: string;
  source: FactionSource;
  homeSystem?: string;
  abilities?: string;
  commodities?: number | string;
  promissoryNote?: string;
  startingTech?: string;
  startingUnits?: string;
  factionTech?: string;
  flagship?: string;
  mech?: string;
  agent?: string;
  commander?: string;
  hero?: string;
  specialUnits?: string;
  breakthrough?: string;
}

export const SOURCE_LABELS: Record<FactionSource, string> = {
  base: 'Base game',
  pok: 'Prophecy of Kings',
  te: "Thunder's Edge",
  ds: 'Discordant Stars',
};

export const SOURCE_ORDER: FactionSource[] = ['base', 'pok', 'te', 'ds'];

/** Older spellings that saved games may still use. */
const ALIASES: Record<string, string> = {
  'the free systems pact': 'The Free Systems Compact',
  'the firmament': 'The Firmament / The Obsidian',
  'the obsidian': 'The Firmament / The Obsidian',
  'the keleres': 'The Council Keleres',
  'council keleres': 'The Council Keleres',
};

const KNOWN_COLORS = new Map<string, string>([
  ['The Arborec', '#22c55e'],
  ['The Barony of Letnev', '#dc2626'],
  ['The Clan of Saar', '#f59e0b'],
  ['The Embers of Muaat', '#f97316'],
  ['The Emirates of Hacan', '#fbbf24'],
  ['The Federation of Sol', '#3b82f6'],
  ['The Ghosts of Creuss', '#8b5cf6'],
  ['The L1Z1X Mindnet', '#64748b'],
  ['The Mentak Coalition', '#f43f5e'],
  ['The Naalu Collective', '#84cc16'],
  ['The Nekro Virus', '#7c3aed'],
  ["Sardakk N'orr", '#ef4444'],
  ['The Universities of Jol-Nar', '#06b6d4'],
  ['The Winnu', '#eab308'],
  ['The Xxcha Kingdom', '#10b981'],
  ['The Yin Brotherhood', '#6366f1'],
  ['The Yssaril Tribes', '#14b8a6'],
  ['The Argent Flight', '#cbd5e1'],
  ['The Empyrean', '#a78bfa'],
  ['The Mahact Gene-Sorcerers', '#be123c'],
  ['The Naaz-Rokha Alliance', '#65a30d'],
  ['The Nomad', '#78716c'],
  ['The Titans of Ul', '#0ea5e9'],
  ["The Vuil'raith Cabal", '#991b1b'],
  ['The Augurs of Ilyxum', '#8b5cf6'],
  ['The Bentor Conglomerate', '#f59e0b'],
  ['The Berserkers of Kjalengard', '#dc2626'],
  ['The Celdauri Trade Confederation', '#fbbf24'],
  ['The Cheiran Hordes', '#ef4444'],
  ['The Collegium of Science', '#06b6d4'],
  ['The Dih-Mohn Flotilla', '#64748b'],
  ['The Edyn Mandate', '#10b981'],
  ['The Florzen Profiteers', '#84cc16'],
  ['The Free Systems Pact', '#cbd5e1'],
  ['The Ghemina Raiders', '#f43f5e'],
  ['The Ghoti Wayfarers', '#0ea5e9'],
  ['The Gledge Union', '#eab308'],
  ['The Glimmer of Mortheus', '#a78bfa'],
  ['The Kortali Tribunal', '#78716c'],
  ['The Kyro Sodality', '#14b8a6'],
  ["The L'tokk Khrask", '#991b1b'],
  ['The Li-Zho Dynasty', '#be123c'],
  ['The Mirveda Protectorate', '#22c55e'],
  ['The Monks of Kolume', '#6366f1'],
  ['The Myko-Mentori', '#65a30d'],
  ['The Nivyn Star Kings', '#7c3aed'],
  ['The Olradin League', '#3b82f6'],
  ["The Roh'Dhna Mechatronics", '#f97316'],
  ['The Savages of Cymiae', '#f59e0b'],
  ['The Shipwrights of Axis', '#64748b'],
  ['The Tnelis Syndicate', '#fbbf24'],
  ['The Vaden Banking Clans', '#10b981'],
  ['The Vaylerian Scourge', '#dc2626'],
  ['The Zelian Purifier', '#8b5cf6'],  ['The Council Keleres', '#facc15'],
  ['The Crimson Rebellion', '#b91c1c'],
  ['The Deepwrought Scholarate', '#0891b2'],
  ['The Firmament / The Obsidian', '#4c1d95'],
  ['Last Bastion', '#e2e8f0'],
  ['The Ral Nel Consortium', '#d97706'],
]);

const FALLBACK_COLORS = ['#22c55e', '#3b82f6', '#f97316', '#a78bfa', '#14b8a6', '#f43f5e', '#eab308', '#64748b'];

/** Lower-case, drop a leading "The", unify apostrophes and strip punctuation, so "xxcha" finds "The Xxcha Kingdom". */
export function normalizeFactionName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/^the\s+/, '')
    .replace(/[^a-z0-9']+/g, ' ')
    .trim();
}

/** Find a faction by a stored or typed name. Exact (normalized) match first, then a unique partial match. */
export function findFaction(factions: FactionInfo[], name: string | null | undefined): FactionInfo | undefined {
  if (!name) return undefined;
  const alias = ALIASES[name.trim().toLowerCase()];
  const key = normalizeFactionName(alias ?? name);
  if (!key) return undefined;
  const exact = factions.find((f) => normalizeFactionName(f.name) === key);
  if (exact) return exact;
  const partial = factions.filter((f) => normalizeFactionName(f.name).includes(key));
  return partial.length === 1 ? partial[0] : undefined;
}

/** Search for the picker: every word typed must appear in the name. */
export function searchFactions(factions: FactionInfo[], query: string): FactionInfo[] {
  const words = normalizeFactionName(query).split(' ').filter(Boolean);
  if (words.length === 0) return factions;
  return factions.filter((f) => {
    const n = normalizeFactionName(f.name);
    return words.every((w) => n.includes(w));
  });
}

export function factionColor(name: string): string {
  const known = KNOWN_COLORS.get(name);
  if (known) return known;
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

let cache: Promise<FactionInfo[]> | null = null;

/** The faction data is about 170KB, so it loads in its own chunk the first time something needs it. */
export function loadFactions(): Promise<FactionInfo[]> {
  if (!cache) {
    cache = import('../data/factions.json').then((m) => (m.default as { factions: FactionInfo[] }).factions);
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}

export function useFactions(): FactionInfo[] | null {
  const [factions, setFactions] = useState<FactionInfo[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadFactions()
      .then((list) => alive && setFactions(list))
      .catch((err) => console.error('Could not load faction data', err));
    return () => {
      alive = false;
    };
  }, []);
  return factions;
}
