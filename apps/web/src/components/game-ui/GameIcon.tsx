import type { ComponentType } from 'react';
import {
  ArrowCircleUp,
  ArrowDown,
  ArrowFatDown,
  ArrowFatUp,
  ArrowUUpLeft,
  ArrowUp,
  Cards,
  CaretLeft,
  CaretRight,
  CastleTurret,
  ChatsCircle,
  Check,
  Checks,
  Circle,
  Clock,
  Coin,
  Coins,
  CornersOut,
  Crown,
  CrownSimple,
  DeviceRotate,
  Diamond,
  DiamondsFour,
  DoorOpen,
  Drop,
  EyeSlash,
  Feather,
  Fire,
  Flag,
  FrameCorners,
  GearSix,
  Gift,
  Headphones,
  Heart,
  Heartbeat,
  Hexagon,
  Hourglass,
  Lightbulb,
  Lightning,
  Lock,
  LockOpen,
  MagnifyingGlass,
  Medal,
  Megaphone,
  MoonStars,
  MusicNotes,
  PaperPlaneRight,
  Play,
  Plus,
  Prohibit,
  Robot,
  Scroll,
  Shield,
  ShieldPlus,
  ShieldWarning,
  ShoppingCart,
  SignOut,
  Skull,
  SmileySticker,
  Snowflake,
  Sparkle,
  SpeakerHigh,
  SpeakerLow,
  SpeakerSlash,
  Star,
  StarFour,
  Sword,
  Target,
  Trash,
  TreasureChest,
  Trophy,
  UsersThree,
  X,
  YinYang,
  type IconProps,
} from '@phosphor-icons/react';

export type GameIconName =
  | 'swords'
  | 'dagger'
  | 'shield'
  | 'shield_up'
  | 'shield_down'
  | 'sword_up'
  | 'sword_down'
  | 'tower'
  | 'crown'
  | 'trophy'
  | 'gold'
  | 'gold_vault'
  | 'crystal'
  | 'crystal_cluster'
  | 'scroll'
  | 'card'
  | 'chest_silver'
  | 'chest_gold'
  | 'chest_epic'
  | 'chest_legendary'
  | 'chest_empty'
  | 'flame'
  | 'lightning'
  | 'upgrade'
  | 'star'
  | 'sparkle'
  | 'cart'
  | 'lock'
  | 'unlock'
  | 'hourglass'
  | 'clock'
  | 'target'
  | 'heart'
  | 'heal'
  | 'bleed'
  | 'poison'
  | 'stun'
  | 'freeze'
  | 'heal_block'
  | 'crit'
  | 'counter'
  | 'wing'
  | 'skull'
  | 'yin_yang'
  | 'bot'
  | 'boss'
  | 'gift'
  | 'frame'
  | 'emote_badge'
  | 'sound_on'
  | 'sound_mid'
  | 'sound_mute'
  | 'music'
  | 'headphones'
  | 'play'
  | 'bulb'
  | 'rotate_phone'
  | 'medal_bronze'
  | 'medal_silver'
  | 'medal_gold'
  | 'users'
  | 'search'
  | 'send'
  | 'chat'
  | 'arrow_up'
  | 'arrow_down'
  | 'door'
  | 'plus'
  | 'close'
  | 'check'
  | 'ban'
  | 'settings'
  | 'fullscreen'
  | 'logout'
  | 'badge_lone_star'
  | 'badge_moon_blade'
  | 'badge_dragon_seal'
  | 'badge_tournament_king'
  | 'caret_left'
  | 'caret_right'
  | 'checks'
  | 'flag'
  | 'trash'
  | 'eye_slash'
  | 'megaphone';

interface GameIconProps {
  name: GameIconName | string;
  className?: string;
}

interface IconConfig {
  Icon: ComponentType<IconProps>;
  colorClass: string;
  weight?: 'fill' | 'bold';
}

