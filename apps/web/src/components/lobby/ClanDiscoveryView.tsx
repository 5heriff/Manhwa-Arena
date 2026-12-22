import { useEffect, useState } from 'react';
import {
  CLAN_BADGES,
  CLAN_CREATION_COST_GOLD,
  CLAN_NAME_MAX_LEN,
  CLAN_NAME_MIN_LEN,
  CLAN_TAG_MAX_LEN,
  CLAN_TAG_MIN_LEN,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { openClanProfile } from '../../store/clanInspectStore';
import { useClanStore } from '../../store/clanStore';
import { soundManager } from '../../utils/soundManager';
import { ClanBadge, GameButton, GameIcon } from '../game-ui';

interface ClanDiscoveryViewProps {
  profile: UserProfileDTO;
}

type DiscoveryTab = 'search' | 'create';

export function ClanDiscoveryView({ profile }: ClanDiscoveryViewProps) {
  const searchResults = useClanStore((s) => s.searchResults);
  const invites = useClanStore((s) => s.invites);
  const isLoading = useClanStore((s) => s.isLoading);
  const isBusy = useClanStore((s) => s.isBusy);
  const searchClans = useClanStore((s) => s.searchClans);
  const fetchInvites = useClanStore((s) => s.fetchInvites);
  const respondInvite = useClanStore((s) => s.respondInvite);
  const createClan = useClanStore((s) => s.createClan);
  const joinClan = useClanStore((s) => s.joinClan);

  const [tab, setTab] = useState<DiscoveryTab>('search');
  const [query, setQuery] = useState('');

  // فرم ساخت کلن جدید
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [description, setDescription] = useState('');
  const [badgeId, setBadgeId] = useState<string>(CLAN_BADGES[0]!.id);
  const [minTrophies, setMinTrophies] = useState(0);
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    void searchClans('');
    void fetchInvites();
  }, [searchClans, fetchInvites]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    soundManager.playSfx('ui_click');
    void searchClans(query);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    soundManager.playSfx('ui_click');
    await createClan({
      name: name.trim(),
      tag: tag.trim().toUpperCase(),
      description: description.trim(),
      badgeId,
      minTrophies: Math.max(0, Number(minTrophies) || 0),
      isOpen,
    });
  };

  const canAfford = profile.gold >= CLAN_CREATION_COST_GOLD;

  return (
    <div className="flex flex-col h-full min-h-0 gap-2.5">
      {/* تب‌های جستجوی کلن / ساخت کلن جدید */}
      <div className="shrink-0 flex items-center gap-2">
        <GameButton
          variant={tab === 'search' ? 'gold' : 'stone'}
          size="sm"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setTab('search');
          }}
        >
          <GameIcon name="search" className="h-4 w-4" />
          <span>جستجوی کلن</span>
        </GameButton>

        <GameButton
          variant={tab === 'create' ? 'emerald' : 'stone'}
          size="sm"
          onClick={() => {
            soundManager.playSfx('ui_click');
            setTab('create');
          }}
        >
          <GameIcon name="plus" className="h-4 w-4" />
          <span>ساخت کلن جدید</span>
        </GameButton>

        <div className="mr-auto text-[10px] font-bold text-amber-100/75 flex items-center gap-1.5">
          <GameIcon name="users" className="h-3.5 w-3.5" />
          <span>شما هنوز عضو کلنی نیستید</span>
        </div>
      </div>

      {tab === 'search' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-2">
          {/* بخش دعوت‌نامه‌های کلن دریافتی */}
          {invites.length > 0 && (
            <div className="shrink-0 rounded-xl border border-violet-400/40 bg-violet-950/35 p-2 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-black text-violet-200">
                <GameIcon name="scroll" className="h-3.5 w-3.5" />
                <span>دعوت‌نامه‌های کلن ({invites.length.toLocaleString('fa-IR')})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-[116px] overflow-y-auto scroll-contain">
                {invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#0d0c16]/90 border border-violet-400/30 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ClanBadge badgeId={inv.clanBadgeId} sizeClass="h-9 w-9" iconClass="h-4 w-4" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] font-black text-amber-100 truncate">
                            {inv.clanName}
                          </span>
                          <span dir="ltr" className="text-[9px] font-mono text-violet-200">
                            [{inv.clanTag}]
                          </span>
                        </div>
                        <div className="text-[9.5px] text-neutral-300 truncate">
                          دعوت از: {inv.inviterUsername}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <GameButton
                        variant="emerald"
                        size="xs"
                        disabled={isBusy}
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          void respondInvite(inv.id, true);
                        }}
                      >
                        <GameIcon name="check" className="h-3 w-3" />
                        <span>پذیرش</span>
                      </GameButton>
                      <GameButton
                        variant="crimson"
                        size="xs"
                        disabled={isBusy}
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          void respondInvite(inv.id, false);
                        }}
                      >
                        <GameIcon name="close" className="h-3 w-3" />
                      </GameButton>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* نوار جستجو */}
          <form onSubmit={handleSearch} className="shrink-0 flex items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو بر اساس نام یا تگ انگلیسی کلن..."
              className="flex-1 h-9 px-3 rounded-lg bg-[#0d0c16] border border-amber-500/35 text-xs text-amber-50 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
            />
            <GameButton type="submit" variant="arcane" size="sm" disabled={isLoading}>
              <GameIcon name="search" className="h-4 w-4" />
              <span>جستجو</span>
            </GameButton>
          </form>

          {/* لیست کلن‌ها */}
          <div className="flex-1 min-h-0 overflow-y-auto scroll-contain grid grid-cols-2 gap-2 pl-1 content-start">
            {isLoading && searchResults.length === 0 && (
              <div className="col-span-2 py-12 text-center text-xs text-neutral-300">
                در حال بارگذاری کلن‌ها...
              </div>
            )}

            {!isLoading && searchResults.length === 0 && (
              <div className="col-span-2 py-12 text-center text-xs text-neutral-400">
                کلنی با این مشخصات پیدا نشد. می‌توانید اولین کلن را تأسیس کنید!
              </div>
            )}

            {searchResults.map((clan) => {
              const isFull = clan.memberCount >= clan.maxMembers;
              const lowTrophies = profile.trophies < clan.minTrophies;
              const canJoin = clan.isOpen && !isFull && !lowTrophies;

              return (
                <div
                  key={clan.id}
                  className="p-2.5 bg-[#151423]/92 border border-amber-500/25 flex items-center gap-2.5"
                  style={{
                    clipPath:
                      'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playSfx('ui_click');
                      openClanProfile(clan.id);
                    }}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-right cursor-pointer group focus:outline-none"
                    title="مشاهده پروفایل کلن"
                  >
                    <ClanBadge badgeId={clan.badgeId} sizeClass="h-12 w-12 shrink-0 transition-transform group-hover:scale-105" iconClass="h-6 w-6" />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-amber-100 group-hover:text-amber-300 truncate game-title-stroke transition-colors">
                          {clan.name}
                        </span>
                        <span
                          dir="ltr"
                          className="text-[9px] font-black px-1.5 py-[1px] rounded bg-violet-950/90 border border-violet-400/45 text-violet-200 shrink-0"
                        >
                          [{clan.tag}]
                        </span>
                      </div>

                      {clan.description && (
                        <p className="text-[10px] text-neutral-300/85 truncate mt-0.5">
                          {clan.description}
                        </p>
                      )}

                      <div className="flex items-center gap-3 mt-1 text-[10px] font-bold">
                        <span className="inline-flex items-center gap-1 text-amber-300 game-num">
                          <GameIcon name="trophy" className="h-3.5 w-3.5" />
                          {clan.totalTrophies.toLocaleString('fa-IR')}
                        </span>
                        <span className="inline-flex items-center gap-1 text-sky-200 game-num">
                          <GameIcon name="users" className="h-3.5 w-3.5" />
                          {clan.memberCount}/{clan.maxMembers}
                        </span>
                        {clan.minTrophies > 0 && (
                          <span className="text-neutral-400 game-num">
                            حداقل {clan.minTrophies.toLocaleString('fa-IR')} کاپ
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="shrink-0">
                    <GameButton
                      variant={canJoin ? 'emerald' : 'stone'}
                      size="xs"
                      disabled={!canJoin || isBusy}
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        void joinClan(clan.id);
                      }}
                    >
                      {!clan.isOpen ? (
                        <>
                          <GameIcon name="lock" className="h-3.5 w-3.5" />
                          <span>بسته</span>
                        </>
                      ) : isFull ? (
                        <span>تکمیل</span>
                      ) : lowTrophies ? (
                        <span>کاپ کم</span>
                      ) : (
                        <span>عضویت</span>
                      )}
                    </GameButton>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreate} className="flex-1 min-h-0 grid grid-cols-2 gap-3">
          {/* ستون راست: مشخصات کلن */}
          <div className="flex flex-col gap-2.5 bg-[#12111e]/85 border border-amber-500/20 rounded-xl p-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[10px] font-black text-amber-200 mb-1">
                  نام کلن ({CLAN_NAME_MIN_LEN} تا {CLAN_NAME_MAX_LEN} کاراکتر)
                </label>
                <input
                  type="text"
                  required
                  minLength={CLAN_NAME_MIN_LEN}
                  maxLength={CLAN_NAME_MAX_LEN}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: ارتش سایه‌ها"
                  className="w-full h-9 px-3 rounded-lg bg-[#09080f] border border-amber-500/35 text-xs text-amber-50 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-amber-200 mb-1">
                  تگ ({CLAN_TAG_MIN_LEN}-{CLAN_TAG_MAX_LEN} حرف)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  minLength={CLAN_TAG_MIN_LEN}
                  maxLength={CLAN_TAG_MAX_LEN}
                  value={tag}
                  onChange={(e) => setTag(e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase())}
                  placeholder="SHDW"
                  className="w-full h-9 px-2.5 rounded-lg bg-[#09080f] border border-amber-500/35 text-xs text-center font-black tracking-widest text-violet-200 uppercase focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black text-amber-200 mb-1">
                توضیحات کوتاه (اختیاری)
              </label>
              <textarea
                rows={2}
                maxLength={160}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="قوانین یا شعار کلن شما..."
                className="w-full px-3 py-2 rounded-lg bg-[#09080f] border border-amber-500/35 text-xs text-amber-50 resize-none focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-black text-amber-200 mb-1">
                  حداقل کاپ ورودی
                </label>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  step={50}
                  value={minTrophies}
                  onChange={(e) => setMinTrophies(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-[#09080f] border border-amber-500/35 text-xs text-amber-200 game-num focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex items-center gap-2 h-9 px-3 rounded-lg bg-[#09080f] border border-amber-500/25">
                <input
                  id="clan-open-toggle"
                  type="checkbox"
                  checked={isOpen}
                  onChange={(e) => setIsOpen(e.target.checked)}
                  className="accent-emerald-500 h-4 w-4 cursor-pointer"
                />
                <label htmlFor="clan-open-toggle" className="text-[11px] font-bold text-neutral-200 cursor-pointer">
                  عضویت آزاد (باز)
                </label>
              </div>
            </div>
          </div>

          {/* ستون چپ: انتخاب نشان کلن و دکمه پرداخت */}
          <div className="flex flex-col justify-between bg-[#12111e]/85 border border-amber-500/20 rounded-xl p-3">
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <ClanBadge badgeId={badgeId} sizeClass="h-12 w-12" iconClass="h-6 w-6" />
                <div>
                  <div className="text-xs font-black text-amber-200 game-title-stroke">
                    نشان اختصاصی کلن
                  </div>
                  <div className="text-[10px] text-neutral-400">
                    یکی از نشان‌های زیر را برای نمایش در لابی و چت انتخاب کنید
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {CLAN_BADGES.map((b) => {
                  const selected = b.id === badgeId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        setBadgeId(b.id);
                      }}
                      className={[
                        'p-1.5 rounded-lg border flex flex-col items-center gap-1 transition-colors cursor-pointer',
                        selected
                          ? 'bg-amber-500/20 border-amber-300 scale-[1.03]'
                          : 'bg-black/35 border-white/10 hover:border-amber-500/40',
                      ].join(' ')}
                    >
                      <ClanBadge badgeId={b.id} sizeClass="h-9 w-9" iconClass="h-5 w-5" />
                      <span className="text-[9px] font-bold text-neutral-200 truncate w-full text-center">
                        {b.nameFa}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-amber-500/20 flex items-center justify-between gap-2">
              <div className="text-[10px] text-neutral-300 flex items-center gap-1">
                <span>موجودی فعلی:</span>
                <GameIcon name="gold" className="h-3.5 w-3.5" />
                <span className={`game-num font-black ${canAfford ? 'text-amber-300' : 'text-rose-400'}`}>
                  {profile.gold.toLocaleString('fa-IR')}
                </span>
              </div>

              <GameButton
                type="submit"
                variant={canAfford ? 'gold' : 'stone'}
                size="md"
                disabled={isBusy || !canAfford || name.trim().length < CLAN_NAME_MIN_LEN || tag.trim().length < CLAN_TAG_MIN_LEN}
              >
                <GameIcon name="gold" className="h-4 w-4" />
                <span>تأسیس کلن ({CLAN_CREATION_COST_GOLD.toLocaleString('fa-IR')} سکه)</span>
              </GameButton>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
