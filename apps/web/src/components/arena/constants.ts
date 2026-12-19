import type { EmoteId, FactionId, RarityId, StatusId } from '@manhwa-arena/shared';

export const EMOTE_ITEMS: Array<{ id: EmoteId; icon: string; labelFa: string }> = [
  { id: 'arise', icon: '👑', labelFa: 'برخیز!' },
  { id: 'gg', icon: '🤝', labelFa: 'عالی بود' },
  { id: 'taunt', icon: '😏', labelFa: 'همین بود؟' },
  { id: 'shock', icon: '😱', labelFa: 'عجب ضربه‌ای!' },
  { id: 'smile', icon: '😎', labelFa: 'راحت بود' },
  { id: 'respect', icon: '🫡', labelFa: 'دمت گرم' },
];

export interface FactionVisual {
  cardGradient: string;
  accentBg: string;
  accentText: string;
  badgeBg: string;
  ultGradient: string;
  icon: string;
}

export const FACTION_VISUALS: Record<FactionId, FactionVisual> = {
  hunters: {
    cardGradient: 'from-violet-950/95 via-indigo-950/90 to-slate-950',
    accentBg: 'bg-violet-500',
    accentText: 'text-violet-300',
    badgeBg: 'bg-violet-500/20 text-violet-200 border-violet-400/30',
    ultGradient: 'from-violet-950 via-purple-900 to-black',
    icon: '⚔️',
  },
  murim: {
    cardGradient: 'from-rose-950/95 via-red-950/90 to-slate-950',
    accentBg: 'bg-rose-500',
    accentText: 'text-rose-300',
    badgeBg: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
    ultGradient: 'from-rose-950 via-red-900 to-black',
    icon: '🗡️',
  },
  tower_magic: {
    cardGradient: 'from-sky-950/95 via-blue-950/90 to-slate-950',
    accentBg: 'bg-sky-500',
    accentText: 'text-sky-300',
    badgeBg: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
    ultGradient: 'from-sky-950 via-blue-900 to-black',
    icon: '✨',
  },
  cultivation: {
    cardGradient: 'from-emerald-950/95 via-teal-950/90 to-slate-950',
    accentBg: 'bg-emerald-500',
    accentText: 'text-emerald-300',
    badgeBg: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
    ultGradient: 'from-emerald-950 via-teal-900 to-black',
    icon: '☯️',
  },
};

export interface RarityVisual {
  border: string;
  glow: string;
  badge: string;
  bar: string;
}

export const RARITY_VISUALS: Record<RarityId, RarityVisual> = {
  common: {
    border: 'border-slate-500/50',
    glow: '',
    badge: 'bg-slate-700/80 text-slate-200',
    bar: 'bg-slate-400',
  },
  rare: {
    border: 'border-sky-400/70',
    glow: 'shadow-[0_0_12px_rgba(56,189,248,0.2)]',
    badge: 'bg-sky-600/80 text-sky-100',
    bar: 'bg-sky-400',
  },
  epic: {
    border: 'border-purple-400/80',
    glow: 'shadow-[0_0_14px_rgba(192,132,252,0.28)]',
    badge: 'bg-purple-600/85 text-purple-100',
    bar: 'bg-purple-400',
  },
  legendary: {
    border: 'border-amber-400/90',
    glow: 'shadow-[0_0_18px_rgba(251,191,36,0.34)]',
    badge: 'bg-amber-500/90 text-neutral-950 font-bold',
    bar: 'bg-amber-400',
  },
};

export interface StatusVisual {
  labelFa: string;
  icon: string;
  isBuff: boolean;
  chipClass: string;
}

export const STATUS_VISUALS: Record<StatusId, StatusVisual> = {
  bleed: { labelFa: 'خونریزی', icon: '🩸', isBuff: false, chipClass: 'bg-red-950/90 border-red-500/60 text-red-200' },
  poison: { labelFa: 'سم', icon: '☠️', isBuff: false, chipClass: 'bg-lime-950/90 border-lime-500/60 text-lime-200' },
  stun: { labelFa: 'گیجی', icon: '💫', isBuff: false, chipClass: 'bg-yellow-950/90 border-yellow-500/70 text-yellow-200' },
  freeze: { labelFa: 'انجماد', icon: '❄️', isBuff: false, chipClass: 'bg-cyan-950/90 border-cyan-400/70 text-cyan-200' },
  def_down: { labelFa: 'کاهش دفاع', icon: '🛡️↓', isBuff: false, chipClass: 'bg-orange-950/90 border-orange-500/60 text-orange-200' },
  atk_down: { labelFa: 'کاهش حمله', icon: '⚔️↓', isBuff: false, chipClass: 'bg-orange-950/90 border-orange-500/60 text-orange-200' },
  heal_block: { labelFa: 'ضددرمان', icon: '🚫', isBuff: false, chipClass: 'bg-rose-950/90 border-rose-500/60 text-rose-200' },
  mark: { labelFa: 'نشانه‌گذاری', icon: '🎯', isBuff: false, chipClass: 'bg-fuchsia-950/90 border-fuchsia-500/60 text-fuchsia-200' },
  taunt: { labelFa: 'تمسخر', icon: '🛡️', isBuff: true, chipClass: 'bg-amber-950/95 border-amber-400/80 text-amber-200' },
  atk_up: { labelFa: 'افزایش حمله', icon: '⚔️↑', isBuff: true, chipClass: 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200' },
  def_up: { labelFa: 'افزایش دفاع', icon: '🛡️↑', isBuff: true, chipClass: 'bg-sky-950/90 border-sky-400/60 text-sky-200' },
  crit_up: { labelFa: 'شانس کریت', icon: '💥', isBuff: true, chipClass: 'bg-amber-950/90 border-amber-400/60 text-amber-200' },
  regen: { labelFa: 'بازسازی', icon: '💚', isBuff: true, chipClass: 'bg-green-950/90 border-green-400/60 text-green-200' },
  counter: { labelFa: 'ضدحمله', icon: '↩️', isBuff: true, chipClass: 'bg-indigo-950/90 border-indigo-400/60 text-indigo-200' },
  cheat_death: { labelFa: 'فرار از مرگ', icon: '🪽', isBuff: true, chipClass: 'bg-yellow-950/95 border-yellow-300/80 text-yellow-100' },
};

export const ROLE_LABELS_FA: Record<string, string> = {
  dps: 'مهاجم',
  tank: 'تانک',
  support: 'پشتیبان',
  healer: 'درمانگر',
  control: 'کنترل‌گر',
  bruiser: 'جنگجو',
};