const ICON_MAP: Record<string, IconConfig> = {
  swords: { Icon: Sword, colorClass: 'text-slate-100' },
  dagger: { Icon: Sword, colorClass: 'text-rose-300' },
  shield: { Icon: Shield, colorClass: 'text-violet-300' },
  shield_up: { Icon: ShieldPlus, colorClass: 'text-sky-300' },
  shield_down: { Icon: ShieldWarning, colorClass: 'text-orange-300' },
  sword_up: { Icon: ArrowFatUp, colorClass: 'text-emerald-300' },
  sword_down: { Icon: ArrowFatDown, colorClass: 'text-orange-300' },
  tower: { Icon: CastleTurret, colorClass: 'text-violet-300' },
  crown: { Icon: Crown, colorClass: 'text-amber-300' },
  boss: { Icon: CrownSimple, colorClass: 'text-rose-300' },
  trophy: { Icon: Trophy, colorClass: 'text-amber-300' },
  gold: { Icon: Coin, colorClass: 'text-amber-300' },
  gold_vault: { Icon: Coins, colorClass: 'text-amber-300' },
  crystal: { Icon: Diamond, colorClass: 'text-sky-300' },
  crystal_cluster: { Icon: DiamondsFour, colorClass: 'text-cyan-300' },
  scroll: { Icon: Scroll, colorClass: 'text-amber-200' },
  card: { Icon: Cards, colorClass: 'text-violet-300' },
  chest_silver: { Icon: TreasureChest, colorClass: 'text-slate-200' },
  chest_gold: { Icon: TreasureChest, colorClass: 'text-amber-300' },
  chest_epic: { Icon: TreasureChest, colorClass: 'text-fuchsia-300' },
  chest_legendary: { Icon: TreasureChest, colorClass: 'text-yellow-300' },
  chest_empty: { Icon: TreasureChest, colorClass: 'text-slate-400' },
  gift: { Icon: Gift, colorClass: 'text-amber-300' },
  flame: { Icon: Fire, colorClass: 'text-orange-400' },
  lightning: { Icon: Lightning, colorClass: 'text-yellow-300' },
  upgrade: { Icon: ArrowCircleUp, colorClass: 'text-amber-300' },
  star: { Icon: Star, colorClass: 'text-yellow-300' },
  sparkle: { Icon: Sparkle, colorClass: 'text-amber-200' },
  cart: { Icon: ShoppingCart, colorClass: 'text-amber-200' },
  lock: { Icon: Lock, colorClass: 'text-slate-300' },
  unlock: { Icon: LockOpen, colorClass: 'text-emerald-300' },
  hourglass: { Icon: Hourglass, colorClass: 'text-amber-300' },
  clock: { Icon: Clock, colorClass: 'text-amber-300' },
  target: { Icon: Target, colorClass: 'text-rose-300' },
  heart: { Icon: Heart, colorClass: 'text-rose-400' },
  heal: { Icon: Heartbeat, colorClass: 'text-emerald-300' },
  bleed: { Icon: Drop, colorClass: 'text-red-400' },
  poison: { Icon: Skull, colorClass: 'text-lime-400' },
  skull: { Icon: Skull, colorClass: 'text-slate-200' },
  stun: { Icon: Sparkle, colorClass: 'text-yellow-300' },
  crit: { Icon: Fire, colorClass: 'text-orange-300' },
  freeze: { Icon: Snowflake, colorClass: 'text-cyan-300', weight: 'bold' },
  heal_block: { Icon: Prohibit, colorClass: 'text-rose-400', weight: 'bold' },
  counter: { Icon: ArrowUUpLeft, colorClass: 'text-indigo-300', weight: 'bold' },
  wing: { Icon: Feather, colorClass: 'text-amber-200' },
  yin_yang: { Icon: YinYang, colorClass: 'text-emerald-300' },
  bot: { Icon: Robot, colorClass: 'text-sky-300' },
  frame: { Icon: FrameCorners, colorClass: 'text-amber-300', weight: 'bold' },
  emote_badge: { Icon: SmileySticker, colorClass: 'text-amber-200' },
  sound_on: { Icon: SpeakerHigh, colorClass: 'text-amber-200' },
  sound_mid: { Icon: SpeakerLow, colorClass: 'text-amber-200' },
  sound_mute: { Icon: SpeakerSlash, colorClass: 'text-rose-300' },
  music: { Icon: MusicNotes, colorClass: 'text-violet-300' },
  headphones: { Icon: Headphones, colorClass: 'text-violet-300' },
  play: { Icon: Play, colorClass: 'text-emerald-300' },
  bulb: { Icon: Lightbulb, colorClass: 'text-yellow-300' },
  rotate_phone: { Icon: DeviceRotate, colorClass: 'text-amber-300' },
  medal_bronze: { Icon: Medal, colorClass: 'text-amber-500' },
  medal_silver: { Icon: Medal, colorClass: 'text-slate-200' },
  medal_gold: { Icon: Medal, colorClass: 'text-yellow-300' },
  users: { Icon: UsersThree, colorClass: 'text-violet-200' },
  search: { Icon: MagnifyingGlass, colorClass: 'text-amber-200', weight: 'bold' },
  send: { Icon: PaperPlaneRight, colorClass: 'text-emerald-200' },
  chat: { Icon: ChatsCircle, colorClass: 'text-amber-200' },
  arrow_up: { Icon: ArrowUp, colorClass: 'text-emerald-300', weight: 'bold' },
  arrow_down: { Icon: ArrowDown, colorClass: 'text-amber-300', weight: 'bold' },
  door: { Icon: DoorOpen, colorClass: 'text-rose-300' },
  plus: { Icon: Plus, colorClass: 'text-amber-200', weight: 'bold' },
  close: { Icon: X, colorClass: 'text-current', weight: 'bold' },
  check: { Icon: Check, colorClass: 'text-emerald-300', weight: 'bold' },
  ban: { Icon: Prohibit, colorClass: 'text-rose-400', weight: 'bold' },
  settings: { Icon: GearSix, colorClass: 'text-slate-200' },
  fullscreen: { Icon: CornersOut, colorClass: 'text-slate-200', weight: 'bold' },
  logout: { Icon: SignOut, colorClass: 'text-rose-300', weight: 'bold' },
  badge_lone_star: { Icon: StarFour, colorClass: 'text-sky-300' },
  badge_moon_blade: { Icon: MoonStars, colorClass: 'text-purple-300' },
  badge_dragon_seal: { Icon: Hexagon, colorClass: 'text-orange-400' },
  badge_tournament_king: { Icon: Crown, colorClass: 'text-yellow-300' },
  caret_left: { Icon: CaretLeft, colorClass: 'text-slate-200', weight: 'bold' },
  caret_right: { Icon: CaretRight, colorClass: 'text-slate-200', weight: 'bold' },
  checks: { Icon: Checks, colorClass: 'text-sky-400', weight: 'bold' },
  flag: { Icon: Flag, colorClass: 'text-rose-400' },
  trash: { Icon: Trash, colorClass: 'text-rose-400' },
  eye_slash: { Icon: EyeSlash, colorClass: 'text-violet-300' },
  megaphone: { Icon: Megaphone, colorClass: 'text-amber-300' },
};

const FALLBACK_ICON: IconConfig = {
  Icon: Circle,
  colorClass: 'text-slate-300',
  weight: 'fill',
};

export function GameIcon({ name, className = 'h-4 w-4' }: GameIconProps) {
  const { Icon, colorClass, weight = 'fill' } = ICON_MAP[name] ?? FALLBACK_ICON;
  const hasExplicitColor = /(^|\s)text-/.test(className);

  return (
    <Icon
      weight={weight}
      aria-hidden="true"
      className={`game-icon inline-block shrink-0 drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.45)] ${hasExplicitColor ? '' : colorClass} ${className}`}
    />
  );
}
