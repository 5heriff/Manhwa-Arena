import { useEffect, useState } from 'react';
import {
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  CHEST_CYCLE_LENGTH,
  CHEST_LABELS_FA,
  FACTION_BY_ID,
  MAX_CHEST_SLOTS,
  STAT_LABELS_FA,
  type ChestType,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS, RARITY_VISUALS, ROLE_LABELS_FA } from '../arena/constants';
import { useGameStore } from '../../store/gameStore';

interface BattleTabProps {
  profile: UserProfileDTO;
  connected: boolean;
  onFindMatch: () => void;
  onCancelFind: () => void;
  onStartPractice: () => void;
}

const CHEST_STYLE: Record<ChestType, { icon: string; border: string; bg: string }> = {
  silver: {
    icon: '🥈',
    border: 'border-slate-400/50',
    bg: 'from-slate-800/90 to-slate-950/95',
  },
  gold: {
    icon: '🥇',
    border: 'border-amber-400/60',
    bg: 'from-amber-900/55 to-slate-950/95',
  },
  epic: {
    icon: '🔮',
    border: 'border-purple-400/70',
    bg: 'from-purple-900/60 to-slate-950/95',
  },
  legendary: {
    icon: '👑',
    border: 'border-yellow-300/90',
    bg: 'from-amber-700/65 via-purple-900/50 to-slate-950/95',
  },
};

