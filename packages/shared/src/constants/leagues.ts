import type { ChestType } from '../types/economy.js';

export type LeagueId = 'rank_e' | 'rank_c' | 'rank_a' | 'rank_s' | 'shadow_king';

export interface LeagueRewardDef {
  gold?: number;
  crystals?: number;
  chestType?: ChestType;
}

export interface LeagueDef {
  id: LeagueId;
  order: number;
  nameFa: string;
  shortLabelFa: string;
  tierLabelFa: string;
  icon: string;
  minTrophies: number;
  maxTrophies: number | null;
  badgeColorClass: string;
  accentHex: string;
  reward: LeagueRewardDef | null;
}

export const LEAGUES: readonly LeagueDef[] = [
  {
    id: 'rank_e',
    order: 0,
    nameFa: 'رنک E - برنزی',
    shortLabelFa: 'رنک E',
    tierLabelFa: 'برنزی',
    icon: 'medal_bronze',
    minTrophies: 0,
    maxTrophies: 199,
    badgeColorClass: 'bg-amber-900/60 border-amber-600/60 text-amber-200',
    accentHex: '#b45309',
    reward: null,
  },
  {
    id: 'rank_c',
    order: 1,
    nameFa: 'رنک C - نقره‌ای',
    shortLabelFa: 'رنک C',
    tierLabelFa: 'نقره‌ای',
    icon: 'medal_silver',
    minTrophies: 200,
    maxTrophies: 499,
    badgeColorClass: 'bg-slate-700/70 border-slate-300/60 text-slate-100',
    accentHex: '#94a3b8',
    reward: {
      gold: 300,
      crystals: 10,
    },
  },
  {
    id: 'rank_a',
    order: 2,
    nameFa: 'رنک A - طلایی',
    shortLabelFa: 'رنک A',
    tierLabelFa: 'طلایی',
    icon: 'medal_gold',
    minTrophies: 500,
    maxTrophies: 999,
    badgeColorClass: 'bg-amber-700/70 border-amber-300/80 text-amber-100',
    accentHex: '#eab308',
    reward: {
      gold: 600,
      chestType: 'gold',
    },
  },
  {
    id: 'rank_s',
    order: 3,
    nameFa: 'رنک S - استاد',
    shortLabelFa: 'رنک S',
    tierLabelFa: 'استاد',
    icon: 'crystal',
    minTrophies: 1000,
    maxTrophies: 1999,
    badgeColorClass: 'bg-violet-800/75 border-violet-300/80 text-violet-100',
    accentHex: '#8b5cf6',
    reward: {
      gold: 1200,
      crystals: 25,
    },
  },
  {
    id: 'shadow_king',
    order: 4,
    nameFa: 'پادشاه سایه‌ها - افسانه‌ای',
    shortLabelFa: 'پادشاه سایه‌ها',
    tierLabelFa: 'افسانه‌ای',
    icon: 'crown',
    minTrophies: 2000,
    maxTrophies: null,
    badgeColorClass: 'bg-fuchsia-900/80 border-amber-300/90 text-amber-200',
    accentHex: '#c026d3',
    reward: {
      gold: 2500,
      chestType: 'legendary',
    },
  },
] as const;

export const LEAGUE_BY_ID: ReadonlyMap<LeagueId, LeagueDef> = new Map(
  LEAGUES.map((l) => [l.id, l]),
);

export function getLeagueForTrophies(trophies: number): LeagueDef {
  const safe = Math.max(0, Math.floor(trophies));
  let matched = LEAGUES[0]!;
  for (const league of LEAGUES) {
    if (safe >= league.minTrophies) {
      matched = league;
    }
  }
  return matched;
}

export function getNextLeague(trophies: number): LeagueDef | null {
  const current = getLeagueForTrophies(trophies);
  return LEAGUES[current.order + 1] ?? null;
}

export function getReachedLeagues(trophies: number): LeagueDef[] {
  const safe = Math.max(0, Math.floor(trophies));
  return LEAGUES.filter((l) => safe >= l.minTrophies);
}
