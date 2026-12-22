import {
  DEFAULT_EQUIPPED_STICKER_IDS,
  FACTION_BY_ID,
  STICKER_BY_ID,
  SUDDEN_DEATH_TURN,
  TURN_DURATION_SECONDS,
  type EmoteId,
  type FactionId,
  type MatchMode,
} from '@manhwa-arena/shared';
import { soundManager } from '../../utils/soundManager';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { SmartImage } from '../common/SmartImage';
import { SoundToggleButton } from '../common/SoundToggleButton';
import { AnimatedSticker, AvatarFrame, GameButton, GameIcon, LeagueBadge, ResourceIcon } from '../game-ui';
import { useGameStore } from '../../store/gameStore';
import { FACTION_VISUALS } from './constants';

interface ArenaTopHudProps {
  playerName: string;
  playerTrophies: number;
  playerFrameId?: string;
  playerCollectorAvatarId?: string | null;
  playerAvatarHeroId?: string | null;
  playerFallbackHeroId?: string | null;
  mySynergyFaction: FactionId | null;
  mySynergyCount: number;
  opponentName: string;
  opponentTrophies: number;
  opponentFrameId?: string;
  opponentCollectorAvatarId?: string | null;
  opponentAvatarHeroId?: string | null;
  opponentFallbackHeroId?: string | null;
  enemySynergyFaction: FactionId | null;
  enemySynergyCount: number;
  matchMode: MatchMode;
  turn: number;
  isMyTurn: boolean;
  isAnimating: boolean;
  secondsLeft: number;
  connected: boolean;
  emoteMenuOpen: boolean;
  emoteCooldownLeft: number;
  onToggleEmoteMenu: () => void;
  onPickEmote: (emoteId: EmoteId) => void;
  onEndTurn: () => void;
  onBackToLobby: () => void;
}