function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function BattleTab({
  profile,
  connected,
  onFindMatch,
  onCancelFind,
  onStartPractice,
}: BattleTabProps) {
  const queueSearching = useGameStore((s) => s.queueSearching);
  const queueMessageFa = useGameStore((s) => s.queueMessageFa);
  const isBusy = useGameStore((s) => s.isBusy);
  const startChestUnlock = useGameStore((s) => s.startChestUnlock);
  const openChest = useGameStore((s) => s.openChest);
  const setActiveTab = useGameStore((s) => s.setActiveTab);

  const [now, setNow] = useState(Date.now());
  const [searchSeconds, setSearchSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!queueSearching) {
      setSearchSeconds(0);
      return;
    }
    const id = setInterval(() => setSearchSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [queueSearching]);

  const charMap = new Map(profile.characters.map((c) => [c.characterId, c]));
  const chestBySlot = new Map(profile.chests.map((c) => [c.slotIndex, c]));
  const hasUnlockingChest = profile.chests.some((c) => {
    if (c.status !== 'unlocking' || !c.unlockStartAt) return false;
    const elapsed = Math.floor((now - new Date(c.unlockStartAt).getTime()) / 1000);
    return c.durationSec - elapsed > 0;
  });

  const activeSynergy = profile.activeSynergy;
  const winsUntilLegendary = CHEST_CYCLE_LENGTH - (profile.chestCycleIndex % CHEST_CYCLE_LENGTH);

  return (
    <div className="relative h-full w-full flex flex-col justify-between px-5 py-3 overflow-hidden">
      {/* بخش میانی: نمایش ۳ قهرمان تیم فعال + بج سینرژی + دکمه‌های نبرد */}
      <div className="flex-1 flex items-center justify-between gap-5 min-h-0">
        {/* سمت راست: ۳ کاراکتر تیم فعال */}
        <div className="flex-1 flex flex-col items-center justify-center min-w-0">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="text-[11px] font-extrabold text-neutral-300">
              تیم فعال (مجموع لول: <span className="text-amber-300 tabular-nums">{profile.teamLevelSum}</span>)
            </span>
            {activeSynergy ? (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${FACTION_VISUALS[activeSynergy.factionId].badgeBg}`}
              >
                {FACTION_VISUALS[activeSynergy.factionId].icon} سینرژی {activeSynergy.factionNameFa} ({activeSynergy.count}): +{Math.round(activeSynergy.bonusPercent * 100)}% {STAT_LABELS_FA[activeSynergy.stat]}
              </span>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-neutral-400">
                بدون سینرژی فعال
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 w-full max-w-[580px]">
            {profile.deck.map((charId, idx) => {
              const def = CHARACTER_BY_ID.get(charId);
              const uc = charMap.get(charId);
              if (!def || !uc) return null;
              const factionVis = FACTION_VISUALS[def.faction];
              const rarityVis = RARITY_VISUALS[def.rarity];
              const rarityDef = CHARACTERS_CATALOG.rarities[def.rarity];
              const factionDef = FACTION_BY_ID.get(def.faction);
              const scale = 1 + 0.07 * (uc.level - 1);

              return (
                <button
                  key={charId}
                  type="button"
                  onClick={() => setActiveTab('heroes')}
                  className={[
                    'relative rounded-2xl border p-3 text-right transition-all cursor-pointer bg-gradient-to-b hover:scale-[1.03] hover:brightness-110',
                    factionVis.cardGradient,
                    rarityVis.border,
                    rarityVis.glow,
                    idx === 1 ? '-translate-y-2' : '',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[9px] px-1.5 py-0.5 rounded ${rarityVis.badge}`}>
                      {rarityDef.nameFa}
                    </span>
                    <span className="text-[10px] font-black text-amber-300 bg-black/50 px-1.5 py-0.5 rounded tabular-nums">
                      Lv.{uc.level}
                    </span>
                  </div>

                  <div className="h-14 rounded-xl bg-black/35 border border-white/10 flex flex-col items-center justify-center mb-2">
                    <span className="text-3xl leading-none">{factionVis.icon}</span>
                    <span className="text-[9px] text-neutral-300 mt-1">
                      {ROLE_LABELS_FA[def.role] ?? def.role}
                    </span>
                  </div>

                  <div className="text-xs font-black text-white truncate">{def.nameFa}</div>
                  <div className="text-[9px] text-neutral-400 truncate mb-2">
                    {factionDef?.nameFa}
                  </div>

                  <div className="flex items-center justify-between text-[9px] text-neutral-200 bg-black/45 rounded-lg px-2 py-1 tabular-nums">
                    <span>❤️ {Math.round(def.baseStats.hp * scale)}</span>
                    <span>⚔️ {Math.round(def.baseStats.atk * scale)}</span>
                  </div>

                  {uc.canUpgrade && (
                    <span className="absolute -top-2 -left-1.5 px-1.5 py-0.5 rounded-full bg-emerald-400 text-neutral-950 text-[9px] font-black animate-pulse shadow">
                      ارتقا ↑
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* سمت چپ: CTA اصلی نبرد و اطلاعات صف */}
        <div className="w-[290px] shrink-0 flex flex-col gap-3 rounded-3xl bg-black/40 border border-white/10 p-4 shadow-2xl">
          <div className="flex items-center justify-between text-[11px] text-neutral-300">
            <span className="font-bold">چرخه صندوقچه افسانه‌ای</span>
            <span className="text-amber-300 font-black tabular-nums">
              {profile.chestCycleIndex % CHEST_CYCLE_LENGTH}/{CHEST_CYCLE_LENGTH}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-neutral-900 overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-l from-amber-400 via-purple-400 to-violet-500 transition-all"
              style={{
                width: `${((profile.chestCycleIndex % CHEST_CYCLE_LENGTH) / CHEST_CYCLE_LENGTH) * 100}%`,
              }}
            />
          </div>
          <p className="text-[10px] text-neutral-400 -mt-1.5">
            {winsUntilLegendary === 1
              ? 'برد بعدی: صندوقچه افسانه‌ای تضمینی! 👑'
              : `${winsUntilLegendary} برد تا صندوقچه افسانه‌ای تضمینی`}
          </p>

          <button
            type="button"
            disabled={!connected || queueSearching}
            onClick={onFindMatch}
            className={[
              'w-full py-4 rounded-2xl font-black text-base transition-all shadow-xl',
              connected && !queueSearching
                ? 'bg-gradient-to-l from-amber-500 via-orange-500 to-rose-600 text-white shadow-orange-600/30 hover:brightness-110 active:scale-[0.98] cursor-pointer'
                : 'bg-neutral-800 text-neutral-500 cursor-not-allowed',
            ].join(' ')}
          >
            {queueSearching ? 'در حال جستجو...' : '⚔️ جستجوی نبرد'}
          </button>

          <button
            type="button"
            disabled={!connected || queueSearching}
            onClick={onStartPractice}
            className={[
              'w-full py-2.5 rounded-xl font-bold text-xs border transition-all',
              connected && !queueSearching
                ? 'bg-white/5 border-white/15 text-neutral-200 hover:bg-white/10 cursor-pointer'
                : 'bg-neutral-900 border-white/5 text-neutral-600 cursor-not-allowed',
            ].join(' ')}
          >
            🤖 مبارزه تمرینی با ربات
          </button>

          <div className="text-[10px] text-center text-neutral-500">
            تعداد بازی‌های انجام‌شده: <span className="text-neutral-300 font-bold tabular-nums">{profile.totalMatchesPlayed}</span>
          </div>
        </div>
      </div>

      {/* ردیف پایین: ۴ جایگاه صندوقچه */}
      <div className="pt-2.5 border-t border-white/10 shrink-0">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-extrabold text-neutral-300">
            جایگاه صندوقچه‌ها ({profile.chests.length}/{MAX_CHEST_SLOTS})
          </span>
          <span className="text-[10px] text-neutral-500">
            با برد در نبرد رتبه‌بندی‌شده صندوقچه دریافت کنید
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          {Array.from({ length: MAX_CHEST_SLOTS }, (_, slotIdx) => {
            const chest = chestBySlot.get(slotIdx);

            if (!chest) {
              return (
                <div
                  key={slotIdx}
                  className="h-[88px] rounded-2xl border border-dashed border-white/12 bg-black/25 flex flex-col items-center justify-center text-neutral-500 gap-1"
                >
                  <span className="text-xl opacity-40">📦</span>
                  <span className="text-[10px] font-bold">جایگاه خالی</span>
                </div>
              );
            }

            const style = CHEST_STYLE[chest.chestType];
            const remainingSec =
              chest.status === 'ready'
                ? 0
                : chest.status === 'unlocking' && chest.unlockStartAt
                  ? Math.max(
                      0,
                      chest.durationSec -
                        Math.floor((now - new Date(chest.unlockStartAt).getTime()) / 1000),
                    )
                  : chest.durationSec;

            const isReady = remainingSec === 0;
            const isUnlocking = chest.status === 'unlocking' && !isReady;
            const instantCost = Math.max(
              1,
              Math.min(
                chest.chestType === 'silver'
                  ? 12
                  : chest.chestType === 'gold'
                    ? 30
                    : chest.chestType === 'epic'
                      ? 55
                      : 90,
                Math.ceil(remainingSec / 600),
              ),
            );

            return (
              <div
                key={slotIdx}
                className={[
                  'h-[88px] rounded-2xl border bg-gradient-to-b px-3 py-2 flex items-center justify-between gap-2 shadow-lg',
                  style.bg,
                  isReady ? 'border-emerald-400/80 ring-1 ring-emerald-400/40' : style.border,
                ].join(' ')}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`text-2xl shrink-0 ${isReady ? 'animate-bounce' : ''}`}>
                    {style.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-white truncate">
                      {CHEST_LABELS_FA[chest.chestType].replace('صندوقچه ', '')}
                    </div>
                    <div
                      className={[
                        'text-[10px] font-bold tabular-nums',
                        isReady
                          ? 'text-emerald-300'
                          : isUnlocking
                            ? 'text-sky-300'
                            : 'text-neutral-400',
                      ].join(' ')}
                    >
                      {isReady
                        ? 'آماده باز شدن!'
                        : isUnlocking
                          ? `⏳ ${formatDuration(remainingSec)}`
                          : `⏱ ${formatDuration(chest.durationSec)}`}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1 shrink-0">
                  {isReady ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void openChest(slotIdx, false)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-400 text-neutral-950 text-[10px] font-black hover:brightness-110 cursor-pointer"
                    >
                      باز کردن!
                    </button>
                  ) : isUnlocking ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void openChest(slotIdx, true)}
                      className="px-2 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-200 text-[10px] font-black hover:bg-sky-500/35 cursor-pointer tabular-nums"
                    >
                      💎 {instantCost} فوری
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBusy || hasUnlockingChest}
                        onClick={() => void startChestUnlock(slotIdx)}
                        className={[
                          'px-2 py-1 rounded-lg text-[9px] font-black transition',
                          !hasUnlockingChest
                            ? 'bg-amber-400/90 text-neutral-950 hover:brightness-110 cursor-pointer'
                            : 'bg-neutral-800 text-neutral-500 cursor-not-allowed',
                        ].join(' ')}
                      >
                        شروع تایمر
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void openChest(slotIdx, true)}
                        className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[9px] font-bold hover:bg-sky-500/30 cursor-pointer tabular-nums"
                      >
                        💎 {instantCost}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* لایه جستجوی مچ‌میکینگ */}
      {queueSearching && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#111324] border border-violet-400/40 p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto h-14 w-14 rounded-full border-4 border-violet-500/30 border-t-amber-400 animate-spin" />
            <div>
              <h3 className="text-lg font-black text-white">در حال جستجوی حریف...</h3>
              <p className="text-xs text-neutral-400 mt-1">
                {queueMessageFa ?? 'در حال تطبیق کاپ (۷۰٪) و مجموع لول تیم (۳۰٪)'}
              </p>
              <div className="mt-2 text-2xl font-black text-amber-300 tabular-nums">
                {searchSeconds}s
              </div>
              <p className="text-[10px] text-neutral-500 mt-1">
                در صورت نبود حریف واقعی بعد از ۱۰ ثانیه، ربات هم‌سطح وارد می‌شود.
              </p>
            </div>
            <button
              type="button"
              onClick={onCancelFind}
              className="w-full py-2.5 rounded-xl bg-white/10 border border-white/15 text-neutral-200 text-xs font-bold hover:bg-white/15 cursor-pointer"
            >
              لغو جستجو
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
