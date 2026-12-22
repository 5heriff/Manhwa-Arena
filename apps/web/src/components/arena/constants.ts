import type { EmoteId, FactionId, RarityId, StatusId } from '@manhwa-arena/shared';

export const EMOTE_ITEMS: Array<{ id: EmoteId; icon: string; labelFa: string }> = [
  { id: 'arise', icon: 'arise', labelFa: 'پوزخند پیروزی' },
  { id: 'shock', icon: 'shock', labelFa: 'شوک و تعجب!' },
  { id: 'gg', icon: 'gg', labelFa: 'نبرد عالی / GG' },
  { id: 'smile', icon: 'smile', labelFa: 'عرق سرد...' },
  { id: 'taunt', icon: 'taunt', labelFa: 'خشم نبرد!' },
  { id: 'respect', icon: 'respect', labelFa: 'احترام موریم' },
];

export interface FactionVisual {
  cardGradient: string;
  accentBg: string;
  accentText: string;
  badgeBg: string;
  ultGradient: string;
  icon: string;
  /** رنگ اصلی افکت‌های VFX و پنل اولتیمیت */
  vfxPrimary: string;
  /** رنگ ثانویه افکت‌های VFX */
  vfxSecondary: string;
  /** رنگ سایه/کنتراست افکت‌ها */
  vfxDark: string;
  /** کلاس رنگ حاشیه و درخشش بنر اولتیمیت */
  ultBorderColor: string;
  ultGlowShadow: string;
  ultQuoteShadow: string;
  ultBadgeClass: string;
}

export const FACTION_VISUALS: Record<FactionId, FactionVisual> = {
  hunters: {
    cardGradient: 'from-violet-950/95 via-indigo-950/90 to-slate-950',
    accentBg: 'bg-violet-500',
    accentText: 'text-violet-300',
    badgeBg: 'bg-violet-500/20 text-violet-200 border-violet-400/30',
    ultGradient: 'from-violet-950 via-purple-900 to-black',
    icon: 'swords',
    vfxPrimary: '#a855f7',
    vfxSecondary: '#38bdf8',
    vfxDark: '#1e1036',
    ultBorderColor: '#a855f7',
    ultGlowShadow: '0 0 42px rgba(168,85,247,0.55), 0 0 90px rgba(56,189,248,0.25)',
    ultQuoteShadow: '6px 6px 0px #7c3aed',
    ultBadgeClass: 'bg-violet-500/25 text-violet-200 border-violet-400/60',
  },
  murim: {
    cardGradient: 'from-rose-950/95 via-red-950/90 to-slate-950',
    accentBg: 'bg-rose-500',
    accentText: 'text-rose-300',
    badgeBg: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
    ultGradient: 'from-rose-950 via-red-900 to-black',
    icon: 'dagger',
    vfxPrimary: '#f43f5e',
    vfxSecondary: '#f9a8d4',
    vfxDark: '#14080c',
    ultBorderColor: '#f43f5e',
    ultGlowShadow: '0 0 42px rgba(244,63,94,0.52), 0 0 90px rgba(249,168,212,0.22)',
    ultQuoteShadow: '6px 6px 0px #e11d48',
    ultBadgeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/60',
  },
  tower_magic: {
    cardGradient: 'from-sky-950/95 via-blue-950/90 to-slate-950',
    accentBg: 'bg-sky-500',
    accentText: 'text-sky-300',
    badgeBg: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
    ultGradient: 'from-sky-950 via-blue-900 to-black',
    icon: 'sparkle',
    vfxPrimary: '#22d3ee',
    vfxSecondary: '#60a5fa',
    vfxDark: '#071b2d',
    ultBorderColor: '#22d3ee',
    ultGlowShadow: '0 0 42px rgba(34,211,238,0.52), 0 0 90px rgba(96,165,250,0.25)',
    ultQuoteShadow: '6px 6px 0px #0284c7',
    ultBadgeClass: 'bg-cyan-500/25 text-cyan-100 border-cyan-400/60',
  },
  cultivation: {
    cardGradient: 'from-emerald-950/95 via-teal-950/90 to-slate-950',
    accentBg: 'bg-emerald-500',
    accentText: 'text-emerald-300',
    badgeBg: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
    ultGradient: 'from-emerald-950 via-teal-900 to-black',
    icon: 'yin_yang',
    vfxPrimary: '#10b981',
    vfxSecondary: '#fbbf24',
    vfxDark: '#052319',
    ultBorderColor: '#34d399',
    ultGlowShadow: '0 0 42px rgba(16,185,129,0.52), 0 0 90px rgba(251,191,36,0.22)',
    ultQuoteShadow: '6px 6px 0px #059669',
    ultBadgeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60',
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
  bleed: { labelFa: 'خونریزی', icon: 'bleed', isBuff: false, chipClass: 'bg-red-950/90 border-red-500/60 text-red-200' },
  poison: { labelFa: 'سم', icon: 'poison', isBuff: false, chipClass: 'bg-lime-950/90 border-lime-500/60 text-lime-200' },
  stun: { labelFa: 'گیجی', icon: 'stun', isBuff: false, chipClass: 'bg-yellow-950/90 border-yellow-500/70 text-yellow-200' },
  freeze: { labelFa: 'انجماد', icon: 'freeze', isBuff: false, chipClass: 'bg-cyan-950/90 border-cyan-400/70 text-cyan-200' },
  def_down: { labelFa: 'کاهش دفاع', icon: 'shield_down', isBuff: false, chipClass: 'bg-orange-950/90 border-orange-500/60 text-orange-200' },
  atk_down: { labelFa: 'کاهش حمله', icon: 'sword_down', isBuff: false, chipClass: 'bg-orange-950/90 border-orange-500/60 text-orange-200' },
  heal_block: { labelFa: 'ضددرمان', icon: 'heal_block', isBuff: false, chipClass: 'bg-rose-950/90 border-rose-500/60 text-rose-200' },
  mark: { labelFa: 'نشانه‌گذاری', icon: 'target', isBuff: false, chipClass: 'bg-fuchsia-950/90 border-fuchsia-500/60 text-fuchsia-200' },
  taunt: { labelFa: 'تمسخر', icon: 'shield', isBuff: true, chipClass: 'bg-amber-950/95 border-amber-400/80 text-amber-200' },
  atk_up: { labelFa: 'افزایش حمله', icon: 'sword_up', isBuff: true, chipClass: 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200' },
  def_up: { labelFa: 'افزایش دفاع', icon: 'shield_up', isBuff: true, chipClass: 'bg-sky-950/90 border-sky-400/60 text-sky-200' },
  crit_up: { labelFa: 'شانس کریت', icon: 'crit', isBuff: true, chipClass: 'bg-amber-950/90 border-amber-400/60 text-amber-200' },
  regen: { labelFa: 'بازسازی', icon: 'heal', isBuff: true, chipClass: 'bg-green-950/90 border-green-400/60 text-green-200' },
  counter: { labelFa: 'ضدحمله', icon: 'counter', isBuff: true, chipClass: 'bg-indigo-950/90 border-indigo-400/60 text-indigo-200' },
  cheat_death: { labelFa: 'فرار از مرگ', icon: 'wing', isBuff: true, chipClass: 'bg-yellow-950/95 border-yellow-300/80 text-yellow-100' },
};

export const ROLE_LABELS_FA: Record<string, string> = {
  dps: 'مهاجم',
  tank: 'تانک',
  support: 'پشتیبان',
  healer: 'درمانگر',
  control: 'کنترل‌گر',
  bruiser: 'جنگجو',
};
