import type { UserProfileDTO } from '@manhwa-arena/shared';
import { useGameStore, type LobbyTab } from '../../store/gameStore';
import { BattleTab } from './BattleTab';
import { ChestRewardModal } from './ChestRewardModal';
import { HeroesTab } from './HeroesTab';
import { ShopTab } from './ShopTab';

interface LobbyShellProps {
  profile: UserProfileDTO;
  connected: boolean;
  onFindMatch: () => void;
  onCancelFind: () => void;
  onStartPractice: () => void;
}

const NAV_TABS: Array<{ id: LobbyTab; labelFa: string; icon: string }> = [
  { id: 'battle', labelFa: 'نبرد', icon: '⚔️' },
  { id: 'heroes', labelFa: 'قهرمانان', icon: '🛡️' },
  { id: 'shop', labelFa: 'فروشگاه', icon: '🛒' },
];

export function LobbyShell({
  profile,
  connected,
  onFindMatch,
  onCancelFind,
  onStartPractice,
}: LobbyShellProps) {
  const activeTab = useGameStore((s) => s.activeTab);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const logout = useGameStore((s) => s.logout);
  const chestRewardModal = useGameStore((s) => s.chestRewardModal);
  const closeChestRewardModal = useGameStore((s) => s.closeChestRewardModal);
  const toast = useGameStore((s) => s.toast);

  const upgradableCount = profile.characters.filter((c) => c.canUpgrade).length;

  return (
    <div className="relative flex flex-col h-full w-full bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.24),_rgba(15,23,42,0.55)_52%,_rgba(5,5,10,1)_100%)] overflow-hidden">
      {/* نوار بالا: نام کاربری، کاپ، سکه، کریستال + ناوبری فشرده ۳ تب */}
      <header className="shrink-0 h-[56px] px-5 bg-black/55 border-b border-white/10 flex items-center justify-between gap-4 z-20">
        {/* اطلاعات کاربر */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-violet-600/50 to-amber-500/40 border border-amber-400/40 flex items-center justify-center text-base font-black shrink-0">
            👑
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white truncate max-w-[140px]">
                {profile.username}
              </span>
              <span
                className={[
                  'h-2 w-2 rounded-full shrink-0',
                  connected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse',
                ].join(' ')}
                title={connected ? 'متصل به سرور' : 'در حال اتصال...'}
              />
            </div>
            <div className="text-[10px] text-neutral-400 tabular-nums">
              🏆 {profile.trophies.toLocaleString('fa-IR')} کاپ
            </div>
          </div>
        </div>

        {/* منوی ناوبری فشرده وسط: نبرد / قهرمانان / فروشگاه */}
        <nav className="flex items-center gap-1.5 rounded-2xl bg-[#111324] border border-white/10 p-1 shadow-inner">
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'relative px-4 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer',
                  isActive
                    ? 'bg-gradient-to-l from-violet-600 to-fuchsia-600 text-white shadow'
                    : 'text-neutral-400 hover:text-white hover:bg-white/5',
                ].join(' ')}
              >
                <span>{tab.icon}</span>
                <span>{tab.labelFa}</span>
                {tab.id === 'heroes' && upgradableCount > 0 && (
                  <span className="h-4 min-w-[16px] px-1 rounded-full bg-emerald-400 text-neutral-950 text-[9px] font-black flex items-center justify-center">
                    {upgradableCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* منابع: سکه، کریستال و خروج */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-black tabular-nums hover:bg-amber-500/25 cursor-pointer"
          >
            🪙 {profile.gold.toLocaleString('fa-IR')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="px-2.5 py-1 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-200 text-[11px] font-black tabular-nums hover:bg-sky-500/25 cursor-pointer"
          >
            💎 {profile.crystals.toLocaleString('fa-IR')}
          </button>
          <button
            type="button"
            onClick={logout}
            title="خروج از حساب"
            className="px-2.5 py-1 rounded-xl bg-white/5 border border-white/10 text-[10px] font-bold text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            خروج
          </button>
        </div>
      </header>

      {/* محتوای تب فعال */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'battle' && (
          <BattleTab
            profile={profile}
            connected={connected}
            onFindMatch={onFindMatch}
            onCancelFind={onCancelFind}
            onStartPractice={onStartPractice}
          />
        )}
        {activeTab === 'heroes' && <HeroesTab profile={profile} />}
        {activeTab === 'shop' && <ShopTab profile={profile} />}
      </div>

      {/* اعلان Toast */}
      {toast && (
        <div
          className={[
            'absolute top-[64px] left-1/2 -translate-x-1/2 z-[60] rounded-xl px-4 py-1.5 text-xs font-bold border shadow-xl pointer-events-none',
            toast.kind === 'error'
              ? 'bg-rose-950/95 border-rose-400/60 text-rose-100'
              : toast.kind === 'success'
                ? 'bg-emerald-950/95 border-emerald-400/60 text-emerald-100'
                : 'bg-[#17192e]/95 border-violet-400/50 text-violet-100',
          ].join(' ')}
        >
          {toast.text}
        </div>
      )}

      {/* مودال دریافت صندوقچه */}
      {chestRewardModal && (
        <ChestRewardModal
          reward={chestRewardModal}
          onClose={closeChestRewardModal}
        />
      )}
    </div>
  );
}
