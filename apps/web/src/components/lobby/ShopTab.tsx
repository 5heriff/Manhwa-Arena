import { useEffect } from 'react';
import type { ShopItemDTO, UserProfileDTO } from '@manhwa-arena/shared';
import { useGameStore } from '../../store/gameStore';

interface ShopTabProps {
  profile: UserProfileDTO;
}

const SECTION_META: Array<{ key: ShopItemDTO['category']; titleFa: string; subtitleFa: string }> = [
  {
    key: 'crystals',
    titleFa: 'بسته‌های تستی کریستال (MockWallet)',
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
  const shopItems = useGameStore((s) => s.shopItems);
  const loadShop = useGameStore((s) => s.loadShop);
  const purchaseShopItem = useGameStore((s) => s.purchaseShopItem);
  const isBusy = useGameStore((s) => s.isBusy);

  useEffect(() => {
    if (shopItems.length === 0) {
      void loadShop();
    }
  }, [shopItems.length, loadShop]);

  return (
    <div className="h-full w-full overflow-y-auto px-5 py-3 space-y-4">
      {SECTION_META.map((sec) => {
        const items = shopItems.filter((item) => item.category === sec.key);
        if (items.length === 0) return null;

        return (
          <section key={sec.key} className="space-y-2">
            <div className="flex items-baseline justify-between border-b border-white/10 pb-1">
              <h3 className="text-xs font-black text-amber-300">{sec.titleFa}</h3>
              <span className="text-[10px] text-neutral-400">{sec.subtitleFa}</span>
            </div>

            <div className={sec.key === 'chest' ? 'grid grid-cols-4 gap-2.5' : 'grid grid-cols-2 gap-2.5'}>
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
                    : item.costCurrency === 'crystals'
                      ? `💎 ${item.costAmount}`
                      : `🪙 ${item.costAmount}`;

                return (
                  <div
                    key={item.id}
                    className="relative rounded-2xl bg-gradient-to-b from-[#17192d]/95 to-[#0c0d18]/95 border border-white/12 p-3 flex flex-col justify-between gap-2.5 hover:border-amber-400/45 transition"
                  >
                    {item.badgeFa && (
                      <span className="absolute -top-2 left-2.5 px-2 py-0.5 rounded-full bg-amber-400 text-neutral-950 text-[9px] font-black shadow">
                        {item.badgeFa}
                      </span>
                    )}

                    <div className="flex items-start gap-2.5">
                      <div className="h-10 w-10 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center text-2xl shrink-0">
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          {item.titleFa}
                        </div>
                        <div className="text-[10px] text-neutral-400 leading-snug mt-0.5">
                          {item.descriptionFa}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy || !canAfford}
                      onClick={() => void purchaseShopItem(item.id)}
                      className={[
                        'w-full py-2 rounded-xl text-[11px] font-black transition tabular-nums',
                        canAfford && !isBusy
                          ? item.costCurrency === 'toman_mock'
                            ? 'bg-gradient-to-l from-sky-500 to-violet-500 text-white hover:brightness-110 cursor-pointer'
                            : 'bg-gradient-to-l from-amber-400 to-orange-500 text-neutral-950 hover:brightness-110 cursor-pointer'
                          : 'bg-neutral-800 text-neutral-500 cursor-not-allowed',
                      ].join(' ')}
                    >
                      خرید ({costLabel})
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
