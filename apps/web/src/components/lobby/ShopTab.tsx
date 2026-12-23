import { useEffect, useState } from 'react';
import {
  CHARACTER_BY_ID,
  type ShopItemDTO,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { useGameStore } from '../../store/gameStore';
import { useShopStore } from '../../store/shopStore';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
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
  { key: 'banner', labelFa: 'بنر نبرد' },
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
    subtitleFa: 'پرداخت آزمایشی کرونکو با کلید ضدتکرار',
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
      {/* تب‌های ۳ بخش فروشگاه با طراحی مدرن */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[#262F42] bg-[#0D111A] px-2 h-[40px]">
        <div className="flex items-stretch h-full gap-1">
          {(
            [
              { key: 'daily' as const, icon: 'gift' as const, label: 'پیشنهادهای روزانه' },
              { key: 'cosmetics' as const, icon: 'frame' as const, label: 'ویترین کازمتیک‌ها' },
              { key: 'currency' as const, icon: 'crystal' as const, label: 'کریستال و سکه' },
            ]
          ).map((t) => {
            const active = section === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setSection(t.key);
                }}
                className={[
                  'inline-flex items-center gap-1.5 px-3 text-[11px] font-bold border-b-2 transition-colors cursor-pointer',
                  active
                    ? 'border-[#E6A83A] text-[#F1EFEA]'
                    : 'border-transparent text-[#96A0B5] hover:text-[#F1EFEA]',
                ].join(' ')}
              >
                <GameIcon
                  name={t.icon}
                  className={`h-3.5 w-3.5 ${active ? 'text-[#E6A83A]' : 'text-[#96A0B5]'}`}
                />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {section === 'daily' && dailyOffers?.resetsAt && (
          <span className="text-[10px] font-bold text-[#96A0B5] flex items-center gap-1.5 px-2 py-1 bg-[#11151E] border border-[#262F42]">
            <GameIcon name="clock" className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>ریست روزانه:</span>
            <CountdownText targetIso={dailyOffers.resetsAt} className="game-num text-[#F1EFEA]" />
          </span>
        )}
      </div>

      {/* محتوای اسکرول‌شونده بخش فعال */}
      <div
        key={section}
        className="ui-tab-fade flex-1 min-h-0 overflow-y-auto game-scroll scroll-contain pl-1 space-y-3"
      >
        {section === 'daily' && (
          <div className="space-y-3.5 pb-2">
            <div className="grid grid-cols-4 gap-3">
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

                const isFreeGift = offer.kind === 'free_gift';
                const rarity = isFreeGift ? 'free' : (charDef?.rarity ?? 'common');

                const visual =
                  rarity === 'free'
                    ? {
                        label: 'هدیه روزانه',
                        tagClass: 'bg-[#065F46] border-[#10B981]/80 text-[#D1FAE5]',
                        topBar: 'linear-gradient(90deg, transparent, #10B981, transparent)',
                        stageBg:
                          'radial-gradient(circle at 50% 38%, rgba(16, 185, 129, 0.34) 0%, rgba(6, 48, 38, 0.80) 56%, rgba(11, 16, 24, 0.96) 100%)',
                        borderClass: offer.claimed ? 'border-[#1E2534]' : 'border-[#10B981]/55 hover:border-[#34D399]',
                      }
                    : rarity === 'legendary'
                      ? {
                          label: 'افسانه‌ای',
                          tagClass: 'bg-[#78350F] border-[#E6A83A] text-[#FEF3C7]',
                          topBar: 'linear-gradient(90deg, transparent, #E6A83A, #FDE68A, #E6A83A, transparent)',
                          stageBg:
                            'radial-gradient(circle at 50% 34%, rgba(230, 168, 58, 0.42) 0%, rgba(92, 54, 12, 0.78) 54%, rgba(15, 14, 18, 0.96) 100%)',
                          borderClass: offer.claimed ? 'border-[#1E2534]' : 'border-[#E6A83A]/70 hover:border-[#FDE68A]',
                        }
                      : rarity === 'epic'
                        ? {
                            label: 'حماسی',
                            tagClass: 'bg-[#4C1D95] border-[#C084FC]/75 text-[#F5D0FE]',
                            topBar: 'linear-gradient(90deg, transparent, #A855F7, #E11D48, transparent)',
                            stageBg:
                              'radial-gradient(circle at 50% 34%, rgba(168, 85, 247, 0.30) 0%, rgba(136, 19, 55, 0.36) 48%, rgba(15, 16, 28, 0.96) 100%)',
                            borderClass: offer.claimed ? 'border-[#1E2534]' : 'border-[#A855F7]/50 hover:border-[#C084FC]/75',
                          }
                        : rarity === 'rare'
                          ? {
                              label: 'نادر',
                              tagClass: 'bg-[#1E3A8A] border-[#38BDF8]/75 text-[#E0F2FE]',
                              topBar: 'linear-gradient(90deg, transparent, #38BDF8, transparent)',
                              stageBg:
                                'radial-gradient(circle at 50% 36%, rgba(56, 189, 248, 0.32) 0%, rgba(20, 44, 92, 0.78) 56%, rgba(12, 16, 26, 0.96) 100%)',
                              borderClass: offer.claimed ? 'border-[#1E2534]' : 'border-[#38BDF8]/50 hover:border-[#7DD3FC]/75',
                            }
                          : {
                              label: 'معمولی',
                              tagClass: 'bg-[#1E293B] border-[#64748B]/70 text-[#E2E8F0]',
                              topBar: 'linear-gradient(90deg, transparent, #64748B, transparent)',
                              stageBg:
                                'radial-gradient(circle at 50% 36%, rgba(148, 163, 184, 0.22) 0%, rgba(26, 35, 52, 0.85) 60%, rgba(12, 16, 25, 0.96) 100%)',
                              borderClass: offer.claimed ? 'border-[#1E2534]' : 'border-[#38445C] hover:border-[#64748B]',
                            };

                return (
                  <article
                    key={offer.slotIndex}
                    className={[
                      'group relative min-h-[318px] border flex flex-col justify-between overflow-hidden game-card-surface transition-colors',
                      visual.borderClass,
                      offer.claimed ? 'opacity-70' : '',
                    ].join(' ')}
                  >
                    {/* خط نورانی کمیابی بالا */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px]"
                      style={{ background: offer.claimed ? '#262F42' : visual.topBar }}
                    />

                    {/* صحنه نمایش بزرگ تمام‌عرض در نیمه بالایی کارت */}
                    <div
                      className="relative h-[206px] w-full overflow-hidden border-b border-white/10 shrink-0 flex items-center justify-center"
                      style={{ background: visual.stageBg }}
                    >
                      {/* برچسب کمیابی */}
                      <span
                        className={[
                          'absolute top-2 right-2 z-20 px-2 py-0.5 border text-[9.5px] font-bold leading-tight',
                          visual.tagClass,
                        ].join(' ')}
                      >
                        {visual.label}
                      </span>

                      {/* روبان تخفیف زاویه‌دار */}
                      {offer.discountPercent && !offer.claimed && (
                        <span className="absolute top-2 left-2 z-20 -rotate-3 px-2 py-0.5 bg-[#E11D48] border border-[#FDA4AF]/75 text-[#FFF1F2] text-[10px] font-extrabold game-num leading-tight shadow-[0_3px_10px_rgba(0,0,0,0.45)]">
                          {formatFaNumber(offer.discountPercent)}٪-
                        </span>
                      )}

                      {offer.rewardCharacterId ? (
                        <SmoothImage
                          src={getCharacterPortraitUrl(offer.rewardCharacterId)}
                          alt={charDef?.nameFa ?? ''}
                          className="w-full h-full object-cover object-[50%_18%] transition-transform duration-300 group-hover:scale-105"
                          wrapperClassName="!h-full !w-full"
                          fallback={
                            <div className="h-16 w-16 bg-[#0D111A]/80 border border-white/15 flex items-center justify-center">
                              <GameIcon name="card" className="h-8 w-8 text-[#96A0B5]" />
                            </div>
                          }
                        />
                      ) : (
                        <div className="relative flex items-center justify-center">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none h-24 w-24 rounded-full"
                            style={{
                              background:
                                isFreeGift
                                  ? 'radial-gradient(circle, rgba(16, 185, 129, 0.34) 0%, transparent 70%)'
                                  : 'radial-gradient(circle, rgba(230, 168, 58, 0.34) 0%, transparent 70%)',
                            }}
                          />
                          <div className="absolute h-16 w-16 flex items-center justify-center border border-[#E6A83A]/55 bg-[#0D111A]/85 shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
                            <GameIcon name={isFreeGift ? 'gift' : 'gold_vault'} className="h-9 w-9 text-[#FDE68A]" />
                          </div>
                        </div>
                      )}

                      {/* محو ملایم پایین تصویر به بدنه کارت */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-7 z-10"
                        style={{
                          background: 'linear-gradient(180deg, transparent 0%, rgba(12, 16, 25, 0.85) 100%)',
                        }}
                      />

                      {offer.claimed && (
                        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#090B10]/45">
                          <span className="quest-completed-stamp">دریافت شد</span>
                        </div>
                      )}
                    </div>

                    {/* بدنه پایین کارت */}
                    <div
                      className="flex-1 p-2.5 flex flex-col justify-between gap-2.5"
                      style={{
                        background: 'linear-gradient(180deg, rgba(16, 22, 34, 0.94) 0%, rgba(10, 13, 21, 0.98) 100%)',
                      }}
                    >
                      <div className="space-y-1 text-center min-w-0">
                        <div className="text-[12.5px] font-bold text-[#F1EFEA] leading-snug">
                          {offer.titleFa}
                        </div>
                        <div className="text-[10.5px] text-[#96A0B5] leading-relaxed min-h-[32px]">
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
                        size="sm"
                        fullWidth
                        disabled={offer.claimed || isBusy || !canAfford}
                        onClick={() => void claimDailyOffer(offer.slotIndex)}
                        className="h-[34px] shrink-0"
                      >
                        {offer.claimed ? (
                          <span className="inline-flex items-center gap-1">
                            <GameIcon name="check" className="h-3.5 w-3.5 text-[#10B981]" />
                            <span>دریافت شد</span>
                          </span>
                        ) : offer.costCurrency === 'free' ? (
                          <span className="inline-flex items-center gap-1.5">
                            <GameIcon name="gift" className="h-3.5 w-3.5" />
                            <span>دریافت رایگان</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 game-num">
                            <GameIcon
                              name={offer.costCurrency === 'crystals' ? 'crystal' : 'gold'}
                              className={`h-3.5 w-3.5 ${
                                offer.costCurrency === 'crystals' ? 'text-[#38BDF8]' : 'text-[#FDE68A]'
                              }`}
                            />
                            <span>{formatFaNumber(offer.costAmount)}</span>
                          </span>
                        )}
                      </GameButton>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* بنر ویژه خزانه: تبلیغ جایزه‌دار */}
            {adStatus?.enabled && (
              <div
                className="relative p-4 border border-[#10B981]/50 border-r-[3px] border-r-[#10B981] game-card-surface system-corners overflow-hidden flex flex-wrap items-center justify-between gap-4"
                style={{
                  ['--corner-color' as string]: 'rgba(16, 185, 129, 0.55)',
                  background:
                    'radial-gradient(ellipse 42% 140% at 92% 50%, rgba(16, 185, 129, 0.22) 0%, transparent 65%), radial-gradient(ellipse 36% 120% at 18% 50%, rgba(230, 168, 58, 0.16) 0%, transparent 68%), linear-gradient(180deg, rgba(20, 29, 34, 0.94) 0%, rgba(11, 16, 22, 0.97) 100%)',
                }}
              >
                <div className="relative z-10 flex items-center gap-4 min-w-0">
                  <div
                    className="h-14 w-14 border border-[#E6A83A]/60 flex items-center justify-center shrink-0"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(230, 168, 58, 0.26) 0%, rgba(12, 18, 22, 0.95) 75%)',
                    }}
                  >
                    <GameIcon name="gold_vault" className="h-8 w-8 text-[#FDE68A]" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-bold text-[#F1EFEA]">
                        بسته سکه رایگان با تبلیغ جایزه‌دار
                      </span>
                      <span className="px-2 py-0.5 bg-[#064E3B]/80 border border-[#10B981]/60 text-[9.5px] font-bold text-[#6EE7B7]">
                        پاداش فوری
                      </span>
                    </div>
                    <div className="text-[11px] text-[#96A0B5] flex flex-wrap items-center gap-2.5 game-num">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0B1117]/85 border border-[#E6A83A]/45 text-[#FDE68A] font-bold">
                        <GameIcon name="gold" className="h-3.5 w-3.5 text-[#E6A83A]" />
                        <span>+{formatFaNumber(adStatus.freeGoldReward)} سکه</span>
                      </span>
                      <span>
                        سهمیه امروز:{' '}
                        <strong className="text-[#F1EFEA]">
                          {formatFaNumber(adStatus.remainingToday)}/{formatFaNumber(adStatus.dailyLimit)}
                        </strong>
                      </span>
                      {adStatus.cooldownRemainingSec > 0 && (
                        <span className="text-[#E6A83A]">
                          • انتظار: {formatFaNumber(adStatus.cooldownRemainingSec)} ثانیه
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <GameButton
                  variant={adStatus.canWatch ? 'emerald' : 'stone'}
                  size="md"
                  disabled={!adStatus.canWatch || isBusy}
                  onClick={() => void startAd('free_gold')}
                  className="relative z-10 shrink-0 min-w-[148px]"
                >
                  <GameIcon name={adStatus.canWatch ? 'play' : 'clock'} className="h-4 w-4" />
                  <span>
                    {adStatus.remainingToday <= 0
                      ? 'سهمیه تمام شد'
                      : adStatus.cooldownRemainingSec > 0
                        ? `صبر (${formatFaNumber(adStatus.cooldownRemainingSec)}ث)`
                        : 'تماشای تبلیغ'}
                  </span>
                </GameButton>
              </div>
            )}
          </div>
        )}

        {section === 'cosmetics' && cosmetics && (
          <div className="space-y-4 cosmetics-static-grid">
            {/* نوار فیلتر یکپارچه و سبک دسته‌بندی کازمتیک‌ها */}
            <div className="bg-[#0B0F18]/90 border border-[#262F42] p-1 flex items-center gap-1 overflow-x-auto game-scroll">
              {COSMETIC_FILTERS.map((f) => {
                const active = cosmeticFilter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => {
                      soundManager.playSfx('ui_click');
                      setCosmeticFilter(f.key);
                    }}
                    className={[
                      'h-[28px] px-2.5 inline-flex items-center justify-center whitespace-nowrap shrink-0 text-[10.5px] font-bold leading-none transition-colors cursor-pointer',
                      active
                        ? 'bg-[#2A1D0B] text-[#FDE68A] border border-[#E6A83A]/70 border-b-2 border-b-[#E6A83A]'
                        : 'border border-transparent text-[#96A0B5] hover:text-[#F1EFEA] hover:bg-[#161D2B]',
                    ].join(' ')}
                  >
                    <span className="pt-[1px]">{f.labelFa}</span>
                  </button>
                );
              })}
            </div>

            <div key={cosmeticFilter} className="ui-tab-fade space-y-4">
              {(cosmeticFilter === 'all' || cosmeticFilter === 'frame') && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/20 pb-1">
                  <span className="text-xs font-black text-amber-300">
                    قاب‌های پروفایل ({formatFaNumber(cosmetics.frames.length)})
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
                          : 'bg-[#11151E] border-[#262F42]',
                      ].join(' ')}
                    >
                      <AvatarFrame frameId={frame.id} sizeClass="h-12 w-12">
                        <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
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
                            خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(frame.priceCrystals)}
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
                    بنرهای پروفایل و کارت رویارویی ({formatFaNumber(cosmetics.banners.length)})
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
                          : 'bg-[#11151E] border-[#262F42]',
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
                            خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(banner.priceCrystals)}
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
                            : 'bg-[#11151E] border-[#262F42]',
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
                              خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(title.priceCrystals)}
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
                          : 'bg-[#11151E] border-[#262F42]',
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
                            خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(cs.priceCrystals)}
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262F42] pb-1">
                  <span className="text-xs font-bold text-[#38BDF8]">
                    افکت اولتیمیت و ضربه نهایی ({formatFaNumber(cosmetics.finisherVfxs.length)})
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
                          : 'bg-[#11151E] border-[#262F42]',
                      ].join(' ')}
                    >
                      <div className="relative h-14 w-full overflow-hidden border border-[#262F42] bg-[#090B10]">
                        <FinisherVfxOverlay vfxId={vfx.id} staticPreview label="ضربه نهایی" className="!z-10" />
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
                            خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(vfx.priceCrystals)}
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
                          : 'bg-[#11151E] border-[#262F42]',
                      ].join(' ')}
                    >
                      <div className="relative h-14 w-full overflow-hidden border border-[#262F42] bg-[#090B10]">
                        {theme.backgroundImageUrl && (
                          <SmoothImage
                            src={theme.backgroundImageUrl}
                            alt={theme.nameFa}
                            className="h-full w-full object-cover object-bottom opacity-80"
                            wrapperClassName="!absolute inset-0"
                            fallback={<div className="absolute inset-0 bg-[#090B10]" />}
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
                            خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(theme.priceCrystals)}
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
                          : 'border-[#262F42] bg-[#11151E]',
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
                            خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(av.priceCrystals)}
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
                <div className="flex items-center justify-between border-b border-[#262F42] pb-1">
                  <span className="text-xs font-bold text-[#38BDF8]">
                    هاله پس‌زمینه قهرمان محبوب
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
                          : 'border-[#262F42] bg-[#11151E]',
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
                            خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(aura.priceCrystals)}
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
                            : 'border-[#262F42] bg-[#11151E]',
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
                              خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(badge.priceCrystals)}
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
                <div className="flex items-center justify-between border-b border-[#262F42] pb-1">
                  <span className="text-xs font-bold text-[#E6A83A]">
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
                          : 'border-[#262F42] bg-[#11151E]',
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
                            خرید <GameIcon name="crystal" className="h-3 w-3 text-[#38BDF8]" /> {formatFaNumber(skin.priceCrystals)}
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262F42] pb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#F1EFEA]">
                      استیکرهای کمیک وسط بازی
                    </span>
                    <span className="text-[10px] text-[#96A0B5]">
                      {COSMETIC_CATEGORY_DESC_FA.sticker}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#96A0B5] game-num">
                    فعال: {formatFaNumber(cosmetics.equippedStickerIds.length)}/{formatFaNumber(6)}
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
                          ? 'bg-[#0F1D2E] border-[#38BDF8]/70'
                          : 'bg-[#11151E] border-[#262F42]',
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
                            <GameIcon name="crystal" className="h-2.5 w-2.5 text-[#38BDF8]" /> {formatFaNumber(sticker.priceCrystals)}
                          </span>
                        </GameButton>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
            </div>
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
                        className="relative p-3 border border-[#262F42] bg-[#11151E] hover:border-[#38445C] transition-colors flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="h-10 w-10 bg-[#090B10] border border-[#38445C] flex items-center justify-center shrink-0">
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
          className="ui-backdrop-in absolute inset-0 z-50 bg-[#090B10]/90 flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="ui-modal-pop relative w-full max-w-[560px] h-[300px] overflow-hidden border border-[#E6A83A]/65 bg-[#090B10]"
            onClick={(e) => e.stopPropagation()}
          >
            {previewItem.kind === 'theme' && previewItem.backgroundImageUrl && (
              <SmoothImage
                src={previewItem.backgroundImageUrl}
                alt={previewItem.nameFa}
                className="h-full w-full object-cover object-bottom"
                wrapperClassName="!absolute inset-0"
                fallback={
                  <div className="absolute inset-0 bg-[#090B10]" />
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
                label={previewVfxIntensity === 'ko' ? 'ضربه نهایی!' : 'اولتیمیت!'}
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
                      ضربه نهایی!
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
