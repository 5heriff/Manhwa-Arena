import { useEffect, useState } from 'react';
import {
  CHARACTER_BY_ID,
  type EmoteId,
  type ShopItemDTO,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { useGameStore } from '../../store/gameStore';
import { useShopStore } from '../../store/shopStore';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { AvatarFrame, EmoteSticker, GameButton, GameIcon } from '../game-ui';

interface ShopTabProps {
  profile: UserProfileDTO;
}

const SECTION_META: Array<{ key: ShopItemDTO['category']; titleFa: string; subtitleFa: string }> = [
  {
    key: 'crystals',
    titleFa: 'بسته‌های تستی کریستال',
    subtitleFa: 'پرداخت شبیه‌سازی‌شده کرونکو با idempotencyKey',
  },
  {
    key: 'gold',
    titleFa: 'بسته‌های سکه طلا',
    subtitleFa: 'مناسب برای ارتقای سریع قهرمانان',
  },
  {
    key: 'chest',
    titleFa: 'صندوقچه‌های فوری',
    subtitleFa: 'بلافاصله باز می‌شوند و کارت‌ها را اضافه می‌کنند',
  },
];

function formatCountdown(targetIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((new Date(targetIso).getTime() - nowMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ShopTab({ profile }: ShopTabProps) {
  const [section, setSection] = useState<'daily' | 'cosmetics' | 'currency'>('daily');
  const [nowMs, setNowMs] = useState(Date.now());

  const shopItems = useGameStore((s) => s.shopItems);
  const loadShop = useGameStore((s) => s.loadShop);
  const purchaseShopItem = useGameStore((s) => s.purchaseShopItem);
  const gameBusy = useGameStore((s) => s.isBusy);

  const dailyOffers = useShopStore((s) => s.dailyOffers);
  const cosmetics = useShopStore((s) => s.cosmetics);
  const adStatus = useShopStore((s) => s.adStatus);
  const shopBusy = useShopStore((s) => s.isBusy);
  const loadAll = useShopStore((s) => s.loadAll);
  const claimDailyOffer = useShopStore((s) => s.claimDailyOffer);
  const purchaseCosmetic = useShopStore((s) => s.purchaseCosmetic);
  const equipFrame = useShopStore((s) => s.equipFrame);
  const toggleSticker = useShopStore((s) => s.toggleSticker);
  const startAd = useShopStore((s) => s.startAd);

  const isBusy = gameBusy || shopBusy;

  useEffect(() => {
    if (shopItems.length === 0) void loadShop();
    void loadAll();
  }, [shopItems.length, loadShop, loadAll]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="h-full w-full flex flex-col gap-2.5 overflow-hidden select-none">
      {/* تب‌های ۳ بخش فروشگاه */}
      <div className="shrink-0 flex items-center justify-between gap-2 pb-1.5 border-b border-amber-400/25">
        <div className="flex items-center gap-1.5">
          <GameButton
            variant={section === 'daily' ? 'gold' : 'stone'}
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setSection('daily');
            }}
          >
            <GameIcon name="gift" className="h-3.5 w-3.5" />
            پیشنهادهای روزانه
          </GameButton>
          <GameButton
            variant={section === 'cosmetics' ? 'arcane' : 'stone'}
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setSection('cosmetics');
            }}
          >
            <GameIcon name="frame" className="h-3.5 w-3.5" />
            ویترین کازمتیک‌ها
          </GameButton>
          <GameButton
            variant={section === 'currency' ? 'emerald' : 'stone'}
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setSection('currency');
            }}
          >
            <GameIcon name="crystal" className="h-3.5 w-3.5" />
            کریستال و سکه
          </GameButton>
        </div>

        {section === 'daily' && dailyOffers?.resetsAt && (
          <span className="text-[10px] font-bold text-amber-200/80 flex items-center gap-1.5">
            <GameIcon name="clock" className="h-3.5 w-3.5" />
            ریست روزانه:
            <span dir="ltr" className="game-num text-amber-300">
              {formatCountdown(dailyOffers.resetsAt, nowMs)}
            </span>
          </span>
        )}
      </div>

      {/* محتوای اسکرول‌شونده بخش فعال */}
      <div className="flex-1 min-h-0 overflow-y-auto game-scroll pl-1 space-y-3">
        {section === 'daily' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              {dailyOffers?.offers.map((offer) => {
                const charDef = offer.rewardCharacterId
                  ? CHARACTER_BY_ID.get(offer.rewardCharacterId)
                  : undefined;
                const canAfford =
                  offer.costCurrency === 'free'
                    ? true
                    : offer.costCurrency === 'crystals'
                      ? profile.crystals >= offer.costAmount
                      : profile.gold >= offer.costAmount;

                return (
                  <div
                    key={offer.slotIndex}
                    className={[
                      'relative p-3 border flex flex-col justify-between gap-2.5',
                      offer.claimed
                        ? 'bg-black/40 border-white/10 opacity-70'
                        : offer.kind === 'free_gift'
                          ? 'bg-gradient-to-b from-emerald-950/60 to-[#0e101b] border-emerald-400/55'
                          : 'bg-gradient-to-b from-amber-950/45 to-[#0f0f1c] border-amber-400/45',
                    ].join(' ')}
                    style={{
                      clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
                    }}
                  >
                    {offer.discountPercent && !offer.claimed && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-black">
                        {offer.discountPercent}%-
                      </span>
                    )}

                    <div className="flex flex-col items-center text-center gap-1.5">
                      <div className="h-14 w-14 rounded-lg bg-black/50 border border-amber-400/35 overflow-hidden flex items-center justify-center">
                        {offer.rewardCharacterId ? (
                          <SmartImage
                            src={getCharacterPortraitUrl(offer.rewardCharacterId)}
                            alt={charDef?.nameFa ?? ''}
                            className="w-full h-full object-cover object-top"
                            fallback={<GameIcon name="card" className="h-8 w-8" />}
                          />
                        ) : (
                          <GameIcon name="gold_vault" className="h-9 w-9" />
                        )}
                      </div>
                      <div className="text-xs font-black text-amber-50 game-title-stroke">
                        {offer.titleFa}
                      </div>
                      <div className="text-[10px] text-neutral-300 leading-snug">
                        {offer.descriptionFa}
                      </div>
                    </div>

                    <GameButton
                      variant={
                        offer.claimed
                          ? 'stone'
                          : offer.costCurrency === 'free'
                            ? 'emerald'
                            : 'gold'
                      }
                      size="xs"
                      fullWidth
                      disabled={offer.claimed || isBusy || !canAfford}
                      onClick={() => void claimDailyOffer(offer.slotIndex)}
                    >
                      {offer.claimed ? (
                        'دریافت شد'
                      ) : offer.costCurrency === 'free' ? (
                        'دریافت رایگان'
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <GameIcon
                            name={offer.costCurrency === 'crystals' ? 'crystal' : 'gold'}
                            className="h-3 w-3"
                          />
                          {offer.costAmount}
                        </span>
                      )}
                    </GameButton>
                  </div>
                );
              })}
            </div>

            {/* کارت تبلیغ جایزه‌دار برای سکه رایگان (فقط در صورت فعال بودن از سرور) */}
            {adStatus?.enabled && (
              <div className="p-3 rounded-lg border border-violet-400/45 bg-gradient-to-l from-violet-950/60 to-[#0f101f] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-lg bg-black/50 border border-violet-400/40 flex items-center justify-center">
                    <GameIcon name="play" className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-amber-100 game-title-stroke">
                      بسته سکه رایگان با تبلیغ جایزه‌دار
                    </div>
                    <div className="text-[10px] text-neutral-300 mt-0.5 flex items-center gap-2">
                      <span>جایزه: +{adStatus.freeGoldReward} سکه</span>
                      <span>•</span>
                      <span>
                        سهمیه امروز: {adStatus.remainingToday}/{adStatus.dailyLimit}
                      </span>
                      {adStatus.cooldownRemainingSec > 0 && (
                        <span className="text-amber-300">
                          • انتظار: {adStatus.cooldownRemainingSec}s
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <GameButton
                  variant={adStatus.canWatch ? 'arcane' : 'stone'}
                  size="sm"
                  disabled={!adStatus.canWatch || isBusy}
                  onClick={() => void startAd('free_gold')}
                >
                  {adStatus.remainingToday <= 0
                    ? 'سهمیه تمام شد'
                    : adStatus.cooldownRemainingSec > 0
                      ? `صبر (${adStatus.cooldownRemainingSec}s)`
                      : 'تماشای تبلیغ'}
                </GameButton>
              </div>
            )}
          </div>
        )}

        {section === 'cosmetics' && cosmetics && (
          <div className="space-y-4">
            <section className="space-y-2">
              <div className="text-xs font-black text-amber-300 border-b border-amber-400/20 pb-1">
                قاب‌های پروفایل ({cosmetics.frames.length})
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {cosmetics.frames.map((frame) => (
                  <div
                    key={frame.id}
                    className={[
                      'p-2.5 rounded-lg border flex flex-col items-center text-center gap-2',
                      frame.equipped
                        ? 'bg-emerald-950/35 border-emerald-400/60'
                        : 'bg-[#161526]/90 border-white/10',
                    ].join(' ')}
                  >
                    <AvatarFrame frameId={frame.id} sizeClass="h-12 w-12">
                      <div className="h-full w-full bg-[#1a1333] flex items-center justify-center">
                        <GameIcon name="crown" className="h-6 w-6" />
                      </div>
                    </AvatarFrame>
                    <div>
                      <div className="text-[11px] font-black text-amber-50">{frame.nameFa}</div>
                      <div className="text-[9px] text-neutral-400 mt-0.5 line-clamp-1">
                        {frame.descriptionFa}
                      </div>
                    </div>
                    {frame.equipped ? (
                      <GameButton variant="stone" size="xs" fullWidth disabled>
                        فعال
                      </GameButton>
                    ) : frame.owned ? (
                      <GameButton
                        variant="emerald"
                        size="xs"
                        fullWidth
                        disabled={isBusy}
                        onClick={() => void equipFrame(frame.id)}
                      >
                        تجهیز قاب
                      </GameButton>
                    ) : (
                      <GameButton
                        variant={profile.crystals >= frame.priceCrystals ? 'gold' : 'stone'}
                        size="xs"
                        fullWidth
                        disabled={isBusy || profile.crystals < frame.priceCrystals}
                        onClick={() => void purchaseCosmetic(frame.id)}
                      >
                        <span className="inline-flex items-center gap-1">
                          خرید <GameIcon name="crystal" className="h-3 w-3" /> {frame.priceCrystals}
                        </span>
                      </GameButton>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between border-b border-violet-400/20 pb-1">
                <span className="text-xs font-black text-violet-200">
                  استیکرهای کمیک وسط بازی
                </span>
                <span className="text-[10px] text-neutral-300">
                  فعال: {cosmetics.equippedStickerIds.length}/6
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {cosmetics.stickers.map((sticker) => (
                  <div
                    key={sticker.id}
                    className={[
                      'p-2 rounded-lg border flex flex-col items-center text-center gap-1.5',
                      sticker.equipped
                        ? 'bg-violet-950/45 border-violet-400/70'
                        : 'bg-[#151423]/90 border-white/10',
                    ].join(' ')}
                  >
                    <EmoteSticker emoteId={sticker.id as EmoteId} className="h-10 w-10" />
                    <div className="text-[9.5px] font-black text-amber-50 truncate w-full">
                      {sticker.nameFa}
                    </div>
                    {sticker.owned ? (
                      <GameButton
                        variant={sticker.equipped ? 'emerald' : 'stone'}
                        size="xs"
                        fullWidth
                        disabled={isBusy}
                        onClick={() => void toggleSticker(sticker.id)}
                      >
                        {sticker.equipped ? 'فعال' : 'انتخاب'}
                      </GameButton>
                    ) : (
                      <GameButton
                        variant={profile.crystals >= sticker.priceCrystals ? 'gold' : 'stone'}
                        size="xs"
                        fullWidth
                        disabled={isBusy || profile.crystals < sticker.priceCrystals}
                        onClick={() => void purchaseCosmetic(sticker.id)}
                      >
                        <span className="inline-flex items-center gap-0.5">
                          <GameIcon name="crystal" className="h-2.5 w-2.5" /> {sticker.priceCrystals}
                        </span>
                      </GameButton>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {section === 'currency' &&
          SECTION_META.map((sec) => {
            const items = shopItems.filter((item) => item.category === sec.key);
            if (items.length === 0) return null;

            return (
              <section key={sec.key} className="space-y-2">
                <div className="flex items-baseline justify-between border-b border-amber-400/25 pb-1">
                  <h3 className="text-xs font-black text-amber-300 game-title-stroke">
                    {sec.titleFa}
                  </h3>
                  <span className="text-[10px] font-bold text-neutral-300">{sec.subtitleFa}</span>
                </div>

                <div
                  className={
                    sec.key === 'chest' ? 'grid grid-cols-4 gap-2.5' : 'grid grid-cols-2 gap-2.5'
                  }
                >
                  {items.map((item) => {
                    const canAfford =
                      item.costCurrency === 'toman_mock'
                        ? true
                        : item.costCurrency === 'crystals'
                          ? profile.crystals >= item.costAmount
                          : profile.gold >= item.costAmount;

                    const costLabel =
                      item.costCurrency === 'toman_mock'
                        ? `${item.costAmount.toLocaleString('fa-IR')} تومان تستی`
                        : item.costAmount.toLocaleString('fa-IR');

                    return (
                      <div
                        key={item.id}
                        className="relative p-3 rounded-lg border border-amber-400/35 bg-[#151424]/95 flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="h-10 w-10 rounded bg-black/55 border border-amber-400/35 flex items-center justify-center shrink-0">
                            <GameIcon name={item.icon} className="h-6 w-6" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-amber-50 truncate">
                              {item.titleFa}
                            </div>
                            <div className="text-[10px] text-neutral-300 leading-snug mt-0.5">
                              {item.descriptionFa}
                            </div>
                          </div>
                        </div>

                        <GameButton
                          variant={
                            !canAfford || isBusy
                              ? 'stone'
                              : item.costCurrency === 'toman_mock'
                                ? 'arcane'
                                : 'gold'
                          }
                          size="xs"
                          fullWidth
                          disabled={isBusy || !canAfford}
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            void purchaseShopItem(item.id);
                          }}
                        >
                          <span className="inline-flex items-center gap-1">
                            خرید (
                            {item.costCurrency !== 'toman_mock' && (
                              <GameIcon
                                name={item.costCurrency === 'crystals' ? 'crystal' : 'gold'}
                                className="h-3 w-3"
                              />
                            )}
                            {costLabel})
                          </span>
                        </GameButton>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
      </div>
    </div>
  );
}
