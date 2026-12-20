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
import { FACTION_VISUALS, RARITY_VISUALS, ROLE_LABELS_FA } from '../arena/constants';
import { SmartImage } from '../common/SmartImage';
import { GameButton, GameIcon, GamePanel } from '../game-ui';
import { useGameStore } from '../../store/gameStore';
import { getCharacterPortraitUrl, getSkillIconUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';

interface HeroesTabProps {
  profile: UserProfileDTO;
}

const RARITY_FRAME_GRADIENT: Record<RarityId, string> = {
  common: 'linear-gradient(160deg, #94a3b8 0%, #475569 55%, #1e293b 100%)',
  rare: 'linear-gradient(160deg, #bae6fd 0%, #0284c7 52%, #0c4a6e 100%)',
  epic: 'linear-gradient(160deg, #e9d5ff 0%, #9333ea 52%, #3b0764 100%)',
  legendary: 'linear-gradient(160deg, #fef08a 0%, #f59e0b 45%, #9a3412 100%)',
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
      {/* نوار پیش‌نمایش زنده تیم و سینرژی */}
      <div
        className="shrink-0 mb-2.5 p-[1.5px]"
        style={{
          clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
          background: 'linear-gradient(180deg, rgba(227,190,118,0.55), rgba(71,49,18,0.65))',
        }}
      >
        <div
          className="px-3 py-1.5 flex items-center justify-between gap-2 bg-[#0d0e18]"
          style={{
            clipPath: 'polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0 calc(100% - 7px), 0 7px)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-black text-amber-300 shrink-0 game-title-stroke">
              تیم انتخابی ({selectedIds.length}/{TEAM_SIZE}):
            </span>
            <div className="flex items-center gap-1.5 min-w-0">
              {selectedIds.map((id) => {
                const def = CHARACTER_BY_ID.get(id);
                if (!def) return null;
                const fVis = FACTION_VISUALS[def.faction];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleSelect(id)}
                    className={`px-2 py-0.5 border text-[10px] font-black text-white flex items-center gap-1 cursor-pointer hover:brightness-125 active:scale-95 transition ${fVis.badgeBg}`}
                    style={{
                      clipPath: 'polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px)',
                    }}
                  >
                    <span>{fVis.icon}</span>
                    <span>{def.nameFa}</span>
                    <span className="text-rose-300 text-[9px]">✕</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {previewSynergy ? (
              <span
                className={`text-[9.5px] font-black px-2 py-0.5 border rounded ${FACTION_VISUALS[previewSynergy.factionId].badgeBg}`}
              >
                {FACTION_VISUALS[previewSynergy.factionId].icon} سینرژی {previewSynergy.factionNameFa} ({previewSynergy.count}): +{Math.round(previewSynergy.bonusPercent * 100)}% {STAT_LABELS_FA[previewSynergy.stat]}
              </span>
            ) : (
              <span className="text-[9.5px] font-bold text-neutral-400">
                ۲ یا ۳ قهرمان هم‌جناح = سینرژی فعال
              </span>
            )}

            <GameButton
              variant={!isBusy && deckDirty && selectedIds.length === TEAM_SIZE ? 'emerald' : 'stone'}
              size="xs"
              disabled={isBusy || !deckDirty || selectedIds.length !== TEAM_SIZE}
              onClick={handleSaveDeck}
            >
              {deckDirty ? 'ذخیره تیم' : 'ذخیره شده ✓'}
            </GameButton>
          </div>
        </div>
      </div>

      {/* لیست ۱۶ قهرمان با قاب‌های کلکسیونی کمیابی و نمایش کامل چهره (1:1 بدون برش) */}
      <div className="flex-1 overflow-y-auto game-scroll pl-1">
        <div className="grid grid-cols-5 gap-2.5 pb-2 pt-1.5">
          {CHARACTERS.map((char) => {
            const owned = ownedMap.get(char.id);
            const isPicked = selectedIds.includes(char.id);
            const factionVis = FACTION_VISUALS[char.faction];
            const rarityVis = RARITY_VISUALS[char.rarity];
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
                  'relative p-[2.5px] transition-all duration-150',
                  owned ? 'cursor-pointer hover:-translate-y-0.5 hover:brightness-110' : 'opacity-52 grayscale-[65%] cursor-default',
                  isPicked ? 'scale-[1.015]' : '',
                ].join(' ')}
                style={{
                  clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
                  background: isPicked
                    ? 'linear-gradient(160deg, #fef08a 0%, #f59e0b 50%, #b45309 100%)'
                    : RARITY_FRAME_GRADIENT[char.rarity],
                  filter: isPicked
                    ? 'drop-shadow(0 0 12px rgba(251,191,36,0.65))'
                    : 'drop-shadow(0 6px 12px rgba(0,0,0,0.85))',
                }}
              >
                <div
                  className={`h-full p-2 flex flex-col justify-between bg-gradient-to-b ${factionVis.cardGradient}`}
                  style={{
                    clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
                  }}
                >
                  <div>
                    {/* پورتریت کلکسیونی مربعی (1:1) با نمایش کامل سر، صورت و شانه‌ها بدون بریدگی */}
                    <div
                      className="relative aspect-square w-full mb-1.5 bg-black/50 border border-white/15 overflow-hidden flex items-center justify-center"
                      style={{ clipPath: 'polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 0 100%, 0 6px)' }}
                    >
                      <SmartImage
                        src={getCharacterPortraitUrl(char.id)}
                        alt={char.nameFa}
                        className="w-full h-full object-cover object-center pointer-events-none"
                        fallback={<span className="text-4xl leading-none">{factionVis.icon}</span>}
                        overlay={
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-black/92 via-black/40 to-transparent" />
                        }
                      />

                      <span className={`absolute top-1 right-1 text-[8px] font-black px-1.5 py-[1px] rounded ${rarityVis.badge} shadow`}>
                        {rarityDef.nameFa}
                      </span>

                      {owned ? (
                        <span className="absolute top-1 left-1 text-[9px] game-num text-amber-300 bg-black/75 border border-amber-400/50 px-1.5 py-[1px] rounded">
                          Lv.{owned.level}
                        </span>
                      ) : (
                        <span className="absolute top-1 left-1 text-[8px] font-black text-neutral-200 bg-black/75 px-1.5 py-[1px] rounded inline-flex items-center gap-0.5">
                          <GameIcon name="lock" className="h-2.5 w-2.5" /> قفل
                        </span>
                      )}

                      <div className="absolute bottom-1 inset-x-1.5 flex items-end justify-between gap-1">
                        <span className="text-[10.5px] font-black text-white truncate game-title-stroke">
                          {char.nameFa}
                        </span>
                        <span className="text-[7.5px] font-bold text-neutral-200 shrink-0 game-title-stroke">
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
                        className="absolute bottom-5 left-1 z-20 h-5 w-5 rounded-full bg-black/80 hover:bg-amber-500 border border-amber-400/70 text-amber-200 hover:text-neutral-950 text-[10px] font-black flex items-center justify-center cursor-pointer transition shadow"
                      >
                        i
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-[8.5px] game-num text-neutral-100 bg-black/50 border border-white/10 px-1.5 py-0.5 mb-1.5">
                      <span className="truncate">{factionDef?.nameFa}</span>
                      <span className="text-emerald-300 shrink-0 inline-flex items-center gap-0.5"><GameIcon name="heart" className="h-2.5 w-2.5" /> {Math.round(char.baseStats.hp * scale)}</span>
                      <span className="text-amber-300 shrink-0 inline-flex items-center gap-0.5"><GameIcon name="swords" className="h-2.5 w-2.5" /> {Math.round(char.baseStats.atk * scale)}</span>
                    </div>
                  </div>

                  {owned ? (
                    <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-between text-[9px] game-num text-neutral-200">
                        <span>کارت:</span>
                        <span>
                          {reqCards !== null ? `${owned.cardsCount}/${reqCards}` : 'حداکثر'}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-black/70 border border-white/10 overflow-hidden p-[1px]">
                        <div
                          className={`h-full rounded-full transition-all ${owned.canUpgrade ? 'bg-emerald-400' : rarityVis.bar}`}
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
                          <span className="inline-flex items-center gap-1">ارتقا <GameIcon name="upgrade" className="h-3 w-3" /> (<GameIcon name="gold" className="h-3 w-3" /> {reqGold})</span>
                        </GameButton>
                      ) : (
                        <div className="text-center text-[9px] font-black text-amber-300 py-0.5 game-title-stroke">
                          سقف لول {rarityDef.maxLevel}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center text-[9px] font-bold text-neutral-300 bg-black/45 py-1.5 rounded">
                      از طریق صندوقچه‌ها باز می‌شود
                    </div>
                  )}
                </div>

                {isPicked && (
                  <span className="absolute -top-2 -left-1.5 h-5 w-5 rounded-full bg-amber-400 text-neutral-950 text-[10px] game-num flex items-center justify-center border-2 border-[#07070d] shadow-md z-30">
                    {selectedIds.indexOf(char.id) + 1}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {/* مودال جزئیات قهرمان با نمایش تصاویر واقعی مهارت‌ها */}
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
            className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setDetailCharId(null)}
          >
            <GamePanel
              variant="gold"
              chamfer="lg"
              className="w-full max-w-[680px]"
              contentClassName="p-4 flex flex-col gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-amber-400/25 pb-3">
                <div className="flex items-center gap-3">
                  <div className="h-16 w-16 shrink-0 rounded-lg overflow-hidden border-2 border-amber-400/60 bg-black/60">
                    <SmartImage
                      src={getCharacterPortraitUrl(detailChar.id)}
                      alt={detailChar.nameFa}
                      className="w-full h-full object-cover object-top"
                      fallback={<span className="text-2xl flex items-center justify-center h-full">{factionVis.icon}</span>}
                    />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-amber-200 game-title-stroke">
                      {detailChar.nameFa}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-bold">
                      <span className={`px-1.5 py-0.5 rounded border ${factionVis.badgeBg}`}>
                        {factionDef?.nameFa}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded ${RARITY_VISUALS[detailChar.rarity].badge}`}>
                        {rarityDef.nameFa}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-black/60 border border-white/15 text-amber-200 game-num">
                        Lv.{level}
                      </span>
                      <span className="text-emerald-300 game-num inline-flex items-center gap-0.5">
                        <GameIcon name="heart" className="h-3 w-3" /> {Math.round(detailChar.baseStats.hp * scale)}
                      </span>
                      <span className="text-amber-300 game-num inline-flex items-center gap-0.5">
                        <GameIcon name="swords" className="h-3 w-3" /> {Math.round(detailChar.baseStats.atk * scale)}
                      </span>
                    </div>
                  </div>
                </div>

                <GameButton
                  variant="crimson"
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setDetailCharId(null);
                  }}
                >
                  بستن ✕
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
                        'p-2 border flex flex-col gap-2 bg-[#12111d]',
                        isUlt ? 'border-amber-400/60 shadow-[0_0_14px_rgba(251,191,36,0.18)]' : 'border-white/15',
                      ].join(' ')}
                      style={{
                        clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
                      }}
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded border border-white/15 bg-black/70">
                        <SmartImage
                          src={getSkillIconUrl(sk.id)}
                          alt={sk.nameFa}
                          className="w-full h-full object-cover object-center"
                          fallback={
                            <div
                              className="w-full h-full"
                              style={{ background: `linear-gradient(145deg, ${factionVis.vfxPrimary}55, ${factionVis.vfxDark})` }}
                            />
                          }
                        />
                        <span
                          className={[
                            'absolute top-1 right-1 px-1.5 py-[1px] rounded text-[8.5px] font-black',
                            isUlt ? 'bg-amber-400 text-neutral-950' : 'bg-black/75 text-amber-100 border border-white/15',
                          ].join(' ')}
                        >
                          {labelFa}
                        </span>
                        <span className="absolute top-1 left-1 px-1.5 py-[1px] rounded bg-black/80 text-[8.5px] game-num text-sky-300 border border-sky-400/35">
                          {isUlt ? `⚡ ${sk.auraCost ?? 0}` : `💧 ${sk.energyCost}`}
                        </span>
                      </div>

                      <div>
                        <div className="text-[11px] font-black text-amber-100 game-title-stroke leading-snug">
                          {sk.nameFa}
                        </div>
                        <p className="text-[9.5px] text-neutral-300 leading-relaxed mt-1">
                          {sk.descriptionFa}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </GamePanel>
          </div>,
          document.body,
        );
      })()}
    </div>
  );
}
