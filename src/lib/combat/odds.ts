/**
 * Battle odds by simulation, following the Rules Reference: a die (d10) hits when it rolls the
 * unit's combat value or higher.
 *
 * Space combat: space cannon offense, then anti-fighter barrage in round 1, then rounds until one
 * side has no ships. Ground combat: bombardment and space cannon defense, then rounds until one
 * side has no ground forces. Retreats, action cards and faction abilities are not modelled; a flat
 * per-side modifier covers things like a nebula (+1 to the defender) or Morale Boost.
 */

export type ShipType = 'fighter' | 'destroyer' | 'cruiser' | 'carrier' | 'dreadnought' | 'warSun' | 'flagship';
export type GroundType = 'infantry' | 'mech';
export type UnitType = ShipType | GroundType;

export const SHIP_TYPES: ShipType[] = ['fighter', 'destroyer', 'cruiser', 'carrier', 'dreadnought', 'warSun', 'flagship'];
export const GROUND_TYPES: GroundType[] = ['infantry', 'mech'];

export const UNIT_LABELS: Record<UnitType, string> = {
  fighter: 'Fighter',
  destroyer: 'Destroyer',
  cruiser: 'Cruiser',
  carrier: 'Carrier',
  dreadnought: 'Dreadnought',
  warSun: 'War Sun',
  flagship: 'Flagship',
  infantry: 'Infantry',
  mech: 'Mech',
};

/** Units whose upgrade changes their combat numbers. */
export const UPGRADABLE: UnitType[] = ['fighter', 'destroyer', 'cruiser', 'infantry'];

interface UnitStats {
  combat: number;
  dice: number;
  sustain: boolean;
  /** Anti-fighter barrage: [hits on, dice]. */
  afb?: [number, number];
  /** Bombardment: [hits on, dice]. */
  bombard?: [number, number];
}

/** Base and upgraded stats (PoK unit cards). War suns need the technology to exist at all. */
export function unitStats(type: UnitType, upgraded: boolean, flagship?: { combat: number; dice: number }): UnitStats {
  switch (type) {
    case 'fighter':
      return { combat: upgraded ? 8 : 9, dice: 1, sustain: false };
    case 'destroyer':
      return { combat: upgraded ? 8 : 9, dice: 1, sustain: false, afb: upgraded ? [6, 3] : [9, 2] };
    case 'cruiser':
      return { combat: upgraded ? 6 : 7, dice: 1, sustain: false };
    case 'carrier':
      return { combat: 9, dice: 1, sustain: false };
    case 'dreadnought':
      // Dreadnought II changes move and Direct Hit immunity, not combat.
      return { combat: 5, dice: 1, sustain: true, bombard: [5, 1] };
    case 'warSun':
      return { combat: 3, dice: 3, sustain: true, bombard: [3, 3] };
    case 'flagship':
      return { combat: flagship?.combat ?? 7, dice: flagship?.dice ?? 2, sustain: true };
    case 'infantry':
      return { combat: upgraded ? 7 : 8, dice: 1, sustain: false };
    case 'mech':
      return { combat: 6, dice: 1, sustain: true };
  }
}

export interface SideInput {
  units: Partial<Record<UnitType, number>>;
  upgrades: Partial<Record<UnitType, boolean>>;
  flagship?: { combat: number; dice: number };
  /** PDS that can fire space cannon into this combat. */
  pds?: number;
  pdsUpgraded?: boolean;
  /** Added to every combat roll this side makes (not to AFB, bombardment or space cannon). */
  modifier?: number;
}

export interface BattleInput {
  kind: 'space' | 'ground';
  attacker: SideInput;
  defender: SideInput;
  /** Ground only: the defender's planet has a Planetary Shield (blocks bombardment except from war suns). */
  planetaryShield?: boolean;
}

export interface OddsResult {
  trials: number;
  attackerWins: number;
  defenderWins: number;
  draws: number;
  averageRounds: number;
  /** Average units left on each side, by type, across all trials. */
  attackerSurvivors: Partial<Record<UnitType, number>>;
  defenderSurvivors: Partial<Record<UnitType, number>>;
}

interface Unit {
  type: UnitType;
  combat: number;
  dice: number;
  sustain: boolean;
  damaged: boolean;
  afb?: [number, number];
  bombard?: [number, number];
}

/** Cheapest first, so the side keeps its strongest units. */
const LOSS_ORDER: UnitType[] = ['fighter', 'infantry', 'destroyer', 'carrier', 'cruiser', 'mech', 'dreadnought', 'flagship', 'warSun'];

export type Rng = () => number;

/** Small seeded generator so tests are repeatable. */
export function seededRng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const d10 = (rng: Rng) => Math.floor(rng() * 10) + 1;

function rollHits(rng: Rng, dice: number, hitsOn: number, modifier = 0): number {
  let hits = 0;
  for (let i = 0; i < dice; i++) if (d10(rng) + modifier >= hitsOn) hits++;
  return hits;
}