export function ArenaTopHud({
  playerName,
  playerTrophies,
  playerFrameId,
  playerCollectorAvatarId,
  playerAvatarHeroId,
  playerFallbackHeroId,
  mySynergyFaction,
  mySynergyCount,
  opponentName,
  opponentTrophies,
  opponentFrameId,
  opponentCollectorAvatarId,
  opponentAvatarHeroId,
  opponentFallbackHeroId,
  enemySynergyFaction,
  enemySynergyCount,
  matchMode,
  turn,
  isMyTurn,
  isAnimating,
  secondsLeft,
  connected,
  emoteMenuOpen,
  emoteCooldownLeft,
  onToggleEmoteMenu,
  onPickEmote,
  onEndTurn,
  onBackToLobby,
}: ArenaTopHudProps) {
  const timerPercent = Math.max(0, Math.min(100, (secondsLeft / TURN_DURATION_SECONDS) * 100));
  const mySynergyDef = mySynergyFaction ? FACTION_BY_ID.get(mySynergyFaction) : undefined;
  const enemySynergyDef = enemySynergyFaction ? FACTION_BY_ID.get(enemySynergyFaction) : undefined;
  const equippedFrameId = useGameStore((s) => s.profile?.equippedFrameId);
  const profileCollectorAvatarId = useGameStore((s) => s.profile?.collectorAvatarId);
  const profileAvatarHeroId = useGameStore((s) => s.profile?.avatarHeroId);
  const equippedStickerIds = useGameStore((s) => s.profile?.equippedStickerIds);
  const resolvedPlayerFrameId = playerFrameId ?? equippedFrameId;
  const resolvedPlayerCollectorAvatarId =
    playerCollectorAvatarId ?? profileCollectorAvatarId ?? null;
  const resolvedPlayerHeroId =
    playerAvatarHeroId ?? profileAvatarHeroId ?? playerFallbackHeroId ?? null;
  const resolvedOpponentHeroId = opponentAvatarHeroId ?? opponentFallbackHeroId ?? null;
  const myStickerList = (
    equippedStickerIds && equippedStickerIds.length > 0
      ? equippedStickerIds
      : DEFAULT_EQUIPPED_STICKER_IDS
  )
    .map((id) => STICKER_BY_ID.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
  const isEmoteOnCooldown = emoteCooldownLeft > 0;

  return (
    <header
      dir="ltr"
      className="absolute top-0 inset-x-0 h-[72px] px-3 flex items-start justify-between z-[45] pointer-events-none select-none"
    >
      {/* بال چپ بالا: پلاک بازیکن خودی با خط سبز تفکیک */}
      <div dir="rtl" className="relative flex items-center mt-1.5 pointer-events-auto">
        <div className="relative z-20 -ml-3 shrink-0 rounded-full ring-2 ring-[#10B981]/75">
          <AvatarFrame
            frameId={resolvedPlayerFrameId}
            collectorAvatarId={resolvedPlayerCollectorAvatarId}
            sizeClass="h-11 w-11"
          >
            {resolvedPlayerHeroId ? (
              <SmartImage
                src={getCharacterPortraitUrl(resolvedPlayerHeroId)}
                alt={playerName}
                className="h-full w-full object-cover object-top"
                fallback={
                  <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                    <GameIcon name="swords" className="h-5 w-5 text-[#10B981]" />
                  </div>
                }
              />
            ) : (
              <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                <GameIcon name="swords" className="h-5 w-5 text-[#10B981]" />
              </div>
            )}
          </AvatarFrame>
        </div>

        <div
          className="p-[1px]"
          style={{
            clipPath: 'polygon(12px 0, 100% 0, 100% 100%, 0 100%)',
            backgroundColor: '#38445C',
          }}
        >
          <div
            className="relative pr-4 pl-5 py-1 min-w-[164px] bg-[#0E121B]/94 overflow-hidden"
            style={{
              clipPath: 'polygon(11px 0, 100% 0, 100% 100%, 0 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
            }}
          >
            {/* خط سبز تفکیک بازیکن خودی */}
            <span aria-hidden="true" className="pointer-events-none absolute right-0 inset-y-0 w-[2px] bg-[#10B981]" />
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#F1EFEA] truncate max-w-[96px]">
                {playerName}
              </span>
              <LeagueBadge trophies={playerTrophies} compact />
              <span className="inline-flex items-center gap-0.5 text-[10px] game-num text-[#E6A83A]">
                <ResourceIcon kind="trophies" className="h-3.5 w-3.5" />
                {formatFaNumber(playerTrophies)}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              {mySynergyDef && mySynergyCount >= 2 ? (
                <span className="inline-flex items-center gap-1 text-[8.5px] font-bold px-1.5 py-[1px] bg-[#0F1D2E] border border-[#38BDF8]/50 text-[#38BDF8]">
                  <GameIcon name={FACTION_VISUALS[mySynergyDef.id].icon} className="h-3 w-3 text-[#38BDF8]" />
                  <span>
                    سینرژی {mySynergyDef.nameFa} ({formatFaNumber(mySynergyCount)})
                  </span>
                </span>
              ) : (
                <span className="text-[8.5px] text-[#647087] font-medium">بدون سینرژی فعال</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* پنل آویزان بالای وسط (Top Center Hanging Crest) */}
      <div className="absolute left-1/2 -translate-x-1/2 top-0 flex flex-col items-center z-40 pointer-events-auto">
        <div
          className="relative px-[1.5px] pb-[2px]"
          style={{
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 14px 100%)',
            backgroundColor: '#38445C',
          }}
        >
          <div
            dir="rtl"
            className="flex items-center gap-2.5 px-6 pt-1.5 pb-2 bg-[#0E121B]/94"
            style={{
              clipPath: 'polygon(0 0, 100% 0, calc(100% - 13px) 100%, 13px 100%)',
              boxShadow: 'inset 0 -1px 0 rgba(230,168,58,0.4)',
            }}
          >
            {/* دکمه اتمام نوبت */}
            <GameButton
              variant={isMyTurn && !isAnimating ? 'crimson' : 'stone'}
              size="xs"
              disabledTone="readable"
              disabled={!isMyTurn || isAnimating}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onEndTurn();
              }}
              className="whitespace-nowrap min-w-[78px] h-[30px]"
            >
              اتمام نوبت
            </GameButton>

            {/* شمارنده درشت نوبت + نوار تایمر */}
            <div className="flex flex-col items-center min-w-[108px]">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="font-display text-[19px] text-[#E6A83A] leading-none pt-0.5 game-num">
                  {formatFaNumber(turn)}/{formatFaNumber(SUDDEN_DEATH_TURN)}
                </span>
                <span
                  className={[
                    'text-[10px] font-bold',
                    isMyTurn ? 'text-[#10B981]' : 'text-[#E11D48]',
                  ].join(' ')}
                >
                  {isMyTurn
                    ? 'نوبت شما'
                    : matchMode === 'pvp'
                      ? 'نوبت حریف'
                      : 'نوبت دشمن'}
                </span>
              </div>

              <div className="mt-1 w-full h-[6px] bg-[#090B10] border border-[#262F42] overflow-hidden">
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${timerPercent}%`,
                    backgroundColor:
                      secondsLeft <= 5
                        ? '#E11D48'
                        : isMyTurn
                          ? '#10B981'
                          : '#E6A83A',
                  }}
                />
              </div>
            </div>

            {/* تایمر عددی */}
            <div className="min-w-[34px] h-[30px] px-1.5 flex items-center justify-center border border-[#38445C] bg-[#090B10]">
              <span
                className={[
                  'text-sm game-num leading-none',
                  secondsLeft <= 5 ? 'text-[#E11D48] animate-pulse' : 'text-[#F1EFEA]',
                ].join(' ')}
              >
                {formatFaNumber(secondsLeft)}
              </span>
            </div>
          </div>
        </div>

        {/* زبانه دکمه استیکر / کری‌خوانی */}
        <div className="relative -mt-[1px]">
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onToggleEmoteMenu();
            }}
            title="ایموجی و کری‌خوانی"
            className={[
              'px-4 py-0.5 text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 border border-t-0 border-[#38445C]',
              isEmoteOnCooldown
                ? 'bg-[#11151E] text-[#647087]'
                : emoteMenuOpen
                  ? 'bg-[#A96818] text-[#FFF8E7] border-[#E6A83A]'
                  : 'bg-[#0E121B]/94 text-[#F1EFEA] hover:text-[#FDE68A]',
            ].join(' ')}
            style={{
              clipPath: 'polygon(0 0, 100% 0, calc(100% - 7px) 100%, 7px 100%)',
            }}
          >
            <GameIcon name="emote_badge" className="h-3.5 w-3.5" />
            <span className="game-num leading-none">
              {isEmoteOnCooldown ? `${formatFaNumber(emoteCooldownLeft)}ث` : '•••'}
            </span>
          </button>

          {emoteMenuOpen && (
            <div
              dir="rtl"
              className="absolute top-7 left-1/2 -translate-x-1/2 w-[274px] z-50 border border-[#38445C] bg-[#0D111A] p-2.5 grid grid-cols-2 gap-1.5"
            >
              <div className="col-span-2 flex items-center justify-between px-1 pb-1 border-b border-[#262F42] text-[9.5px] font-bold">
                <span className="text-[#E6A83A]">کری‌خوانی سریع</span>
                {isEmoteOnCooldown ? (
                  <span className="text-[#E11D48] game-num">انتظار: {formatFaNumber(emoteCooldownLeft)}ث</span>
                ) : (
                  <span className="text-[#10B981]">آماده</span>
                )}
              </div>
              {myStickerList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={isEmoteOnCooldown || !connected}
                  onClick={() => onPickEmote(item.id as EmoteId)}
                  className={[
                    'flex items-center gap-2 px-2 py-1.5 text-right transition-colors border',
                    isEmoteOnCooldown || !connected
                      ? 'bg-[#090B10] border-[#1E2534] text-[#647087] cursor-not-allowed opacity-60'
                      : 'bg-[#11151E] border-[#262F42] hover:border-[#E6A83A] hover:bg-[#181E2B] text-[#F1EFEA] cursor-pointer',
                  ].join(' ')}
                >
                  <AnimatedSticker stickerId={item.id} sizeClass="h-9 w-9" animateEnter={false} hoverOnly />
                  <span className="flex flex-col items-start min-w-0">
                    <span className="text-[10px] font-bold leading-tight truncate text-[#F1EFEA]">
                      {item.nameFa}
                    </span>
                    <span className="text-[8.5px] font-medium text-[#96A0B5] leading-tight truncate">
                      {item.calloutText}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* بال راست بالا: کنترل صدا + خروج + پلاک حریف */}
      <div dir="rtl" className="relative flex items-center gap-1.5 mt-1.5 pointer-events-auto">
        <SoundToggleButton align="end" />
        <GameButton
          variant="stone"
          size="xs"
          className="h-[30px]"
          onClick={() => {
            soundManager.playSfx('ui_click');
            onBackToLobby();
          }}
        >
          خروج
        </GameButton>

        <div className="relative flex items-center">
          <div
            className="p-[1px]"
            style={{
              clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 100%, 0 100%)',
              backgroundColor: '#38445C',
            }}
          >
            <div
              className="relative pl-4 pr-5 py-1 min-w-[158px] text-left bg-[#0E121B]/94 overflow-hidden"
              style={{
                clipPath: 'polygon(0 0, calc(100% - 11px) 0, 100% 100%, 0 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
              }}
            >
              {/* خط سرخ تفکیک حریف */}
              <span aria-hidden="true" className="pointer-events-none absolute left-0 inset-y-0 w-[2px] bg-[#E11D48]" />
              <div className="flex items-center justify-end gap-1.5">
                <span className="inline-flex items-center gap-0.5 text-[10px] game-num text-[#FDA4AF]">
                  <ResourceIcon kind="trophies" className="h-3.5 w-3.5" />
                  {formatFaNumber(opponentTrophies)}
                </span>
                <LeagueBadge trophies={opponentTrophies} compact />
                <span className="text-[11px] font-bold text-[#F1EFEA] truncate max-w-[92px]">
                  {opponentName}
                </span>
              </div>
              <div className="flex items-center justify-end gap-1 mt-0.5">
                {enemySynergyDef && enemySynergyCount >= 2 ? (
                  <span className="inline-flex items-center gap-1 text-[8.5px] font-bold px-1.5 py-[1px] bg-[#260D15] border border-[#E11D48]/50 text-[#FDA4AF]">
                    <GameIcon name={FACTION_VISUALS[enemySynergyDef.id].icon} className="h-3 w-3 text-[#FDA4AF]" />
                    <span>
                      سینرژی {enemySynergyDef.nameFa} ({formatFaNumber(enemySynergyCount)})
                    </span>
                  </span>
                ) : (
                  <span className="text-[8.5px] text-[#647087] font-medium">بدون سینرژی فعال</span>
                )}
              </div>
            </div>
          </div>

          <div className="relative z-20 -mr-3 shrink-0 rounded-full ring-2 ring-[#E11D48]/75">
            <AvatarFrame
              frameId={opponentFrameId}
              collectorAvatarId={opponentCollectorAvatarId}
              sizeClass="h-11 w-11"
            >
              {resolvedOpponentHeroId ? (
                <SmartImage
                  src={getCharacterPortraitUrl(resolvedOpponentHeroId)}
                  alt={opponentName}
                  className="h-full w-full object-cover object-top"
                  fallback={
                    <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                      <GameIcon name={matchMode === 'pve' ? 'boss' : 'swords'} className="h-5 w-5 text-[#E11D48]" />
                    </div>
                  }
                />
              ) : (
                <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                  <GameIcon name={matchMode === 'pve' ? 'boss' : 'swords'} className="h-5 w-5 text-[#E11D48]" />
                </div>
              )}
            </AvatarFrame>
          </div>
        </div>
      </div>
    </header>
  );
}
