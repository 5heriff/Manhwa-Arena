import { useEffect, useRef, useState } from 'react';
import {
  CLAN_BADGES,
  CLAN_CREATION_COST_GOLD,
  CLAN_NAME_MAX_LEN,
  CLAN_NAME_MIN_LEN,
  CLAN_TAG_MAX_LEN,
  CLAN_TAG_MIN_LEN,
  isValidClanTag,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { openClanProfile } from '../../store/clanInspectStore';
import { useClanStore } from '../../store/clanStore';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { ClanBadge, GameButton, GameIcon } from '../game-ui';

interface ClanDiscoveryViewProps {
  profile: UserProfileDTO;
}

type DiscoveryTab = 'search' | 'create';

export function ClanDiscoveryView({ profile }: ClanDiscoveryViewProps) {
  const searchResults = useClanStore((s) => s.searchResults);
  const tagSuggestions = useClanStore((s) => s.tagSuggestions);
  const isLoadingTagSuggestions = useClanStore((s) => s.isLoadingTagSuggestions);
  const invites = useClanStore((s) => s.invites);
  const isLoading = useClanStore((s) => s.isLoading);
  const isBusy = useClanStore((s) => s.isBusy);
  const searchClans = useClanStore((s) => s.searchClans);
  const fetchTagSuggestions = useClanStore((s) => s.fetchTagSuggestions);
  const fetchInvites = useClanStore((s) => s.fetchInvites);
  const respondInvite = useClanStore((s) => s.respondInvite);
  const createClan = useClanStore((s) => s.createClan);
  const joinClan = useClanStore((s) => s.joinClan);

  const [tab, setTab] = useState<DiscoveryTab>('search');
  const [query, setQuery] = useState('');
  const didAutoFetchSuggestionsRef = useRef(false);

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

  useEffect(() => {
    if (tab === 'create' && !didAutoFetchSuggestionsRef.current) {
      didAutoFetchSuggestionsRef.current = true;
      void fetchTagSuggestions({ tag, name });
    }
  }, [tab, fetchTagSuggestions, tag, name]);

  const cleanedTag = tag.trim().toUpperCase();
  const isTagValid = isValidClanTag(cleanedTag);
  const tagMissingLetter = cleanedTag.length >= CLAN_TAG_MIN_LEN && !/[A-Z]/.test(cleanedTag);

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
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[#262F42] bg-[#0D111A] px-2 h-[38px]">
        <div className="flex items-stretch h-full gap-1">
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setTab('search');
            }}
            className={[
              'inline-flex items-center gap-1.5 px-3 text-[11px] font-bold border-b-2 transition-colors cursor-pointer',
              tab === 'search'
                ? 'border-[#E6A83A] text-[#F1EFEA]'
                : 'border-transparent text-[#96A0B5] hover:text-[#F1EFEA]',
            ].join(' ')}
          >
            <GameIcon name="search" className={`h-3.5 w-3.5 ${tab === 'search' ? 'text-[#E6A83A]' : 'text-[#96A0B5]'}`} />
            <span>جستجوی کلن</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setTab('create');
            }}
            className={[
              'inline-flex items-center gap-1.5 px-3 text-[11px] font-bold border-b-2 transition-colors cursor-pointer',
              tab === 'create'
                ? 'border-[#E6A83A] text-[#F1EFEA]'
                : 'border-transparent text-[#96A0B5] hover:text-[#F1EFEA]',
            ].join(' ')}
          >
            <GameIcon name="plus" className={`h-3.5 w-3.5 ${tab === 'create' ? 'text-[#E6A83A]' : 'text-[#96A0B5]'}`} />
            <span>ساخت کلن جدید</span>
          </button>
        </div>

        <div className="text-[10px] font-medium text-[#96A0B5] flex items-center gap-1.5">
          <GameIcon name="users" className="h-3.5 w-3.5 text-[#647087]" />
          <span>شما هنوز عضو کلنی نیستید</span>
        </div>
      </div>

      {tab === 'search' ? (
        <div key="search" className="ui-tab-fade flex-1 min-h-0 flex flex-col gap-2">
          {/* بخش دعوت‌نامه‌های کلن دریافتی */}
          {invites.length > 0 && (
            <div className="shrink-0 border border-[#38BDF8]/40 border-r-2 border-r-[#38BDF8] bg-[#11151E] p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#38BDF8]">
                <GameIcon name="scroll" className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>دعوت‌نامه‌های کلن ({formatFaNumber(invites.length)})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-[116px] overflow-y-auto scroll-contain">
                {invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 bg-[#090B10] border border-[#262F42] px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ClanBadge badgeId={inv.clanBadgeId} sizeClass="h-9 w-9" iconClass="h-4 w-4" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] font-bold text-[#F1EFEA] truncate">
                            {inv.clanName}
                          </span>
                          <span dir="ltr" className="text-[9px] latin-code text-[#96A0B5]">
                            [{inv.clanTag}]
                          </span>
                        </div>
                        <div className="text-[9.5px] text-[#96A0B5] truncate">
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
              className="flex-1 h-9 px-3 bg-[#090B10] border border-[#262F42] text-xs text-[#F1EFEA] placeholder:text-[#647087] focus:outline-none focus:border-[#E6A83A]"
            />
            <GameButton type="submit" variant="arcane" size="sm" disabled={isLoading} className="h-9">
              <GameIcon name="search" className="h-4 w-4 text-[#38BDF8]" />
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
                  className="p-2.5 bg-[#11151E] border border-[#262F42] hover:border-[#38445C] transition-colors flex items-center gap-2.5"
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
                        <span className="text-xs font-bold text-[#F1EFEA] group-hover:text-[#FDE68A] truncate transition-colors">
                          {clan.name}
                        </span>
                        <span
                          dir="ltr"
                          className="text-[9px] font-bold latin-code px-1.5 py-[1px] bg-[#181E2B] border border-[#38445C] text-[#96A0B5] shrink-0"
                        >
                          [{clan.tag}]
                        </span>
                      </div>

                      {clan.description && (
                        <p className="text-[10px] text-[#96A0B5] truncate mt-0.5">
                          {clan.description}
                        </p>
                      )}

                      <div className="flex items-center gap-3 mt-1 text-[10px] font-bold">
                        <span className="inline-flex items-center gap-1 text-[#E6A83A] game-num">
                          <GameIcon name="trophy" className="h-3.5 w-3.5 text-[#E6A83A]" />
                          {formatFaNumber(clan.totalTrophies)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#38BDF8] game-num">
                          <GameIcon name="users" className="h-3.5 w-3.5 text-[#38BDF8]" />
                          {formatFaNumber(clan.memberCount)}/{formatFaNumber(clan.maxMembers)}
                        </span>
                        {clan.minTrophies > 0 && (
                          <span className="text-[#647087] game-num">
                            حداقل {formatFaNumber(clan.minTrophies)} کاپ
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
        <form key="create" onSubmit={handleCreate} className="ui-tab-fade flex-1 min-h-0 grid grid-cols-2 gap-3">
          {/* ستون راست: مشخصات کلن */}
          <div className="flex flex-col gap-2.5 bg-[#11151E] border border-[#262F42] p-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-[#96A0B5] mb-1">
                  نام کلن ({formatFaNumber(CLAN_NAME_MIN_LEN)} تا {formatFaNumber(CLAN_NAME_MAX_LEN)} کاراکتر)
                </label>
                <input
                  type="text"
                  required
                  minLength={CLAN_NAME_MIN_LEN}
                  maxLength={CLAN_NAME_MAX_LEN}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: ارتش سایه‌ها"
                  className="w-full h-9 px-3 bg-[#090B10] border border-[#262F42] text-xs text-[#F1EFEA] focus:outline-none focus:border-[#E6A83A]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#96A0B5] mb-1">
                  تگ ({formatFaNumber(CLAN_TAG_MIN_LEN)} تا {formatFaNumber(CLAN_TAG_MAX_LEN)} حرف یا عدد)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  minLength={CLAN_TAG_MIN_LEN}
                  maxLength={CLAN_TAG_MAX_LEN}
                  value={tag}
                  onChange={(e) =>
                    setTag(
                      e.target.value
                        .replace(/[^a-zA-Z0-9]/g, '')
                        .toUpperCase()
                        .slice(0, CLAN_TAG_MAX_LEN),
                    )
                  }
                  placeholder="SHDW7"
                  className="w-full h-9 px-2.5 bg-[#090B10] border border-[#262F42] text-xs text-center font-bold tracking-widest latin-code text-[#38BDF8] uppercase focus:outline-none focus:border-[#E6A83A]"
                />
              </div>
            </div>

            {/* دکمه و چیپ‌های پیشنهاد تگ آزاد */}
            <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-2 bg-[#090B10] border border-[#262F42]">
              <button
                type="button"
                disabled={isLoadingTagSuggestions}
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  void fetchTagSuggestions({ tag, name });
                }}
                className="inline-flex items-center gap-1 px-2 py-1 bg-[#181E2B] border border-[#E6A83A]/50 hover:border-[#E6A83A] text-[10px] font-bold text-[#E6A83A] transition-colors cursor-pointer disabled:opacity-60 shrink-0"
              >
                <GameIcon name="sparkle" className="h-3.5 w-3.5 text-[#E6A83A]" />
                <span>{isLoadingTagSuggestions ? 'در حال بررسی...' : 'پیشنهاد تگ'}</span>
              </button>

              {tagSuggestions.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1">
                  {tagSuggestions.map((suggested) => {
                    const isSelected = cleanedTag === suggested;
                    return (
                      <button
                        key={suggested}
                        type="button"
                        dir="ltr"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          setTag(suggested);
                        }}
                        className={[
                          'px-2 py-0.5 text-[10px] font-bold latin-code border transition-colors cursor-pointer',
                          isSelected
                            ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#F1EFEA]'
                            : 'bg-[#11151E] border-[#262F42] text-[#38BDF8] hover:border-[#E6A83A] hover:text-[#E6A83A]',
                        ].join(' ')}
                      >
                        #{suggested}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="text-[10px] text-[#647087]">
                  {isTagValid ? 'تگ آزاد را می‌توانید انتخاب کنید.' : 'حداقل یک حرف انگلیسی در تگ الزامی است.'}
                </span>
              )}

              {tagMissingLetter && (
                <span className="w-full text-[9.5px] font-bold text-rose-400">
                  تگ کلن نباید فقط عدد باشد؛ حداقل یک حرف انگلیسی وارد کنید.
                </span>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#96A0B5] mb-1">
                توضیحات کوتاه (اختیاری)
              </label>
              <textarea
                rows={2}
                maxLength={160}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="قوانین یا شعار کلن شما..."
                className="w-full px-3 py-2 bg-[#090B10] border border-[#262F42] text-xs text-[#F1EFEA] resize-none focus:outline-none focus:border-[#E6A83A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold text-[#96A0B5] mb-1">
                  حداقل کاپ ورودی
                </label>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  step={50}
                  value={minTrophies}
                  onChange={(e) => setMinTrophies(Number(e.target.value))}
                  className="w-full h-9 px-3 bg-[#090B10] border border-[#262F42] text-xs text-[#F1EFEA] game-num focus:outline-none focus:border-[#E6A83A]"
                />
              </div>

              <div className="flex items-center gap-2 h-9 px-3 bg-[#090B10] border border-[#262F42]">
                <input
                  id="clan-open-toggle"
                  type="checkbox"
                  checked={isOpen}
                  onChange={(e) => setIsOpen(e.target.checked)}
                  className="accent-[#10B981] h-4 w-4 cursor-pointer"
                />
                <label htmlFor="clan-open-toggle" className="text-[11px] font-bold text-[#F1EFEA] cursor-pointer">
                  عضویت آزاد (باز)
                </label>
              </div>
            </div>
          </div>

          {/* ستون چپ: انتخاب نشان کلن و دکمه پرداخت */}
          <div className="flex flex-col justify-between bg-[#11151E] border border-[#262F42] p-3">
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
                disabled={isBusy || !canAfford || name.trim().length < CLAN_NAME_MIN_LEN || !isTagValid}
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
