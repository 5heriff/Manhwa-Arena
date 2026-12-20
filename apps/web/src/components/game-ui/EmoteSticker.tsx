import type { EmoteId } from '@manhwa-arena/shared';
import { getEmoteUrl } from '../../utils/assets';
import { SmartImage } from '../common/SmartImage';

interface EmoteStickerProps {
  emoteId: EmoteId;
  className?: string;
}

function renderStickerArt(emoteId: EmoteId) {
  switch (emoteId) {
    case 'arise':
      // چهره سایه خندان
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="em-arise-bg" cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#6d28d9" />
              <stop offset="100%" stopColor="#090514" />
            </radialGradient>
          </defs>
          <circle cx="24" cy="24" r="21" fill="url(#em-arise-bg)" stroke="#05030a" strokeWidth="3" />
          <path d="M12 20c3-6 21-6 24 0 1 11-5 19-12 19s-13-8-12-19z" fill="#120924" stroke="#a855f7" strokeWidth="1.6" />
          <path d="M15 20l6 2-5 3zM33 20l-6 2 5 3z" fill="#38bdf8" />
          <path d="M16 30c4 5 12 5 16 0-3 2-13 2-16 0z" fill="#e9d5ff" />
        </svg>
      );

    case 'smile':
      // مغز استراتژیست با عینک درخشان
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
          <path d="M13 18c0-6 5-9 11-9s11 3 11 9v10c0 6-5 10-11 10s-11-4-11-10V18z" fill="#1e293b" stroke="#090a10" strokeWidth="2" />
          <rect x="13" y="20" width="9" height="6" rx="1.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
          <rect x="26" y="20" width="9" height="6" rx="1.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
          <path d="M22 23h4M15 21l3 4M28 21l3 4" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M19 32c2.5 2 7.5 2 10 0" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'taunt':
      // شعله خشم
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#2a0710" stroke="#f43f5e" strokeWidth="2.5" />
          <path d="M24 7c5 6 12 11 12 20a12 12 0 01-24 0c0-6 3-10 6-13 0 3 2 5 3.5 6-.5-5 1-9.5 2.5-13z" fill="#e11d48" stroke="#090a10" strokeWidth="2" />
          <path d="M24 19c2.8 3.2 5.5 6 5.5 9.5a5.5 5.5 0 01-11 0c0-3.5 2.7-6.3 5.5-9.5z" fill="#fde047" />
        </svg>
      );

    case 'shock':
      // شمشیر آتشین
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#1f1106" stroke="#f97316" strokeWidth="2.5" />
          <path d="M35 9L17 27l4 4L39 13l-4-4z" fill="#fde047" stroke="#090a10" strokeWidth="2" />
          <path d="M14 25l9 9M10 38l6-6" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M28 8c5 3 8 8 6 15" fill="none" stroke="#fb923c" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'respect':
      // ساعت شنی شکسته
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#141322" stroke="#eab308" strokeWidth="2.5" />
          <path d="M14 10h20M14 38h20" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
          <path d="M16 10v8l8 6-8 6v8h16v-8l-8-6 8-6v-8H16z" fill="#1e293b" stroke="#090a10" strokeWidth="2" />
          <path d="M19 34h10l-5-7-5 7z" fill="#fbbf24" />
          <path d="M14 22l20 4" stroke="#f43f5e" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'one_shot':
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#172554" stroke="#38bdf8" strokeWidth="2.5" />
          <path d="M27 6L12 26h10l-3 16 17-22H26l1-14z" fill="#fde047" stroke="#090a10" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );

    case 'no_mercy':
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#3b0712" stroke="#fb7185" strokeWidth="2.5" />
          <path d="M11 37L34 11l4 4L15 41l-4-4z" fill="#f1f5f9" stroke="#090a10" strokeWidth="2" />
          <path d="M9 12l28 24" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'ez_win':
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#2e1065" stroke="#c084fc" strokeWidth="2.5" />
          <path d="M12 22c3-7 21-7 24 0l-4 14H16L12 22z" fill="#581c87" stroke="#090a10" strokeWidth="2" />
          <path d="M18 24l12 0M17 30c4 3 10 3 14 0" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'monarch_bow':
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#1e0a3c" stroke="#facc15" strokeWidth="2.5" />
          <path d="M8 31l4-16 8 7 4-11 4 11 8-7 4 16H8z" fill="#eab308" stroke="#090a10" strokeWidth="2" strokeLinejoin="round" />
          <rect x="8" y="31" width="32" height="5" rx="1.5" fill="#92400e" stroke="#090a10" strokeWidth="1.8" />
          <circle cx="24" cy="25" r="2.6" fill="#c084fc" />
        </svg>
      );

    case 'gg':
    default:
      // دست‌دادن جنگجویان
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
          <circle cx="24" cy="24" r="21" fill="#06221c" stroke="#10b981" strokeWidth="2.5" />
          <path d="M10 24l8-6 6 5 6-5 8 6-6 9H16l-6-9z" fill="#10b981" stroke="#090a10" strokeWidth="2" strokeLinejoin="round" />
          <path d="M18 26l6 4 6-4" fill="none" stroke="#fef3c7" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M24 11l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5 2-4z" fill="#fde047" />
        </svg>
      );
  }
}

export function EmoteSticker({ emoteId, className = 'h-7 w-7' }: EmoteStickerProps) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}>
      <SmartImage
        src={getEmoteUrl(emoteId)}
        alt={emoteId}
        className="w-full h-full object-contain pointer-events-none"
        fallback={renderStickerArt(emoteId)}
      />
    </span>
  );
}
