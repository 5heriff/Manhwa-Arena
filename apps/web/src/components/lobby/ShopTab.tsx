import { useEffect, useState } from 'react';
import {
  CHARACTER_BY_ID,
  type ShopItemDTO,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { useGameStore } from '../../store/gameStore';
import { useShopStore } from '../../store/shopStore';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import {
  AnimatedSticker,
  ArenaThemeOverlay,
  AvatarFrame,
  BannerBackground,
  ChatStylePreview,
  CountdownText,
  GameButton,
  GameIcon,
  PlayerTitleBadge,
  ProfileBadgeChip,
  ShowcaseAuraBackground,
  SmoothImage,
} from '../game-ui';
import { FinisherVfxOverlay, type FinisherVfxIntensity } from '../arena/FinisherVfxOverlay';

type CosmeticFilterKey =
  | 'all'
  | 'frame'
  | 'collector_avatar'
  | 'showcase_aura'
  | 'profile_badge'
  | 'profile_skin'
  | 'banner'
  | 'title'
  | 'chat_style'
  | 'finisher_vfx'
  | 'arena_theme'
  | 'sticker';

const COSMETIC_FILTERS: Array<{ key: CosmeticFilterKey; labelFa: string }> = [
  { key: 'all', labelFa: 'همه' },
  { key: 'frame', labelFa: 'قاب‌ها' },
  { key: 'collector_avatar', labelFa: 'آواتار کلکسیونی' },
  { key: 'showcase_aura', labelFa: 'هاله قهرمان' },
  { key: 'profile_badge', labelFa: 'پین‌ها' },
  { key: 'profile_skin', labelFa: 'پوسته پروفایل' },
  { key: 'banner', labelFa: 'بنر VS' },
  { key: 'title', labelFa: 'القاب' },
  { key: 'chat_style', labelFa: 'استایل چت' },
  { key: 'finisher_vfx', labelFa: 'افکت نبرد' },
  { key: 'arena_theme', labelFa: 'تم آرنا' },
  { key: 'sticker', labelFa: 'استیکر' },
];

interface ShopTabProps {
  profile: UserProfileDTO;
}

const COSMETIC_CATEGORY_DESC_FA = {
  avatar_frame: 'حاشیه نمایشی و انیمیشنی دور تصویر شما در چت، دوستان و نبرد',
  collector_avatar: 'تصویر اختصاصی مانهوایی به‌جای چهره قهرمان در کل بازی',
  banner: 'پس‌زمینه بالای پروفایل و کارت رویارویی ابتدای هر نبرد',
  title: 'عنوان افتخاری زیر نام شما در چت، پروفایل و میدان نبرد',
  chat_style: 'رنگ، هاله درخشان نام و کادر اختصاصی پیام‌های شما در چت',
  finisher_vfx: 'انیمیشن اختصاصی هنگام زدن آلتیمیت و شکست حریف در نبرد',
  arena_theme: 'تغییر حال‌وهوا، پس‌زمینه و آب‌وهوای زنده در لابی و آرنا',
  showcase_aura: 'پس‌زمینه نمایشی پشت قهرمان محبوب شما در صفحه پروفایل',
  profile_badge: 'نشان‌های کلکسیونی قابل نمایش زیر نام شما در پروفایل',
  profile_skin: 'تغییر بافت شیشه‌ای و حاشیه متالیک کل پنجره پروفایل شما',
  sticker: 'پنل‌های واکنشی برای استفاده در چت جهانی، کلن و وسط نبرد',
} as const;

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

export function ShopTab({ profile }: ShopTabProps) {
  const [section, setSection] = useState<'daily' | 'cosmetics' | 'currency'>('daily');
  const [cosmeticFilter, setCosmeticFilter] = useState<CosmeticFilterKey>('frame');
  const [previewItem, setPreviewItem] = useState<
    { kind: 'vfx'; id: string; nameFa: string } | { kind: 'theme'; id: string; nameFa: string; backgroundImageUrl?: string } | null
  >(null);
  const [previewVfxIntensity, setPreviewVfxIntensity] = useState<FinisherVfxIntensity>('ko');
  const [previewVfxReplayKey, setPreviewVfxReplayKey] = useState(0);
  const [stickerReplayKeys, setStickerReplayKeys] = useState<Record<string, number>>({});

  const replaySticker = (id: string) => {
    setStickerReplayKeys((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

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
  const equipCosmetic = useShopStore((s) => s.equipCosmetic);
  const toggleSticker = useShopStore((s) => s.toggleSticker);
  const startAd = useShopStore((s) => s.startAd);

  const isBusy = gameBusy || shopBusy;

  useEffect(() => {
    if (shopItems.length === 0) void loadShop();
    void loadAll();
  }, [shopItems.length, loadShop, loadAll]);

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
            <CountdownText targetIso={dailyOffers.resetsAt} className="game-num text-amber-300" />
          </span>
        )}
      </div>

      {/* محتوای اسکرول‌شونده بخش فعال */}
      <div className="flex-1 min-h-0 overflow-y-auto game-scroll scroll-contain pl-1 space-y-3">
        {section === 'daily' && (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2.5">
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
                          <SmoothImage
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
          <div className="space-y-4 cosmetics-static-grid">
            {/* فیلتر دسته‌بندی کازمتیک‌ها */}
            <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-white/10">
              {COSMETIC_FILTERS.map((f) => (
                <GameButton
                  key={f.key}
                  variant={cosmeticFilter === f.key ? 'gold' : 'stone'}
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setCosmeticFilter(f.key);
                  }}
                >
                  {f.labelFa}
                </GameButton>
              ))}
            </div>

            {(cosmeticFilter === 'all' || cosmeticFilter === 'frame') && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/20 pb-1">
                  <span className="text-xs font-black text-amber-300">
                    قاب‌های پروفایل ({cosmetics.frames.length})
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">
                    {COSMETIC_CATEGORY_DESC_FA.avatar_frame}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {cosmetics.frames.map((frame) => (
                    <div
                      key={frame.id}
                      className={[
                        'cosmetic-card p-2.5 rounded-lg border flex flex-col items-center text-center gap-2',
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
                      <div className="w-full min-h-[44px] flex flex-col items-center justify-center">
                        <div className="text-[11px] font-black text-amber-50 whitespace-normal break-words leading-snug text-center">
                          {frame.nameFa}
                        </div>
                        <div className="text-[9.5px] text-neutral-400 mt-0.5 whitespace-normal break-words leading-snug text-center">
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
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'banner') && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-400/20 pb-1">
                  <span className="text-xs font-black text-rose-300">
                    بنرهای پروفایل و کارت VS ({cosmetics.banners.length})
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">
                    {COSMETIC_CATEGORY_DESC_FA.banner}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {cosmetics.banners.map((banner) => (
                    <div
                      key={banner.id}
                      className={[
                        'p-2.5 rounded-lg border flex flex-col gap-2',
                        banner.equipped
                          ? 'bg-emerald-950/35 border-emerald-400/60'
                          : 'bg-[#161526]/90 border-white/10',
                      ].join(' ')}
                    >
                      <div className="relative h-14 w-full overflow-hidden rounded-md border border-white/15">
                        <BannerBackground bannerId={banner.id} />
                      </div>
                      <div className="text-center min-h-[44px] flex flex-col items-center justify-center">
                        <div className="text-[11px] font-black text-amber-50 whitespace-normal break-words leading-snug text-center">
                          {banner.nameFa}
                        </div>
                        <div className="text-[9.5px] text-neutral-400 mt-0.5 whitespace-normal break-words leading-snug text-center">
                          {banner.descriptionFa}
                        </div>
                      </div>
                      {banner.equipped ? (
                        <GameButton variant="stone" size="xs" fullWidth disabled>
                          فعال
                        </GameButton>
                      ) : banner.owned ? (
                        <GameButton
                          variant="emerald"
                          size="xs"
                          fullWidth
                          disabled={isBusy}
                          onClick={() => void equipCosmetic({ bannerId: banner.id }, 'بنر فعال شد.')}
                        >
                          تجهیز بنر
                        </GameButton>
                      ) : (
                        <GameButton
                          variant={profile.crystals >= banner.priceCrystals ? 'gold' : 'stone'}
                          size="xs"
                          fullWidth
                          disabled={isBusy || profile.crystals < banner.priceCrystals}
                          onClick={() => void purchaseCosmetic(banner.id)}
                        >
                          <span className="inline-flex items-center gap-1">
                            خرید <GameIcon name="crystal" className="h-3 w-3" /> {banner.priceCrystals}
                          </span>
                        </GameButton>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'title') && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/20 pb-1">
                  <span className="text-xs font-black text-sky-300">
                    القاب نمایشی زیر نام ({cosmetics.titles.length})
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">
                    {COSMETIC_CATEGORY_DESC_FA.title}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {cosmetics.titles.map((title) => {
                    const isAchievementOnly = Boolean(title.unlockCondition && title.priceCrystals <= 0);
                    return (
                      <div
                        key={title.id}
                        className={[
                          'p-2.5 rounded-lg border flex flex-col items-center text-center gap-2',
                          title.equipped
                            ? 'bg-emerald-950/35 border-emerald-400/60'
                            : 'bg-[#161526]/90 border-white/10',
                        ].join(' ')}
                      >
                        <div className="min-h-[40px] flex items-center justify-center">
                          <PlayerTitleBadge titleId={title.id} />
                        </div>
                        <div className="min-h-[30px] flex items-center justify-center">
                          <div className="text-[9.5px] text-neutral-300 whitespace-normal break-words leading-snug text-center">
                            {title.unlockCondition ? title.unlockCondition.labelFa : title.descriptionFa}
                          </div>
                        </div>
                        {title.equipped ? (
                          <GameButton variant="stone" size="xs" fullWidth disabled>
                            فعال
                          </GameButton>
                        ) : title.owned ? (
                          <GameButton
                            variant="emerald"
                            size="xs"
                            fullWidth
                            disabled={isBusy}
                            onClick={() => void equipCosmetic({ titleId: title.id }, 'لقب فعال شد.')}
                          >
                            تجهیز لقب
                          </GameButton>
                        ) : isAchievementOnly ? (
                          <GameButton variant="stone" size="xs" fullWidth disabled>
                            <span className="inline-flex items-center gap-1">
                              <GameIcon name="lock" className="h-3 w-3" /> شرط افتخار
                            </span>
                          </GameButton>
                        ) : (
                          <GameButton
                            variant={profile.crystals >= title.priceCrystals ? 'gold' : 'stone'}
                            size="xs"
                            fullWidth
                            disabled={isBusy || profile.crystals < title.priceCrystals}
                            onClick={() => void purchaseCosmetic(title.id)}
                          >
                            <span className="inline-flex items-center gap-1">
                              خرید <GameIcon name="crystal" className="h-3 w-3" /> {title.priceCrystals}
                            </span>
                          </GameButton>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'chat_style') && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/20 pb-1">
                  <span className="text-xs font-black text-amber-200">
                    هاله نام و استایل چت ({cosmetics.chatStyles.length})
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">
                    {COSMETIC_CATEGORY_DESC_FA.chat_style}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {cosmetics.chatStyles.map((cs) => (
                    <div
                      key={cs.id}
                      className={[
                        'p-2.5 rounded-lg border flex flex-col gap-2',
                        cs.equipped
                          ? 'bg-emerald-950/35 border-emerald-400/60'
                          : 'bg-[#161526]/90 border-white/10',
                      ].join(' ')}
                    >
                      <ChatStylePreview chatStyleId={cs.id} sampleName={profile.username} compact />
                      <div className="text-center text-[11px] font-black text-amber-50 whitespace-normal break-words leading-snug min-h-[30px] flex items-center justify-center">
                        {cs.nameFa}
                      </div>
                      {cs.equipped ? (
                        <GameButton variant="stone" size="xs" fullWidth disabled>
                          فعال
                        </GameButton>
                      ) : cs.owned ? (
                        <GameButton
                          variant="emerald"
                          size="xs"
                          fullWidth
                          disabled={isBusy}
                          onClick={() => void equipCosmetic({ chatStyleId: cs.id }, 'استایل چت فعال شد.')}
                        >
                          تجهیز استایل
                        </GameButton>
                      ) : (
                        <GameButton
                          variant={profile.crystals >= cs.priceCrystals ? 'gold' : 'stone'}
                          size="xs"
                          fullWidth
                          disabled={isBusy || profile.crystals < cs.priceCrystals}
                          onClick={() => void purchaseCosmetic(cs.id)}
                        >
                          <span className="inline-flex items-center gap-1">
                            خرید <GameIcon name="crystal" className="h-3 w-3" /> {cs.priceCrystals}
                          </span>
                        </GameButton>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'finisher_vfx') && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fuchsia-400/20 pb-1">
                  <span className="text-xs font-black text-fuchsia-300">
                    افکت آلتیمیت و فینیشر KO ({cosmetics.finisherVfxs.length})
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">
                    {COSMETIC_CATEGORY_DESC_FA.finisher_vfx}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {cosmetics.finisherVfxs.map((vfx) => (
                    <div
                      key={vfx.id}
                      className={[
                        'p-2.5 rounded-lg border flex flex-col gap-2',
                        vfx.equipped
                          ? 'bg-emerald-950/35 border-emerald-400/60'
                          : 'bg-[#161526]/90 border-white/10',
                      ].join(' ')}
                    >
                      <div className="relative h-14 w-full overflow-hidden rounded-md border border-white/15 bg-[#090a14]">
                        <FinisherVfxOverlay vfxId={vfx.id} staticPreview label="K.O" className="!z-10" />
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            setPreviewVfxIntensity('ko');
                            setPreviewVfxReplayKey((k) => k + 1);
                            setPreviewItem({ kind: 'vfx', id: vfx.id, nameFa: vfx.nameFa });
                          }}
                          className="absolute bottom-1 left-1 z-20 rounded bg-black/75 border border-white/20 px-1.5 py-0.5 text-[8.5px] font-bold text-amber-100 hover:bg-black/90 cursor-pointer"
                        >
                          پخش پیش‌نمایش
                        </button>
                      </div>
                      <div className="text-center min-h-[44px] flex flex-col items-center justify-center">
                        <div className="text-[11px] font-black text-amber-50 whitespace-normal break-words leading-snug text-center">
                          {vfx.nameFa}
                        </div>
                        <div className="text-[9.5px] text-neutral-400 mt-0.5 whitespace-normal break-words leading-snug text-center">
                          {vfx.descriptionFa}
                        </div>
                      </div>
                      {vfx.equipped ? (
                        <GameButton variant="stone" size="xs" fullWidth disabled>
                          فعال
                        </GameButton>
                      ) : vfx.owned ? (
                        <GameButton
                          variant="emerald"
                          size="xs"
                          fullWidth
                          disabled={isBusy}
                          onClick={() => void equipCosmetic({ finisherVfxId: vfx.id }, 'افکت فینیشر فعال شد.')}
                        >
                          تجهیز افکت
                        </GameButton>
                      ) : (
                        <GameButton
                          variant={profile.crystals >= vfx.priceCrystals ? 'gold' : 'stone'}
                          size="xs"
                          fullWidth
                          disabled={isBusy || profile.crystals < vfx.priceCrystals}
                          onClick={() => void purchaseCosmetic(vfx.id)}
                        >
                          <span className="inline-flex items-center gap-1">
                            خرید <GameIcon name="crystal" className="h-3 w-3" /> {vfx.priceCrystals}
                          </span>
                        </GameButton>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'arena_theme') && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-400/20 pb-1">
                  <span className="text-xs font-black text-emerald-300">
                    تم لابی و میدان نبرد ({cosmetics.arenaThemes.length})
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">
                    {COSMETIC_CATEGORY_DESC_FA.arena_theme}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {cosmetics.arenaThemes.map((theme) => (
                    <div
                      key={theme.id}
                      className={[
                        'p-2.5 rounded-lg border flex flex-col gap-2',
                        theme.equipped
                          ? 'bg-emerald-950/35 border-emerald-400/60'
                          : 'bg-[#161526]/90 border-white/10',
                      ].join(' ')}
                    >
                      <div className="relative h-14 w-full overflow-hidden rounded-md border border-white/15 bg-[#0b0d1b]">
                        {theme.backgroundImageUrl && (
                          <SmoothImage
                            src={theme.backgroundImageUrl}
                            alt={theme.nameFa}
                            className="h-full w-full object-cover object-bottom opacity-80"
                            wrapperClassName="!absolute inset-0"
                            fallback={<div className="absolute inset-0 bg-[#0b0d1b]" />}
                          />
                        )}
                        <ArenaThemeOverlay themeId={theme.id} className="!z-10" />
                        <span className="absolute top-1 right-1 z-20 rounded bg-black/70 border border-white/15 px-1 py-0.5 text-[8px] font-bold text-emerald-200">
                          {theme.tier === 'luxury' ? 'لوکس' : 'آب‌وهوا'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            setPreviewItem({
                              kind: 'theme',
                              id: theme.id,
                              nameFa: theme.nameFa,
                              backgroundImageUrl: theme.backgroundImageUrl,
                            });
                          }}
                          className="absolute bottom-1 left-1 z-20 rounded bg-black/75 border border-white/20 px-1.5 py-0.5 text-[8.5px] font-bold text-amber-100 hover:bg-black/90 cursor-pointer"
                        >
                          پخش پیش‌نمایش
                        </button>
                      </div>
                      <div className="text-center min-h-[44px] flex flex-col items-center justify-center">
                        <div className="text-[11px] font-black text-amber-50 whitespace-normal break-words leading-snug text-center">
                          {theme.nameFa}
                        </div>
                        <div className="text-[9.5px] text-neutral-400 mt-0.5 whitespace-normal break-words leading-snug text-center">
                          {theme.descriptionFa}
                        </div>
                      </div>
                      {theme.equipped ? (
                        <GameButton variant="stone" size="xs" fullWidth disabled>
                          فعال
                        </GameButton>
                      ) : theme.owned ? (
                        <GameButton
                          variant="emerald"
                          size="xs"
                          fullWidth
                          disabled={isBusy}
                          onClick={() => void equipCosmetic({ arenaThemeId: theme.id }, 'تم محیطی فعال شد.')}
                        >
                          تجهیز تم
                        </GameButton>
                      ) : (
                        <GameButton
                          variant={profile.crystals >= theme.priceCrystals ? 'gold' : 'stone'}
                          size="xs"
                          fullWidth
                          disabled={isBusy || profile.crystals < theme.priceCrystals}
                          onClick={() => void purchaseCosmetic(theme.id)}
                        >
                          <span className="inline-flex items-center gap-1">
                            خرید <GameIcon name="crystal" className="h-3 w-3" /> {theme.priceCrystals}
                          </span>
                        </GameButton>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'collector_avatar') && (
              <section className="space-y-2">
                <div className="flex items-center justify-between border-b border-sky-400/20 pb-1">
                  <span className="text-xs font-black text-sky-200 font-display tracking-wide">
                    آواتارهای کلکسیونی
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">{COSMETIC_CATEGORY_DESC_FA.collector_avatar}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(cosmetics?.collectorAvatars ?? []).map((av) => (
                    <div
                      key={av.id}
                      className={[
                        'rounded-xl border p-2 flex flex-col items-center gap-1.5 text-center transition-colors card-cv',
                        av.equipped
                          ? 'border-emerald-400/80 bg-emerald-950/35 shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                          : 'border-white/10 bg-slate-950/70',
                      ].join(' ')}
                    >
                      <AvatarFrame
                        frameId={profile.equippedFrameId}
                        collectorAvatarId={av.id}
                        sizeClass="h-14 w-14"
                      >
                        <img
                          src={av.imageUrl}
                          alt={av.nameFa}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-center"
                        />
                      </AvatarFrame>
                      <div className="text-[11px] font-black text-[#F1F5F9] whitespace-normal break-words leading-snug text-center min-h-[30px] flex items-center justify-center">
                        {av.nameFa}
                      </div>
                      <div className="text-[9.5px] text-[#94A3B8] whitespace-normal break-words leading-snug text-center min-h-[28px]">
                        {av.descriptionFa}
                      </div>
                      {av.equipped ? (
                        <GameButton variant="stone" size="xs" fullWidth disabled>
                          فعال
                        </GameButton>
                      ) : av.owned ? (
                        <GameButton
                          variant="emerald"
                          size="xs"
                          fullWidth
                          disabled={isBusy}
                          onClick={() =>
                            void equipCosmetic(
                              { collectorAvatarId: av.id },
                              'آواتار کلکسیونی فعال شد.',
                            )
                          }
                        >
                          تجهیز آواتار
                        </GameButton>
                      ) : (
                        <GameButton
                          variant={profile.crystals >= av.priceCrystals ? 'gold' : 'stone'}
                          size="xs"
                          fullWidth
                          disabled={isBusy || profile.crystals < av.priceCrystals}
                          onClick={() => void purchaseCosmetic(av.id)}
                        >
                          <span className="inline-flex items-center gap-1 num-live">
                            خرید <GameIcon name="crystal" className="h-3 w-3" /> {av.priceCrystals}
                          </span>
                        </GameButton>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'showcase_aura') && (
              <section className="space-y-2">
                <div className="flex items-center justify-between border-b border-indigo-400/20 pb-1">
                  <span className="text-xs font-black text-indigo-200 font-display tracking-wide">
                    هاله پس‌زمینه قهرمان امضا
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">{COSMETIC_CATEGORY_DESC_FA.showcase_aura}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(cosmetics?.showcaseAuras ?? []).map((aura) => (
                    <div
                      key={aura.id}
                      className={[
                        'rounded-xl border p-2 flex flex-col gap-1.5 transition-colors card-cv',
                        aura.equipped
                          ? 'border-emerald-400/80 bg-emerald-950/35'
                          : 'border-white/10 bg-slate-950/70',
                      ].join(' ')}
                    >
                      <div className="relative h-20 w-full rounded-lg overflow-hidden border border-white/10 flex items-start">
                        <ShowcaseAuraBackground auraId={aura.id} className="rounded-lg" />
                        <span className="relative z-10 inline-flex items-center rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-bold text-[#F1F5F9] whitespace-normal break-words leading-snug m-1.5">
                          {aura.nameFa}
                        </span>
                      </div>
                      <div className="text-[9.5px] text-[#94A3B8] whitespace-normal break-words leading-snug text-center min-h-[28px]">
                        {aura.descriptionFa}
                      </div>
                      {aura.equipped ? (
                        <GameButton variant="stone" size="xs" fullWidth disabled>
                          فعال
                        </GameButton>
                      ) : aura.owned ? (
                        <GameButton
                          variant="emerald"
                          size="xs"
                          fullWidth
                          disabled={isBusy}
                          onClick={() =>
                            void equipCosmetic({ showcaseAuraId: aura.id }, 'هاله قهرمان فعال شد.')
                          }
                        >
                          تجهیز هاله
                        </GameButton>
                      ) : (
                        <GameButton
                          variant={profile.crystals >= aura.priceCrystals ? 'gold' : 'stone'}
                          size="xs"
                          fullWidth
                          disabled={isBusy || profile.crystals < aura.priceCrystals}
                          onClick={() => void purchaseCosmetic(aura.id)}
                        >
                          <span className="inline-flex items-center gap-1 num-live">
                            خرید <GameIcon name="crystal" className="h-3 w-3" /> {aura.priceCrystals}
                          </span>
                        </GameButton>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'profile_badge') && (
              <section className="space-y-2">
                <div className="flex items-center justify-between border-b border-amber-400/20 pb-1">
                  <span className="text-xs font-black text-amber-200 font-display tracking-wide">
                    پین‌ها و مهرهای افتخار پروفایل
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">{COSMETIC_CATEGORY_DESC_FA.profile_badge}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(cosmetics?.profileBadges ?? []).map((badge) => {
                    const currentBadges = cosmetics?.equippedBadges ?? [];
                    const isEquipped = currentBadges.includes(badge.id);
                    const isAchievementOnly = Boolean(badge.unlockCondition && badge.priceCrystals <= 0);
                    return (
                      <div
                        key={badge.id}
                        className={[
                          'rounded-xl border p-2 flex flex-col items-center gap-1.5 text-center transition-colors card-cv',
                          isEquipped
                            ? 'border-emerald-400/80 bg-emerald-950/35'
                            : 'border-white/10 bg-slate-950/70',
                        ].join(' ')}
                      >
                        <div className="py-1">
                          <ProfileBadgeChip badgeId={badge.id} />
                        </div>
                        <div className="text-[9.5px] text-[#94A3B8] whitespace-normal break-words leading-snug text-center min-h-[28px]">
                          {badge.descriptionFa}
                        </div>
                        {badge.owned ? (
                          <GameButton
                            variant={isEquipped ? 'stone' : 'emerald'}
                            size="xs"
                            fullWidth
                            disabled={isBusy}
                            onClick={() => {
                              const next = isEquipped
                                ? currentBadges.filter((id) => id !== badge.id)
                                : [...currentBadges, badge.id].slice(-3);
                              void equipCosmetic(
                                { equippedBadges: next },
                                isEquipped ? 'پین برداشته شد.' : 'پین در پروفایل فعال شد.',
                              );
                            }}
                          >
                            {isEquipped ? 'برداشتن پین' : 'تجهیز پین'}
                          </GameButton>
                        ) : isAchievementOnly ? (
                          <GameButton variant="stone" size="xs" fullWidth disabled>
                            {badge.unlockCondition?.labelFa ?? 'افتخاری'}
                          </GameButton>
                        ) : (
                          <GameButton
                            variant={profile.crystals >= badge.priceCrystals ? 'gold' : 'stone'}
                            size="xs"
                            fullWidth
                            disabled={isBusy || profile.crystals < badge.priceCrystals}
                            onClick={() => void purchaseCosmetic(badge.id)}
                          >
                            <span className="inline-flex items-center gap-1 num-live">
                              خرید <GameIcon name="crystal" className="h-3 w-3" /> {badge.priceCrystals}
                            </span>
                          </GameButton>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'profile_skin') && (
              <section className="space-y-2">
                <div className="flex items-center justify-between border-b border-fuchsia-400/20 pb-1">
                  <span className="text-xs font-black text-fuchsia-200 font-display tracking-wide">
                    پوسته کارت پروفایل
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">{COSMETIC_CATEGORY_DESC_FA.profile_skin}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(cosmetics?.profileSkins ?? []).map((skin) => (
                    <div
                      key={skin.id}
                      className={[
                        'rounded-xl border p-2 flex flex-col gap-1.5 transition-colors card-cv',
                        skin.equipped
                          ? 'border-emerald-400/80 bg-emerald-950/35'
                          : 'border-white/10 bg-slate-950/70',
                      ].join(' ')}
                    >
                      <div
                        className="relative min-h-[56px] w-full rounded-lg border overflow-hidden flex items-center justify-between gap-2 px-2.5 py-2 profile-skin-metallic-sheen"
                        style={{
                          background: skin.previewGradient,
                          borderColor: skin.borderColor,
                          boxShadow: `inset 0 0 18px ${skin.glowColor}`,
                        }}
                      >
                        <span className="relative z-10 text-[11px] font-black text-[#F1F5F9] whitespace-normal break-words leading-snug text-center flex-1">
                          {skin.nameFa}
                        </span>
                        <span
                          className="relative z-10 h-3 w-3 shrink-0 rounded-full border border-white/40"
                          style={{ backgroundColor: skin.accentColor }}
                        />
                      </div>
                      <div className="text-[9.5px] text-[#94A3B8] whitespace-normal break-words leading-snug text-center min-h-[28px]">
                        {skin.descriptionFa}
                      </div>
                      {skin.equipped ? (
                        <GameButton variant="stone" size="xs" fullWidth disabled>
                          فعال
                        </GameButton>
                      ) : skin.owned ? (
                        <GameButton
                          variant="emerald"
                          size="xs"
                          fullWidth
                          disabled={isBusy}
                          onClick={() =>
                            void equipCosmetic({ profileSkinId: skin.id }, 'پوسته پروفایل فعال شد.')
                          }
                        >
                          تجهیز پوسته
                        </GameButton>
                      ) : (
                        <GameButton
                          variant={profile.crystals >= skin.priceCrystals ? 'gold' : 'stone'}
                          size="xs"
                          fullWidth
                          disabled={isBusy || profile.crystals < skin.priceCrystals}
                          onClick={() => void purchaseCosmetic(skin.id)}
                        >
                          <span className="inline-flex items-center gap-1 num-live">
                            خرید <GameIcon name="crystal" className="h-3 w-3" /> {skin.priceCrystals}
                          </span>
                        </GameButton>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(cosmeticFilter === 'all' || cosmeticFilter === 'sticker') && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-400/20 pb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-violet-200">
                      استیکرهای کمیک وسط بازی
                    </span>
                    <span className="text-[10px] text-[#94A3B8]">
                      {COSMETIC_CATEGORY_DESC_FA.sticker}
                    </span>
                  </div>
                  <span className="text-[10px] text-neutral-300">
                    فعال: {cosmetics.equippedStickerIds.length}/6
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {cosmetics.stickers.map((sticker) => (
                    <div
                      key={sticker.id}
                      onMouseEnter={() => replaySticker(sticker.id)}
                      onClick={() => replaySticker(sticker.id)}
                      className={[
                        'group min-w-0 overflow-hidden p-2 rounded-lg border flex flex-col items-center text-center gap-1.5 cursor-pointer transition-colors hover:border-amber-400/60 card-cv',
                        sticker.owned && sticker.equipped
                          ? 'bg-violet-950/45 border-violet-400/70'
                          : 'bg-[#151423]/90 border-white/10',
                      ].join(' ')}
                    >
                      <AnimatedSticker
                        stickerId={sticker.id}
                        sizeClass="h-16 w-16"
                        className="w-full max-w-full min-w-0"
                        showCallout
                        calloutVariant="compact"
                        calloutTone={sticker.owned && sticker.equipped ? 'amber' : 'neutral'}
                        replayKey={stickerReplayKeys[sticker.id] ?? 0}
                        hoverOnly
                      />
                      <div className="text-[11px] font-black text-amber-50 whitespace-normal break-words leading-snug text-center min-h-[24px] flex items-center justify-center w-full">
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
            )}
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

      {/* مودال پیش‌نمایش زنده افکت نبرد و تم آب‌وهوای آرنا */}
      {previewItem && (
        <div
          className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="relative w-full max-w-[560px] h-[300px] overflow-hidden rounded-xl border-2 border-amber-400/70 bg-[#0b0d1b] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {previewItem.kind === 'theme' && previewItem.backgroundImageUrl && (
              <SmoothImage
                src={previewItem.backgroundImageUrl}
                alt={previewItem.nameFa}
                className="h-full w-full object-cover object-bottom"
                wrapperClassName="!absolute inset-0"
                fallback={
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#1e1b4b,_#090a14)]" />
                }
              />
            )}
            {previewItem.kind === 'theme' ? (
              <ArenaThemeOverlay themeId={previewItem.id} />
            ) : (
              <FinisherVfxOverlay
                key={`${previewItem.id}_${previewVfxIntensity}_${previewVfxReplayKey}`}
                vfxId={previewItem.id}
                intensity={previewVfxIntensity}
                label={previewVfxIntensity === 'ko' ? 'K.O!' : 'ULT!'}
              />
            )}
            <div className="absolute top-3 inset-x-3 z-50 flex items-center justify-between gap-2">
              <span className="rounded bg-black/75 border border-amber-400/40 px-2.5 py-1 text-xs font-black text-amber-100">
                پیش‌نمایش: {previewItem.nameFa}
              </span>
              <div className="flex items-center gap-1.5">
                {previewItem.kind === 'vfx' && (
                  <>
                    <GameButton
                      variant={previewVfxIntensity === 'ult' ? 'arcane' : 'stone'}
                      size="xs"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        setPreviewVfxIntensity('ult');
                        setPreviewVfxReplayKey((k) => k + 1);
                      }}
                    >
                      آلتیمیت
                    </GameButton>
                    <GameButton
                      variant={previewVfxIntensity === 'ko' ? 'gold' : 'stone'}
                      size="xs"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        setPreviewVfxIntensity('ko');
                        setPreviewVfxReplayKey((k) => k + 1);
                      }}
                    >
                      K.O!
                    </GameButton>
                    <GameButton
                      variant="emerald"
                      size="xs"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        setPreviewVfxReplayKey((k) => k + 1);
                      }}
                    >
                      پخش مجدد
                    </GameButton>
                  </>
                )}
                <GameButton
                  variant="stone"
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setPreviewItem(null);
                  }}
                >
                  <GameIcon name="close" className="h-3.5 w-3.5" />
                  بستن
                </GameButton>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