function build(side: SideInput, types: UnitType[]): Unit[] {
  const out: Unit[] = [];
  for (const type of types) {
    const n = Math.max(0, Math.floor(side.units[type] ?? 0));
    const stats = unitStats(type, !!side.upgrades[type], side.flagship);
    for (let i = 0; i < n; i++) out.push({ type, ...stats, damaged: false });
  }
  return out;
}

/** Use sustain damage first, then destroy the cheapest units. Returns the units left. */
function assignHits(units: Unit[], hits: number, only?: UnitType[]): Unit[] {
  let left = hits;
  for (const u of units) {
    if (left === 0) break;
    if (only && !only.includes(u.type)) continue;
    if (u.sustain && !u.damaged) {
      u.damaged = true;
      left--;
    }
  }
  if (left === 0) return units;
  const order = [...units].sort((a, b) => LOSS_ORDER.indexOf(a.type) - LOSS_ORDER.indexOf(b.type));
  const dead = new Set<Unit>();
  for (const u of order) {
    if (left === 0) break;
    if (only && !only.includes(u.type)) continue;
    dead.add(u);
    left--;
  }
  return units.filter((u) => !dead.has(u));
}

function combatRoll(rng: Rng, units: Unit[], modifier: number): number {
  let hits = 0;
  for (const u of units) hits += rollHits(rng, u.dice, u.combat, modifier);
  return hits;
}

function spaceCannon(rng: Rng, side: SideInput): number {
  return rollHits(rng, side.pds ?? 0, side.pdsUpgraded ? 5 : 6);
}

const MAX_ROUNDS = 50;

export function simulateOnce(input: BattleInput, rng: Rng) {
  const space = input.kind === 'space';
  const types: UnitType[] = space ? SHIP_TYPES : GROUND_TYPES;
  let att = build(input.attacker, types);
  let def = build(input.defender, types);
  const am = input.attacker.modifier ?? 0;
  const dm = input.defender.modifier ?? 0;

  if (space) {
    // Space cannon offense, both sides at once.
    const aSc = spaceCannon(rng, input.attacker);
    const dSc = spaceCannon(rng, input.defender);
    att = assignHits(att, dSc);
    def = assignHits(def, aSc);
  } else {
    // Bombardment from the attacker's ships in orbit, then space cannon defense from the planet's PDS.
    const ships = build(input.attacker, SHIP_TYPES);
    let bombardHits = 0;
    for (const s of ships) {
      if (!s.bombard) continue;
      if (input.planetaryShield && s.type !== 'warSun') continue;
      bombardHits += rollHits(rng, s.bombard[1], s.bombard[0]);
    }
    def = assignHits(def, bombardHits);
    att = assignHits(att, spaceCannon(rng, input.defender));
  }

  let rounds = 0;
  while (att.length && def.length && rounds < MAX_ROUNDS) {
    rounds++;
    if (space && rounds === 1) {
      const aAfb = att.reduce((h, u) => h + (u.afb ? rollHits(rng, u.afb[1], u.afb[0]) : 0), 0);
      const dAfb = def.reduce((h, u) => h + (u.afb ? rollHits(rng, u.afb[1], u.afb[0]) : 0), 0);
      att = assignHits(att, dAfb, ['fighter']);
      def = assignHits(def, aAfb, ['fighter']);
      if (!att.length || !def.length) break;
    }
    const aHits = combatRoll(rng, att, am);
    const dHits = combatRoll(rng, def, dm);
    att = assignHits(att, dHits);
    def = assignHits(def, aHits);
  }

  return { attacker: att, defender: def, rounds };
}

export function calculateOdds(input: BattleInput, trials = 5000, rng: Rng = Math.random): OddsResult {
  const result: OddsResult = {
    trials,
    attackerWins: 0,
    defenderWins: 0,
    draws: 0,
    averageRounds: 0,
    attackerSurvivors: {},
    defenderSurvivors: {},
  };
  let rounds = 0;
  for (let i = 0; i < trials; i++) {
    const r = simulateOnce(input, rng);
    rounds += r.rounds;
    const a = r.attacker.length > 0;
    const d = r.defender.length > 0;
    if (a && !d) result.attackerWins++;
    else if (d && !a) result.defenderWins++;
    else result.draws++;
    for (const u of r.attacker) result.attackerSurvivors[u.type] = (result.attackerSurvivors[u.type] ?? 0) + 1;
    for (const u of r.defender) result.defenderSurvivors[u.type] = (result.defenderSurvivors[u.type] ?? 0) + 1;
  }
  result.averageRounds = rounds / trials;
  for (const side of [result.attackerSurvivors, result.defenderSurvivors]) {
    for (const k of Object.keys(side) as UnitType[]) side[k] = side[k]! / trials;
  }
  return result;
}
