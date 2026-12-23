import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CHARACTERS,
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  FACTION_BY_ID,
  STAT_LABELS_FA,
  TEAM_SIZE,
  computeTeamSynergy,
  type RarityId,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS, ROLE_LABELS_FA } from '../arena/constants';
import { GameButton, GameIcon, SmoothImage } from '../game-ui';
import { useGameStore } from '../../store/gameStore';
import { getCharacterPortraitUrl, getSkillIconUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';

interface HeroesTabProps {
  profile: UserProfileDTO;
}

const RARITY_BORDER_TOP: Record<RarityId, string> = {
  common: 'bg-[#647087]',
  rare: 'bg-[#38BDF8]',
  epic: 'bg-[#A855F7]',
  legendary: 'bg-[#E6A83A]',
};

const RARITY_CARD_BORDER: Record<RarityId, string> = {
  common: 'border-[#38445C]',
  rare: 'border-[#38BDF8]/55',
  epic: 'border-[#A855F7]/60',
  legendary: 'border-[#E6A83A]/75',
};

const RARITY_BADGE_STYLE: Record<RarityId, string> = {
  common: 'bg-[#1E293B]/95 border-[#64748B]/80 text-[#E2E8F0]',
  rare: 'bg-[#0C2D4D]/95 border-[#38BDF8]/80 text-[#BAE6FD]',
  epic: 'bg-[#3B1764]/95 border-[#C084FC]/85 text-[#F3E8FF]',
  legendary: 'bg-[#5C3409]/95 border-[#FBBF24]/90 text-[#FEF3C7]',
};

export function HeroesTab({ profile }: HeroesTabProps) {
  const updateDeck = useGameStore((s) => s.updateDeck);
  const upgradeCharacter = useGameStore((s) => s.upgradeCharacter);
  const isBusy = useGameStore((s) => s.isBusy);

  const [selectedIds, setSelectedIds] = useState<string[]>(profile.deck);
  const [detailCharId, setDetailCharId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIds(profile.deck);
  }, [profile.deck]);

  const ownedMap = useMemo(
    () => new Map(profile.characters.map((c) => [c.characterId, c])),
    [profile.characters],
  );

  const previewSynergy = useMemo(
    () => computeTeamSynergy(selectedIds, CHARACTER_BY_ID, FACTION_BY_ID),
    [selectedIds],
  );

  const selectedTeamLevelSum = useMemo(
    () =>
      selectedIds.reduce((sum, id) => {
        const owned = ownedMap.get(id);
        const def = CHARACTER_BY_ID.get(id);
        const fallback = def ? CHARACTERS_CATALOG.rarities[def.rarity].startLevel : 1;
        return sum + (owned?.level ?? fallback);
      }, 0),
    [selectedIds, ownedMap],
  );

  const deckDirty = useMemo(() => {
    if (selectedIds.length !== profile.deck.length) return true;
    return selectedIds.some((id, idx) => id !== profile.deck[idx]);
  }, [selectedIds, profile.deck]);

  const toggleSelect = (charId: string) => {
    if (!ownedMap.has(charId)) return;
    soundManager.playSfx('ui_click');
    setSelectedIds((prev) => {
      if (prev.includes(charId)) {
        return prev.filter((id) => id !== charId);
      }
      if (prev.length >= TEAM_SIZE) {
        return [...prev.slice(1), charId];
      }
      return [...prev, charId];
    });
  };

  const handleSaveDeck = () => {
    if (selectedIds.length !== TEAM_SIZE) return;
    soundManager.playSfx('ui_click');
    void updateDeck(selectedIds);
  };

  return (
    <div className="h-full w-full flex flex-col overflow-hidden select-none">
      {/* نوار تیم فعال ۳تایی + قدرت تیم + سینرژی با System Cyan */}
      <div className="shrink-0 mb-2.5 px-3 py-2 flex items-center justify-between gap-3 bg-[#0D111A] border border-[#262F42]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex flex-col shrink-0">
            <span className="text-[11px] font-bold text-[#F1EFEA] leading-none">
              تیم فعال ({formatFaNumber(selectedIds.length)}/{formatFaNumber(TEAM_SIZE)})
            </span>
            <span className="text-[9.5px] text-[#96A0B5] game-num mt-1 leading-none">
              قدرت تیم: <strong className="text-[#E6A83A]">{formatFaNumber(selectedTeamLevelSum)}</strong>
            </span>
          </div>

          <span aria-hidden="true" className="h-7 w-[1px] bg-[#262F42] shrink-0" />

          <div className="flex items-center gap-2 min-w-0">
            {Array.from({ length: TEAM_SIZE }, (_, slotIdx) => {
              const id = selectedIds[slotIdx];
              const def = id ? CHARACTER_BY_ID.get(id) : undefined;
              if (!def || !id) {
                return (
                  <div
                    key={`empty-${slotIdx}`}
                    className="h-[34px] w-[112px] border border-dashed border-[#38445C] bg-[#11151E] flex items-center justify-center text-[9.5px] text-[#647087] font-medium"
                  >
                    جایگاه {formatFaNumber(slotIdx + 1)}
                  </div>
                );
              }
              const fVis = FACTION_VISUALS[def.faction];
              const owned = ownedMap.get(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleSelect(id)}
                  className="group h-[34px] pr-1 pl-2 border border-[#38445C] hover:border-[#E6A83A] bg-[#11151E] flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <div className="h-6 w-6 overflow-hidden border border-[#262F42] shrink-0 bg-[#090B10]">
                    <SmoothImage
                      src={getCharacterPortraitUrl(id)}
                      alt={def.nameFa}
                      className="h-full w-full object-cover object-top"
                      fallback={<GameIcon name={fVis.icon} className="h-3.5 w-3.5 text-[#96A0B5]" />}
                    />
                  </div>
                  <div className="text-right leading-none min-w-0">
                    <div className="text-[10px] font-bold text-[#F1EFEA] truncate max-w-[78px]">
                      {def.nameFa}
                    </div>
                    <div className="text-[8.5px] text-[#96A0B5] game-num mt-0.5">
                      سطح {formatFaNumber(owned?.level ?? 1)}
                    </div>
                  </div>
                  <GameIcon name="close" className="h-3 w-3 text-[#647087] group-hover:text-[#E11D48] shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {previewSynergy ? (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 h-[30px] border border-[#38BDF8]/55 bg-[#0F1D2E] text-[#38BDF8]">
              <GameIcon
                name={FACTION_VISUALS[previewSynergy.factionId].icon}
                className="h-3.5 w-3.5 text-[#38BDF8]"
              />
              <span>
                سینرژی {previewSynergy.factionNameFa} ({formatFaNumber(previewSynergy.count)}): +
                {formatFaNumber(Math.round(previewSynergy.bonusPercent * 100))}٪ {STAT_LABELS_FA[previewSynergy.stat]}
              </span>
            </span>
          ) : (
            <span className="text-[9.5px] font-medium text-[#647087] px-2">
              {formatFaNumber(2)} یا {formatFaNumber(3)} هم‌جناح = سینرژی فعال
            </span>
          )}

          <GameButton
            variant={!isBusy && deckDirty && selectedIds.length === TEAM_SIZE ? 'emerald' : 'stone'}
            size="xs"
            className="h-[30px] px-3"
            disabled={isBusy || !deckDirty || selectedIds.length !== TEAM_SIZE}
            onClick={handleSaveDeck}
          >
            {deckDirty ? (
              <span>ذخیره تیم</span>
            ) : (
              <>
                <GameIcon name="check" className="h-3.5 w-3.5 text-[#10B981]" />
                <span>ذخیره شده</span>
              </>
            )}
          </GameButton>
        </div>
      </div>

      {/* شبکه قهرمانان با پس‌زمینه #11151E و حاشیه کمیابی دقیق */}
      <div className="flex-1 overflow-y-auto game-scroll scroll-contain pl-1">
        <div className="grid grid-cols-5 gap-2.5 pb-2 pt-1">
          {CHARACTERS.map((char) => {
            const owned = ownedMap.get(char.id);
            const isPicked = selectedIds.includes(char.id);
            const factionVis = FACTION_VISUALS[char.faction];
            const rarityDef = CHARACTERS_CATALOG.rarities[char.rarity];
            const factionDef = FACTION_BY_ID.get(char.faction);
            const level = owned?.level ?? rarityDef.startLevel;
            const scale = 1 + 0.07 * (level - 1);

            const reqCards = owned?.upgradeCardsRequired ?? null;
            const reqGold = owned?.upgradeCostGold ?? null;
            const cardProgress =
              reqCards && reqCards > 0
                ? Math.min(100, Math.round(((owned?.cardsCount ?? 0) / reqCards) * 100))
                : 100;

            return (
              <div
                key={char.id}
                onClick={() => toggleSelect(char.id)}
                className={[
                  'relative p-2 flex flex-col justify-between bg-[#11151E] border transition-colors card-cv overflow-hidden',
                  owned ? 'cursor-pointer hover:bg-[#161B27]' : 'opacity-80 cursor-default',
                  isPicked ? 'border-[#E6A83A]' : RARITY_CARD_BORDER[char.rarity],
                ].join(' ')}
              >
                {/* نوار کمیابی ظریف در بالا */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
                    isPicked ? 'bg-[#E6A83A]' : RARITY_BORDER_TOP[char.rarity]
                  }`}
                />

                <div>
                  {/* پورتریت مربعی ۱:۱ */}
                  <div className="relative aspect-square w-full mb-1.5 bg-[#090B10] border border-[#262F42] overflow-hidden flex items-center justify-center">
                    <SmoothImage
                      src={getCharacterPortraitUrl(char.id)}
                      alt={char.nameFa}
                      className={[
                        'w-full h-full object-cover object-center pointer-events-none',
                        owned ? '' : 'grayscale opacity-70',
                      ].join(' ')}
                      fallback={<GameIcon name={factionVis.icon} className="h-8 w-8 text-[#647087]" />}
                      overlay={
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-[#090B10]/95 via-[#090B10]/45 to-transparent" />
                      }
                    />

                    <span
                      className={[
                        'absolute top-1 right-1 z-10 text-[8px] font-bold px-1.5 py-[1px] border leading-tight',
                        RARITY_BADGE_STYLE[char.rarity],
                      ].join(' ')}
                    >
                      {rarityDef.nameFa}
                    </span>

                    {owned ? (
                      <span className="absolute top-1 left-1 text-[9px] game-num text-[#FDE68A] bg-[#090B10]/85 border border-[#E6A83A]/50 px-1.5 py-[1px]">
                        سطح {formatFaNumber(owned.level)}
                      </span>
                    ) : (
                      <span className="absolute top-1 left-1 text-[8px] font-bold text-[#96A0B5] bg-[#090B10]/85 border border-[#262F42] px-1.5 py-[1px] inline-flex items-center gap-0.5">
                        <GameIcon name="lock" className="h-2.5 w-2.5" /> قفل
                      </span>
                    )}

                    <div className="absolute bottom-1 inset-x-1.5 flex items-end justify-between gap-1">
                      <span className="text-[10.5px] font-bold text-[#F1EFEA] truncate">
                        {char.nameFa}
                      </span>
                      <span className="text-[8px] font-medium text-[#96A0B5] shrink-0">
                        {ROLE_LABELS_FA[char.role] ?? char.role}
                      </span>
                    </div>

                    <button
                      type="button"
                      title="جزئیات و مهارت‌ها"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundManager.playSfx('ui_click');
                        setDetailCharId(char.id);
                      }}
                      className="absolute bottom-6 left-1 z-20 h-5 w-5 bg-[#0D111A]/92 hover:bg-[#E6A83A] border border-[#38445C] hover:border-[#E6A83A] text-[#F1EFEA] hover:text-[#1A1002] text-[10px] font-bold flex items-center justify-center cursor-pointer transition-colors"
                    >
                      i
                    </button>
                  </div>

                  {/* نوار آمار خلاصه */}
                  <div className="flex items-center justify-between text-[8.5px] game-num text-[#96A0B5] bg-[#090B10] border border-[#262F42] px-1.5 py-1 mb-1.5">
                    <span className="truncate font-medium">{factionDef?.nameFa}</span>
                    <span className="text-[#10B981] shrink-0 inline-flex items-center gap-0.5">
                      <GameIcon name="heart" className="h-2.5 w-2.5 text-[#10B981]" />
                      {formatFaNumber(Math.round(char.baseStats.hp * scale))}
                    </span>
                    <span className="text-[#E6A83A] shrink-0 inline-flex items-center gap-0.5">
                      <GameIcon name="swords" className="h-2.5 w-2.5 text-[#E6A83A]" />
                      {formatFaNumber(Math.round(char.baseStats.atk * scale))}
                    </span>
                  </div>
                </div>

                {owned ? (
                  <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-between text-[9px] game-num text-[#96A0B5]">
                      <span>کارت:</span>
                      <span className={owned.canUpgrade ? 'text-[#10B981] font-bold' : 'text-[#F1EFEA]'}>
                        {reqCards !== null
                          ? `${formatFaNumber(owned.cardsCount)}/${formatFaNumber(reqCards)}`
                          : 'حداکثر'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#090B10] border border-[#262F42] overflow-hidden">
                      <div
                        className={`h-full transition-colors ${owned.canUpgrade ? 'bg-[#10B981]' : 'bg-[#38BDF8]'}`}
                        style={{ width: `${cardProgress}%` }}
                      />
                    </div>
                    {reqCards !== null && reqGold !== null ? (
                      <GameButton
                        variant={owned.canUpgrade && !isBusy ? 'emerald' : 'stone'}
                        size="xs"
                        fullWidth
                        disabled={isBusy || !owned.canUpgrade}
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          void upgradeCharacter(char.id);
                        }}
                      >
                        <span className="inline-flex items-center gap-1 game-num">
                          <span>ارتقا</span>
                          <GameIcon name="gold" className="h-3 w-3 text-[#FACC15]" />
                          <span>{formatFaNumber(reqGold)}</span>
                        </span>
                      </GameButton>
                    ) : (
                      <div className="text-center text-[9px] font-bold text-[#E6A83A] py-0.5 border border-[#E6A83A]/35 bg-[#1F170B]">
                        سقف سطح {formatFaNumber(rarityDef.maxLevel)}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-[9px] font-medium text-[#647087] bg-[#090B10] border border-[#262F42] py-1.5">
                    از صندوقچه‌ها آزاد می‌شود
                  </div>
                )}

                {isPicked && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 h-[20px] px-2 rounded-b-sm bg-gradient-to-b from-[#A96818] to-[#7C470B] border border-t-0 border-[#FDE68A]/75 text-[#FFF8E7] text-[10px] font-bold leading-none whitespace-nowrap flex items-center justify-center gap-0.5 z-30"
                    style={{ textShadow: '0 1px 1px rgba(7,8,13,0.85)' }}
                  >
                    <span>در تیم</span>
                    <span className="tabular-nums">
                      ({formatFaNumber(selectedIds.indexOf(char.id) + 1)})
                    </span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* مودال جزئیات و مهارت‌های قهرمان */}
      {detailCharId && (() => {
        const detailChar = CHARACTER_BY_ID.get(detailCharId);
        if (!detailChar) return null;
        const owned = ownedMap.get(detailChar.id);
        const rarityDef = CHARACTERS_CATALOG.rarities[detailChar.rarity];
        const factionDef = FACTION_BY_ID.get(detailChar.faction);
        const factionVis = FACTION_VISUALS[detailChar.faction];
        const level = owned?.level ?? rarityDef.startLevel;
        const scale = 1 + 0.07 * (level - 1);
        const skillSlots: Array<{ key: 'basic' | 'tactical' | 'ultimate'; labelFa: string }> = [
          { key: 'basic', labelFa: 'پایه' },
          { key: 'tactical', labelFa: 'تاکتیکی' },
          { key: 'ultimate', labelFa: 'اولتیمیت' },
        ];

        return createPortal(
          <div
            className="ui-backdrop-in fixed inset-0 z-[80] bg-[#090B10]/90 flex items-center justify-center p-4"
            onClick={() => setDetailCharId(null)}
          >
            <div
              className="ui-modal-pop w-full max-w-[680px] bg-[#0D111A] border border-[#38445C] p-4 flex flex-col gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#262F42] pb-3">
                <div className="flex items-center gap-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden border border-[#E6A83A]/65 bg-[#090B10]">
                    <SmoothImage
                      src={getCharacterPortraitUrl(detailChar.id)}
                      alt={detailChar.nameFa}
                      className="w-full h-full object-cover object-top"
                      fallback={<GameIcon name={factionVis.icon} className="h-7 w-7 text-[#96A0B5]" />}
                    />
                  </div>
                  <div>
                    <h3 className="font-display text-xl text-[#F1EFEA] leading-none pt-0.5">
                      {detailChar.nameFa}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] font-bold">
                      <span className="px-1.5 py-0.5 border border-[#38445C] bg-[#181E2B] text-[#F1EFEA]">
                        {factionDef?.nameFa}
                      </span>
                      <span
                        className={[
                          'px-1.5 py-0.5 border leading-tight',
                          RARITY_BADGE_STYLE[detailChar.rarity],
                        ].join(' ')}
                      >
                        {rarityDef.nameFa}
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#090B10] border border-[#E6A83A]/45 text-[#FDE68A] game-num">
                        سطح {formatFaNumber(level)}
                      </span>
                      <span className="text-[#10B981] game-num inline-flex items-center gap-0.5">
                        <GameIcon name="heart" className="h-3 w-3 text-[#10B981]" />
                        {formatFaNumber(Math.round(detailChar.baseStats.hp * scale))}
                      </span>
                      <span className="text-[#E6A83A] game-num inline-flex items-center gap-0.5">
                        <GameIcon name="swords" className="h-3 w-3 text-[#E6A83A]" />
                        {formatFaNumber(Math.round(detailChar.baseStats.atk * scale))}
                      </span>
                    </div>
                  </div>
                </div>

                <GameButton
                  variant="stone"
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setDetailCharId(null);
                  }}
                >
                  <GameIcon name="close" className="h-3.5 w-3.5" />
                  <span>بستن</span>
                </GameButton>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {skillSlots.map(({ key, labelFa }) => {
                  const sk = detailChar.skills[key];
                  const isUlt = key === 'ultimate';
                  return (
                    <div
                      key={key}
                      className={[
                        'p-2.5 border flex flex-col gap-2 bg-[#11151E]',
                        isUlt ? 'border-[#E6A83A]/65' : 'border-[#262F42]',
                      ].join(' ')}
                    >
                      <div className="relative aspect-square w-full overflow-hidden border border-[#262F42] bg-[#090B10]">
                        <SmoothImage
                          src={getSkillIconUrl(sk.id)}
                          alt={sk.nameFa}
                          className="w-full h-full object-cover object-center"
                          fallback={<div className="w-full h-full bg-[#181E2B]" />}
                        />
                        <span
                          className={[
                            'absolute top-1 right-1 px-1.5 py-[1px] text-[8.5px] font-bold',
                            isUlt
                              ? 'bg-[#E6A83A] text-[#1A1002]'
                              : 'bg-[#090B10]/85 text-[#F1EFEA] border border-[#38445C]',
                          ].join(' ')}
                        >
                          {labelFa}
                        </span>
                        <span className="absolute top-1 left-1 px-1.5 py-[1px] bg-[#090B10]/90 text-[8.5px] game-num text-[#38BDF8] border border-[#38BDF8]/40 inline-flex items-center gap-0.5">
                          <GameIcon name={isUlt ? 'flame' : 'lightning'} className="h-2.5 w-2.5 text-[#38BDF8]" />
                          {formatFaNumber(isUlt ? (sk.auraCost ?? 0) : sk.energyCost)}
                        </span>
                      </div>

                      <div>
                        <div className="text-[11px] font-bold text-[#F1EFEA] leading-snug">
                          {sk.nameFa}
                        </div>
                        <p className="text-[9.5px] text-[#96A0B5] leading-relaxed mt-1">
                          {sk.descriptionFa}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body,
        );
      })()}
    </div>
  );
}
