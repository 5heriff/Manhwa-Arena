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
      className="absolute top-0 inset-x-0 h-[72px] px-3 flex items-start justify-between z-30 pointer-events-none select-none"
    >
      {/* بال چپ بالا: پلاک نامتقارن بازیکن خودی + مدالیون سینرژی */}
      <div dir="rtl" className="relative flex items-center mt-1.5 pointer-events-auto">
        {/* مدالیون بیرونی آواتار خودی */}
        <div className="relative z-20 -ml-3 shrink-0 rounded-full ring-2 ring-emerald-400/55 shadow-[0_0_14px_rgba(16,185,129,0.35)]">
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
                  <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#065f46,_#031a15)] flex items-center justify-center">
                    <GameIcon name="swords" className="h-5 w-5" />
                  </div>
                }
              />
            ) : (
              <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#065f46,_#031a15)] flex items-center justify-center">
                <GameIcon name="swords" className="h-5 w-5" />
              </div>
            )}
          </AvatarFrame>
        </div>

        {/* بدنه پلاک اریب نام بازیکن خودی */}
        <div
          className="p-[2px]"
          style={{
            clipPath: 'polygon(14px 0, 100% 0, 100% 100%, 0 100%)',
            background: 'linear-gradient(180deg, #e3be76 0%, #8f6729 60%, #3a260b 100%)',
            filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.88))',
          }}
        >
          <div
            className="pr-4 pl-5 py-1 min-w-[162px]"
            style={{
              clipPath: 'polygon(12px 0, 100% 0, 100% 100%, 0 100%)',
              background: 'linear-gradient(180deg, #162426 0%, #0d1419 60%, #080b10 100%)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-black text-amber-50 truncate max-w-[96px] game-title-stroke">
                {playerName}
              </span>
              <LeagueBadge trophies={playerTrophies} compact />
              <span className="inline-flex items-center gap-0.5 text-[10px] game-num text-amber-300">
                <ResourceIcon kind="trophies" className="h-3.5 w-3.5" />
                {playerTrophies.toLocaleString('fa-IR')}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              {mySynergyDef && mySynergyCount >= 2 ? (
                <span
                  className={`inline-flex items-center gap-1 text-[8.5px] font-black px-1.5 py-[1px] rounded-[4px] border ${FACTION_VISUALS[mySynergyDef.id].badgeBg}`}
                >
                  <GameIcon name={FACTION_VISUALS[mySynergyDef.id].icon} className="h-3 w-3" />
                  <span>
                    سینرژی {mySynergyDef.nameFa} ({mySynergyCount})
                  </span>
                </span>
              ) : (
                <span className="text-[8.5px] text-neutral-400 font-bold">بدون سینرژی فعال</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* پنل آویزان بالای وسط (Top Center Hanging Crest) چسبیده به لبه بالای صفحه */}
      <div className="absolute left-1/2 -translate-x-1/2 top-0 flex flex-col items-center z-40 pointer-events-auto">
        <div
          className="relative px-[3px] pb-[3px]"
          style={{
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 16px) 100%, 16px 100%)',
            background: 'linear-gradient(180deg, #f3d28e 0%, #9a6c22 52%, #4a2e0b 100%)',
            filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.92))',
          }}
        >
          <div
            dir="rtl"
            className="flex items-center gap-2.5 px-6 pt-1.5 pb-2"
            style={{
              clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 14px 100%)',
              background: 'linear-gradient(180deg, #211d2b 0%, #12111d 55%, #090910 100%)',
              boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.85)',
            }}
          >
            {/* دکمه سه‌بعدی اتمام نوبت */}
            <GameButton
              variant={isMyTurn && !isAnimating ? 'crimson' : 'stone'}
              size="xs"
              disabled={!isMyTurn || isAnimating}
              onClick={() => {
                soundManager.playSfx('ui_click');
                onEndTurn();
              }}
              className="whitespace-nowrap min-w-[78px]"
            >
              اتمام نوبت
            </GameButton>

            {/* شمارنده درشت نوبت + نوار تایمر ۳۰ ثانیه‌ای براق فرورفته در قاب */}
            <div className="flex flex-col items-center min-w-[106px]">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="text-base game-num-lg text-amber-200 leading-none">
                  {turn}/{SUDDEN_DEATH_TURN}
                </span>
                <span
                  className={[
                    'text-[10px] font-black game-title-stroke',
                    isMyTurn ? 'text-emerald-300' : 'text-rose-300',
                  ].join(' ')}
                >
                  {isMyTurn
                    ? 'نوبت شما'
                    : matchMode === 'pvp'
                      ? 'نوبت حریف'
                      : 'نوبت دشمن'}
                </span>
              </div>

              <div className="mt-1 w-full h-[9px] rounded-full bg-[#06060b] border border-amber-500/40 p-[1.5px] shadow-[inset_0_2px_4px_rgba(0,0,0,0.9)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200 relative overflow-hidden"
                  style={{
                    width: `${timerPercent}%`,
                    background:
                      secondsLeft <= 5
                        ? 'linear-gradient(180deg, #fda4af 0%, #e11d48 55%, #881337 100%)'
                        : isMyTurn
                          ? 'linear-gradient(180deg, #a7f3d0 0%, #10b981 55%, #047857 100%)'
                          : 'linear-gradient(180deg, #fef08a 0%, #f59e0b 55%, #92400e 100%)',
                    boxShadow:
                      secondsLeft <= 5
                        ? '0 0 8px rgba(244,63,94,0.85)'
                        : '0 0 6px rgba(52,211,153,0.65)',
                  }}
                >
                  <div className="absolute inset-x-0 top-0 h-[45%] bg-white/35" />
                </div>
              </div>
            </div>

            {/* تایمر عددی کادردار */}
            <div
              className="min-w-[34px] h-[30px] px-1.5 flex items-center justify-center border border-amber-400/45 bg-[#090a12]"
              style={{
                clipPath: 'polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px)',
              }}
            >
              <span
                className={[
                  'text-sm game-num leading-none',
                  secondsLeft <= 5 ? 'text-rose-400 animate-pulse' : 'text-amber-100',
                ].join(' ')}
              >
                {secondsLeft}
              </span>
            </div>
          </div>
        </div>

        {/* زبانه کوچک آویزان زیر تاج وسط برای دکمه ایموجی / کری‌خوانی (...) */}
        <div className="relative -mt-[2px]">
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onToggleEmoteMenu();
            }}
            title="ایموجی و کری‌خوانی"
            className={[
              'px-4 py-0.5 text-[10px] font-black transition cursor-pointer flex items-center gap-1 active:translate-y-[1px]',
              isEmoteOnCooldown ? 'text-neutral-400' : emoteMenuOpen ? 'text-neutral-950' : 'text-amber-100 hover:text-amber-300',
            ].join(' ')}
            style={{
              clipPath: 'polygon(0 0, 100% 0, calc(100% - 8px) 100%, 8px 100%)',
              background: emoteMenuOpen
                ? 'linear-gradient(180deg, #fde047, #d97706)'
                : 'linear-gradient(180deg, #272133, #11101a)',
              boxShadow: '0 4px 10px rgba(0,0,0,0.85)',
              borderBottom: '2px solid #9a6c22',
            }}
          >
            <GameIcon name="emote_badge" className="h-3.5 w-3.5" />
            <span className="game-num leading-none">
              {isEmoteOnCooldown ? `${emoteCooldownLeft}s` : '•••'}
            </span>
          </button>

          {emoteMenuOpen && (
            <div
              dir="rtl"
              className="absolute top-7 left-1/2 -translate-x-1/2 p-[2px] w-[274px] z-50"
              style={{
                clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
                background: 'linear-gradient(160deg, #fde68a 0%, #9a6c22 55%, #3d2608 100%)',
                filter: 'drop-shadow(0 16px 32px rgba(0,0,0,0.95))',
              }}
            >
              <div
                className="grid grid-cols-2 gap-1.5 p-2.5"
                style={{
                  clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
                  background: 'linear-gradient(180deg, #1b1929 0%, #0b0b13 100%)',
                }}
              >
                <div className="col-span-2 flex items-center justify-between px-1 pb-1 border-b border-amber-400/20 text-[9px] font-black">
                  <span className="text-amber-300 game-title-stroke">کری‌خوانی سریع</span>
                  {isEmoteOnCooldown ? (
                    <span className="text-rose-300 game-num">انتظار: {emoteCooldownLeft}s</span>
                  ) : (
                    <span className="text-emerald-300">آماده</span>
                  )}
                </div>
                {myStickerList.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isEmoteOnCooldown || !connected}
                    onClick={() => onPickEmote(item.id as EmoteId)}
                    className={[
                      'flex items-center gap-2 px-2 py-1.5 text-right transition border',
                      isEmoteOnCooldown || !connected
                        ? 'bg-white/[0.03] border-white/5 text-neutral-500 cursor-not-allowed opacity-60'
                        : 'bg-[#232136] border-amber-500/30 hover:bg-amber-500/25 hover:border-amber-300/70 text-amber-50 cursor-pointer active:scale-95',
                    ].join(' ')}
                    style={{
                      clipPath: 'polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px)',
                    }}
                  >
                    <AnimatedSticker stickerId={item.id} sizeClass="h-9 w-9" animateEnter={false} hoverOnly />
                    <span className="flex flex-col items-start min-w-0">
                      <span className="text-[10px] font-black leading-tight truncate game-title-stroke">
                        {item.nameFa}
                      </span>
                      <span className="text-[8.5px] font-bold text-amber-200/80 leading-tight truncate">
                        {item.calloutText}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* بال راست بالا: کنترل صدا + خروج + پلاک نامتقارن حریف */}
      <div dir="rtl" className="relative flex items-center gap-1.5 mt-1.5 pointer-events-auto">
        <SoundToggleButton align="end" />
        <GameButton
          variant="stone"
          size="xs"
          onClick={() => {
            soundManager.playSfx('ui_click');
            onBackToLobby();
          }}
        >
          خروج
        </GameButton>

        <div className="relative flex items-center">
          {/* بدنه پلاک اریب نام حریف */}
          <div
            className="p-[2px]"
            style={{
              clipPath: 'polygon(0 0, calc(100% - 14px) 0, 100% 100%, 0 100%)',
              background: 'linear-gradient(180deg, #f4a395 0%, #9f1239 60%, #4c0519 100%)',
              filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.88))',
            }}
          >
            <div
              className="pl-4 pr-5 py-1 min-w-[156px] text-left"
              style={{
                clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 100%, 0 100%)',
                background: 'linear-gradient(180deg, #2b131d 0%, #160a12 60%, #090509 100%)',
              }}
            >
              <div className="flex items-center justify-end gap-1.5">
                <span className="inline-flex items-center gap-0.5 text-[10px] game-num text-rose-300">
                  <ResourceIcon kind="trophies" className="h-3.5 w-3.5" />
                  {opponentTrophies.toLocaleString('fa-IR')}
                </span>
                <LeagueBadge trophies={opponentTrophies} compact />
                <span className="text-[11px] font-black text-rose-50 truncate max-w-[92px] game-title-stroke">
                  {opponentName}
                </span>
              </div>
              <div className="flex items-center justify-end gap-1 mt-0.5">
                {enemySynergyDef && enemySynergyCount >= 2 ? (
                  <span
                    className={`inline-flex items-center gap-1 text-[8.5px] font-black px-1.5 py-[1px] rounded-[4px] border ${FACTION_VISUALS[enemySynergyDef.id].badgeBg}`}
                  >
                  <GameIcon name={FACTION_VISUALS[enemySynergyDef.id].icon} className="h-3 w-3" />
                    <span>
                      سینرژی {enemySynergyDef.nameFa} ({enemySynergyCount})
                    </span>
                  </span>
                ) : (
                  <span className="text-[8.5px] text-neutral-400 font-bold">بدون سینرژی فعال</span>
                )}
              </div>
            </div>
          </div>

          {/* مدالیون بیرونی آواتار حریف */}
          <div className="relative z-20 -mr-3 shrink-0 rounded-full ring-2 ring-rose-500/60 shadow-[0_0_14px_rgba(244,63,94,0.35)]">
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
                    <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#881337,_#1f0610)] flex items-center justify-center">
                      <GameIcon name={matchMode === 'pve' ? 'boss' : 'swords'} className="h-5 w-5" />
                    </div>
                  }
                />
              ) : (
                <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#881337,_#1f0610)] flex items-center justify-center">
                  <GameIcon name={matchMode === 'pve' ? 'boss' : 'swords'} className="h-5 w-5" />
                </div>
              )}
            </AvatarFrame>
          </div>
        </div>
      </div>
    </header>
  );
}
