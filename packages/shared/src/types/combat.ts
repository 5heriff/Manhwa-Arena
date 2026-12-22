export type FactionId = 'hunters' | 'murim' | 'tower_magic' | 'cultivation';
export type RarityId = 'common' | 'rare' | 'epic' | 'legendary';
export type SkillSlot = 'basic' | 'tactical' | 'ultimate';
export type PlayerSide = 'p1' | 'p2';

export type StatusId =
  | 'bleed' | 'poison' | 'stun' | 'freeze'
  | 'def_down' | 'atk_down' | 'heal_block' | 'mark'
  | 'taunt' | 'atk_up' | 'def_up' | 'crit_up'
  | 'regen' | 'counter' | 'cheat_death';

export type TargetType =
  | 'single_enemy' | 'all_enemies' | 'random_enemies'
  | 'single_ally' | 'all_allies' | 'self' | 'lowest_hp_ally';

export interface StatusInstance {
  id: StatusId;
  value: number;
  duration: number;
  sourceAtk?: number;     // برای محاسبه دمیج bleed بر اساس حمله زننده
  justApplied?: boolean;  // جلوگیری از کم شدن مدت در همان نوبت اجرا
}

export interface ShieldInstance {
  amount: number;
  duration: number;
  justApplied?: boolean;
}

export interface SkillEffectDef {
  type:
    | 'damage' | 'lifesteal_damage' | 'apply_status'
    | 'dispel' | 'cleanse' | 'shield' | 'heal'
    | 'modify_energy' | 'modify_aura';
  targetOverride?: TargetType;
  multiplier?: number;
  hits?: number;
  scaleStat?: 'atk' | 'maxHp';
  status?: StatusId;
  value?: number;
  duration?: number;
  chance?: number;
  count?: number;
  amount?: number;
  lifestealPercent?: number;
  bonusVsBelowHpPercent?: number;
  bonusVsStatus?: StatusId;
  bonusMultiplier?: number;
  bonusCritRate?: number;
  ignoreDefPercent?: number;
  onKillAuraRefund?: number;
}

export interface SkillDef {
  id: string;
  nameFa: string;
  descriptionFa: string;
  ultPanelQuote?: string;
  energyCost: number;
  auraCost?: number;
  cooldown: number;
  auraGain?: number;
  target: TargetType;
  effects: SkillEffectDef[];
}

export interface CharacterDef {
  id: string;
  nameFa: string;
  titleFa: string;
  sourceWork: string;
  faction: FactionId;
  rarity: RarityId;
  role: string;
  baseStats: {
    hp: number;
    atk: number;
    def: number;
    speed: number;
    critRate: number;
  };
  skills: Record<SkillSlot, SkillDef>;
}

export interface BattleUnit {
  instanceId: string;         // مثلاً p1_0
  characterId: string;
  side: PlayerSide;
  slotIndex: number;          // 0, 1, 2
  faction: FactionId;
  level: number;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  speed: number;
  critRate: number;
  aura: number;               // 0 تا 100
  alive: boolean;
  cooldowns: Record<SkillSlot, number>;
  statuses: StatusInstance[];
  shields: ShieldInstance[];
}

export interface PlayerBattleState {
  side: PlayerSide;
  userId: string;
  energy: number;             // سقف 6
  synergyFaction?: FactionId;
  synergyCount: number;
  units: BattleUnit[];
}

export interface BattleState {
  matchId: string;
  turn: number;
  activeSide: PlayerSide;
  suddenDeath: boolean;
  winner: PlayerSide | null;
  rngSeed: number;
  players: Record<PlayerSide, PlayerBattleState>;
}

export interface CombatActionInput {
  side: PlayerSide;
  casterId: string;
  skillSlot: SkillSlot;
  targetId?: string;          // برای مهارت‌های تک‌هدف اجباری است
}

export type CombatEvent =
  | { type: 'TURN_START'; turn: number; activeSide: PlayerSide; energy: number; suddenDeath: boolean }
  | { type: 'ULT_PANEL'; casterId: string; characterId: string; quote: string }
  | { type: 'SKILL_CAST'; casterId: string; skillId: string; skillSlot: SkillSlot }
  | { type: 'DAMAGE'; sourceId: string; targetId: string; amount: number; shieldAbsorbed: number; isCrit: boolean; isCounter?: boolean }
  | { type: 'HEAL'; sourceId: string; targetId: string; amount: number }
  | { type: 'SHIELD'; targetId: string; amount: number; duration: number }
  | { type: 'STATUS_APPLIED'; targetId: string; status: StatusId; duration: number }
  | { type: 'STATUS_REMOVED'; targetId: string; status: StatusId }
  | { type: 'STATUS_TICK'; targetId: string; status: 'bleed' | 'poison' | 'regen' | 'fatigue'; amount: number }
  | { type: 'AURA_CHANGE'; targetId: string; delta: number; current: number }
  | { type: 'ENERGY_CHANGE'; side: PlayerSide; delta: number; current: number }
  | { type: 'CHEAT_DEATH'; targetId: string }
  | { type: 'UNIT_DIED'; targetId: string }
  | { type: 'MATCH_END'; winner: PlayerSide };