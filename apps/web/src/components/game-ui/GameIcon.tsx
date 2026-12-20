import type { ReactNode } from 'react';

export type GameIconName =
  | 'swords'
  | 'dagger'
  | 'shield'
  | 'shield_up'
  | 'shield_down'
  | 'sword_up'
  | 'sword_down'
  | 'tower'
  | 'crown'
  | 'trophy'
  | 'gold'
  | 'gold_vault'
  | 'crystal'
  | 'crystal_cluster'
  | 'scroll'
  | 'card'
  | 'chest_silver'
  | 'chest_gold'
  | 'chest_epic'
  | 'chest_legendary'
  | 'chest_empty'
  | 'flame'
  | 'lightning'
  | 'upgrade'
  | 'star'
  | 'sparkle'
  | 'cart'
  | 'lock'
  | 'unlock'
  | 'hourglass'
  | 'clock'
  | 'target'
  | 'heart'
  | 'heal'
  | 'bleed'
  | 'poison'
  | 'stun'
  | 'freeze'
  | 'heal_block'
  | 'crit'
  | 'counter'
  | 'wing'
  | 'skull'
  | 'yin_yang'
  | 'bot'
  | 'boss'
  | 'gift'
  | 'frame'
  | 'emote_badge'
  | 'sound_on'
  | 'sound_mid'
  | 'sound_mute'
  | 'music'
  | 'headphones'
  | 'play'
  | 'bulb'
  | 'rotate_phone'
  | 'medal_bronze'
  | 'medal_silver'
  | 'medal_gold';

interface GameIconProps {
  name: GameIconName | string;
  className?: string;
}

function renderIconPaths(name: GameIconName | string): ReactNode {
  switch (name) {
    case 'swords':
      return (
        <>
          <defs>
            <linearGradient id="gi-blade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="55%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <linearGradient id="gi-hilt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          <path d="M4 4l13 13-2 2L3 6l1-2z" fill="url(#gi-blade)" stroke="#090a10" strokeWidth="1.2" />
          <path d="M20 4L7 17l2 2L21 6l-1-2z" fill="url(#gi-blade)" stroke="#090a10" strokeWidth="1.2" />
          <path d="M14 14l5 5M10 14l-5 5" stroke="url(#gi-hilt)" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M5.5 14.5l4 4M18.5 14.5l-4 4" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'dagger':
      return (
        <>
          <path d="M19 3l-8 8-2 6 6-2 8-8-4-4z" fill="#e2e8f0" stroke="#090a10" strokeWidth="1.3" />
          <path d="M19 3l-8 8 2 2 8-8-2-2z" fill="#f43f5e" fillOpacity="0.65" />
          <path d="M6 12l6 6M4 20l4-4" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );

    case 'shield':
    case 'shield_up':
    case 'shield_down': {
      const top = name === 'shield_down' ? '#fb923c' : name === 'shield_up' ? '#7dd3fc' : '#a78bfa';
      const bot = name === 'shield_down' ? '#7c2d12' : name === 'shield_up' ? '#0c4a6e' : '#312e81';
      return (
        <>
          <path
            d="M12 2.5L4.5 5.5v6c0 4.8 3.2 8.7 7.5 10 4.3-1.3 7.5-5.2 7.5-10v-6L12 2.5z"
            fill={bot}
            stroke="#090a10"
            strokeWidth="1.4"
          />
          <path
            d="M12 4.5L6.5 6.8v4.7c0 3.7 2.3 6.8 5.5 8 3.2-1.2 5.5-4.3 5.5-8V6.8L12 4.5z"
            fill={top}
            fillOpacity="0.85"
          />
          <path d="M12 6.5v11" stroke="#fef3c7" strokeWidth="1.2" strokeOpacity="0.6" />
          {name === 'shield_up' && <path d="M12 8l3 3h-2v3h-2v-3H9l3-3z" fill="#ecfeff" stroke="#090a10" strokeWidth="0.6" />}
          {name === 'shield_down' && <path d="M12 15l3-3h-2V9h-2v3H9l3 3z" fill="#fff7ed" stroke="#090a10" strokeWidth="0.6" />}
        </>
      );
    }

    case 'sword_up':
    case 'sword_down': {
      const col = name === 'sword_up' ? '#34d399' : '#fb923c';
      return (
        <>
          <path d="M16 3l-7 7 2 2 7-7-2-2z" fill="#f1f5f9" stroke="#090a10" strokeWidth="1.2" />
          <path d="M7 11l6 6M6 18l3-3" stroke="#fbbf24" strokeWidth="2.1" strokeLinecap="round" />
          {name === 'sword_up' ? (
            <path d="M18 11l3 3h-2v4h-2v-4h-2l3-3z" fill={col} stroke="#090a10" strokeWidth="0.7" />
          ) : (
            <path d="M18 18l3-3h-2v-4h-2v4h-2l3 3z" fill={col} stroke="#090a10" strokeWidth="0.7" />
          )}
        </>
      );
    }

    case 'tower':
      return (
        <>
          <path d="M6 21V9l3-3V3h2v2h2V3h2v3l3 3v12H6z" fill="#312e81" stroke="#090a10" strokeWidth="1.3" />
          <path d="M8 21V10l4-4 4 4v11H8z" fill="#4c1d95" />
          <path d="M10.2 21v-4.5a1.8 1.8 0 013.6 0V21h-3.6z" fill="#0f0720" stroke="#fde047" strokeWidth="0.9" />
          <path d="M11 10h2v3h-2z" fill="#38bdf8" />
          <path d="M5 21h14" stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'crown':
    case 'boss':
      return (
        <>
          <path
            d="M3 17L5 6l4.5 5L12 4l2.5 7L19 6l2 11H3z"
            fill="#f59e0b"
            stroke="#090a10"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M4.5 15L6 8.5l3.5 3.5L12 6.5l2.5 5.5L18 8.5l1.5 6.5h-15z" fill="#fef08a" fillOpacity="0.65" />
          <rect x="3" y="17" width="18" height="3" rx="1" fill="#b45309" stroke="#090a10" strokeWidth="1.2" />
          <circle cx="12" cy="14" r="1.4" fill="#e11d48" />
          <circle cx="7.5" cy="14.6" r="1" fill="#38bdf8" />
          <circle cx="16.5" cy="14.6" r="1" fill="#38bdf8" />
        </>
      );

    case 'trophy':
      return (
        <>
          <path d="M7 4h10v5a5 5 0 01-10 0V4z" fill="#eab308" stroke="#090a10" strokeWidth="1.3" />
          <path d="M7 6H4a2 2 0 002 4h1M17 6h3a2 2 0 01-2 4h-1" fill="none" stroke="#facc15" strokeWidth="1.7" />
          <path d="M12 14v4M8.5 20h7M9.5 18h5v2h-5z" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" fill="#f59e0b" />
          <path d="M9.5 6.5h5" stroke="#fef9c3" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );

    case 'gold':
    case 'gold_vault':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="#b45309" stroke="#090a10" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="6.3" fill="#facc15" />
          <circle cx="12" cy="12" r="4.5" fill="none" stroke="#fef9c3" strokeWidth="1" strokeOpacity="0.8" />
          <path d="M12 8.2v7.6M9.8 10.2h4.4" stroke="#92400e" strokeWidth="1.4" strokeLinecap="round" />
          {name === 'gold_vault' && <circle cx="17.5" cy="16.5" r="4" fill="#fde047" stroke="#090a10" strokeWidth="1.2" />}
        </>
      );

    case 'crystal':
    case 'crystal_cluster':
      return (
        <>
          <path d="M12 2L5 9.5 12 22l7-12.5L12 2z" fill="#0284c7" stroke="#090a10" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M12 2L5 9.5h7V2z" fill="#bae6fd" />
          <path d="M12 2l7 7.5h-7V2z" fill="#38bdf8" />
          <path d="M12 22l-7-12.5h7V22z" fill="#0369a1" />
          <path d="M12 22l7-12.5h-7V22z" fill="#22d3ee" fillOpacity="0.7" />
          {name === 'crystal_cluster' && (
            <path d="M5 13l-2 3 2 4 2-4-2-3zM19 13l-2 3 2 4 2-4-2-3z" fill="#67e8f9" stroke="#090a10" strokeWidth="0.9" />
          )}
        </>
      );

    case 'scroll':
      return (
        <>
          <path d="M6 4h11a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z" fill="#fde68a" stroke="#090a10" strokeWidth="1.3" />
          <path d="M8 8.5h8M8 12h8M8 15.5h5" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M4 5.5h16M4 18.5h16" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'card':
      return (
        <>
          <rect x="4" y="3" width="12" height="16" rx="2" fill="#4c1d95" stroke="#090a10" strokeWidth="1.3" />
          <rect x="8" y="5" width="12" height="16" rx="2" fill="#7c3aed" stroke="#fde047" strokeWidth="1.3" />
          <path d="M14 9l1.4 3 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4L14 9z" fill="#fef08a" stroke="#090a10" strokeWidth="0.7" />
        </>
      );

    case 'chest_silver':
    case 'chest_gold':
    case 'chest_epic':
    case 'chest_legendary':
    case 'chest_empty':
    case 'gift': {
      const lid =
        name === 'chest_legendary'
          ? '#fbbf24'
          : name === 'chest_epic'
            ? '#a855f7'
            : name === 'chest_gold' || name === 'gift'
              ? '#eab308'
              : name === 'chest_silver'
                ? '#cbd5e1'
                : '#475569';
      const body =
        name === 'chest_legendary'
          ? '#7c2d12'
          : name === 'chest_epic'
            ? '#3b0764'
            : name === 'chest_gold' || name === 'gift'
              ? '#78350f'
              : '#1e293b';
      return (
        <>
          <rect x="3" y="9" width="18" height="11" rx="1.8" fill={body} stroke="#090a10" strokeWidth="1.4" />
          <path d="M3 10a4 4 0 014-4h10a4 4 0 014 4v2H3v-2z" fill={lid} stroke="#090a10" strokeWidth="1.3" />
          <path d="M3 12h18" stroke="#fef08a" strokeWidth="1.3" />
          <rect x="10" y="10.5" width="4" height="4.5" rx="0.8" fill="#fef08a" stroke="#090a10" strokeWidth="1" />
        </>
      );
    }

    case 'flame':
      return (
        <>
          <path
            d="M12 2.5c2 3.2 6.5 6 6.5 11.2a6.5 6.5 0 01-13 0c0-3 1.7-5.5 3.2-7.1.1 1.6.9 2.7 1.8 3.2-.2-2.6.5-5.3 1.5-7.3z"
            fill="#ef4444"
            stroke="#090a10"
            strokeWidth="1.3"
          />
          <path d="M12 10.5c1.5 1.8 3 3.2 3 5.2a3 3 0 01-6 0c0-1.9 1.5-3.4 3-5.2z" fill="#fde047" />
        </>
      );

    case 'lightning':
      return (
        <path
          d="M13.5 2L5 13h6l-1 9 9-12h-6l.5-8z"
          fill="#fde047"
          stroke="#090a10"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      );

    case 'upgrade':
      return (
        <>
          <path d="M12 3l7 8h-4v9H9v-9H5l7-8z" fill="#f59e0b" stroke="#090a10" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M12 6l4 4.5h-2.4v7h-3.2v-7H8L12 6z" fill="#fef08a" />
        </>
      );

    case 'star':
    case 'sparkle':
      return (
        <path
          d="M12 2.5l2.7 5.8 6.3.8-4.6 4.4 1.2 6.2L12 16.7 6.4 19.7l1.2-6.2-4.6-4.4 6.3-.8L12 2.5z"
          fill="#fde047"
          stroke="#090a10"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      );

    case 'cart':
      return (
        <>
          <path d="M3 5h2.5l2.1 9.5h10.2l2-6.8H6.5" fill="none" stroke="#fde68a" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="9" cy="18.5" r="1.7" fill="#fbbf24" stroke="#090a10" strokeWidth="1" />
          <circle cx="17" cy="18.5" r="1.7" fill="#fbbf24" stroke="#090a10" strokeWidth="1" />
        </>
      );

    case 'lock':
      return (
        <>
          <path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="#cbd5e1" strokeWidth="2.1" strokeLinecap="round" />
          <rect x="5" y="10.5" width="14" height="10" rx="2" fill="#475569" stroke="#090a10" strokeWidth="1.3" />
          <circle cx="12" cy="15.5" r="1.5" fill="#fde047" />
        </>
      );

    case 'unlock':
      return (
        <>
          <path d="M8 11V8a4 4 0 017.5-1.8" fill="none" stroke="#a7f3d0" strokeWidth="2.1" strokeLinecap="round" />
          <rect x="5" y="10.5" width="14" height="10" rx="2" fill="#059669" stroke="#090a10" strokeWidth="1.3" />
          <circle cx="12" cy="15.5" r="1.5" fill="#fef08a" />
        </>
      );

    case 'hourglass':
    case 'clock':
      return (
        <>
          <path d="M7 3h10M7 21h10" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M8 3v4l4 5-4 5v4h8v-4l-4-5 4-5V3H8z" fill="#1e293b" stroke="#090a10" strokeWidth="1.2" />
          <path d="M9.5 18h5L12 14.5 9.5 18z" fill="#fbbf24" />
        </>
      );

    case 'target':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="none" stroke="#fb7185" strokeWidth="2" />
          <circle cx="12" cy="12" r="4.5" fill="none" stroke="#fde047" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="1.8" fill="#ef4444" />
        </>
      );

    case 'heart':
    case 'heal': {
      const col = name === 'heal' ? '#34d399' : '#f43f5e';
      return (
        <path
          d="M12 20s-7.5-4.7-7.5-10.1A4.4 4.4 0 0112 7a4.4 4.4 0 017.5 2.9C19.5 15.3 12 20 12 20z"
          fill={col}
          stroke="#090a10"
          strokeWidth="1.3"
        />
      );
    }

    case 'bleed':
      return (
        <path
          d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 01-13 0C5.5 10 12 3 12 3z"
          fill="#dc2626"
          stroke="#090a10"
          strokeWidth="1.3"
        />
      );

    case 'poison':
    case 'skull':
      return (
        <>
          <path
            d="M12 3a7 7 0 00-7 7c0 2.5 1.3 4.7 3 5.9V19h8v-3.1c1.7-1.2 3-3.4 3-5.9a7 7 0 00-7-7z"
            fill={name === 'poison' ? '#84cc16' : '#e2e8f0'}
            stroke="#090a10"
            strokeWidth="1.3"
          />
          <circle cx="9.5" cy="11" r="1.6" fill="#090a10" />
          <circle cx="14.5" cy="11" r="1.6" fill="#090a10" />
        </>
      );

    case 'stun':
    case 'crit':
      return (
        <path
          d="M12 2l2 6 6-2-4 5 5 3-6 1 1 6-4-4.5L8 21l1-6-6-1 5-3-4-5 6 2 2-6z"
          fill={name === 'crit' ? '#f97316' : '#facc15'}
          stroke="#090a10"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      );

    case 'freeze':
      return (
        <path
          d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"
          stroke="#67e8f9"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      );

    case 'heal_block':
      return (
        <>
          <circle cx="12" cy="12" r="8" fill="none" stroke="#f43f5e" strokeWidth="2.3" />
          <path d="M6.5 6.5l11 11" stroke="#f43f5e" strokeWidth="2.3" strokeLinecap="round" />
        </>
      );

    case 'counter':
      return (
        <path
          d="M9 14L4 9l5-5M4 9h10a5 5 0 010 10h-2"
          fill="none"
          stroke="#a5b4fc"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'wing':
      return (
        <path
          d="M20 5c-4.5 0-9.5 2.5-12.5 7.5L4 19l6.5-1.5c5-1.2 8.5-5.5 9.5-12.5z"
          fill="#fef08a"
          stroke="#090a10"
          strokeWidth="1.3"
        />
      );

    case 'yin_yang':
      return (
        <>
          <circle cx="12" cy="12" r="8.8" fill="#0f172a" stroke="#34d399" strokeWidth="1.5" />
          <path d="M12 3.2a8.8 8.8 0 010 17.6 4.4 4.4 0 010-8.8 4.4 4.4 0 000-8.8z" fill="#d1fae5" />
          <circle cx="12" cy="7.6" r="1.4" fill="#0f172a" />
          <circle cx="12" cy="16.4" r="1.4" fill="#d1fae5" />
        </>
      );

    case 'bot':
      return (
        <>
          <rect x="5" y="7" width="14" height="11" rx="2.5" fill="#475569" stroke="#090a10" strokeWidth="1.3" />
          <path d="M12 4v3" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          <circle cx="9.5" cy="12.5" r="1.6" fill="#38bdf8" />
          <circle cx="14.5" cy="12.5" r="1.6" fill="#38bdf8" />
        </>
      );

    case 'frame':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" fill="#1e1b4b" stroke="#fbbf24" strokeWidth="2" />
          <rect x="6" y="7" width="12" height="10" rx="1" fill="#4c1d95" stroke="#fef08a" strokeWidth="0.9" />
        </>
      );

    case 'emote_badge':
      return (
        <>
          <path d="M4 5h16v11H9l-5 4V5z" fill="#7c3aed" stroke="#090a10" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M9 10l1.5 1.5L15 8" fill="none" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case 'sound_on':
    case 'sound_mid':
    case 'sound_mute':
      return (
        <>
          <path d="M4 9.5h4l5-4v13l-5-4H4v-5z" fill="#e2e8f0" stroke="#090a10" strokeWidth="1.2" />
          {name === 'sound_on' && (
            <path d="M16 8.5a5 5 0 010 7M18.8 6a8.5 8.5 0 010 12" fill="none" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
          )}
          {name === 'sound_mid' && (
            <path d="M16 8.5a5 5 0 010 7" fill="none" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
          )}
          {name === 'sound_mute' && (
            <path d="M16 9l5 6M21 9l-5 6" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
          )}
        </>
      );

    case 'music':
      return (
        <path d="M9 18V6l10-2v12M9 18a2.5 2.5 0 11-2-2.4M19 16a2.5 2.5 0 11-2-2.4" fill="none" stroke="#c4b5fd" strokeWidth="2" strokeLinecap="round" />
      );

    case 'headphones':
      return (
        <>
          <path d="M4 13a8 8 0 0116 0" fill="none" stroke="#c4b5fd" strokeWidth="2.2" />
          <rect x="3" y="12" width="4" height="7" rx="1.5" fill="#7c3aed" stroke="#090a10" strokeWidth="1.1" />
          <rect x="17" y="12" width="4" height="7" rx="1.5" fill="#7c3aed" stroke="#090a10" strokeWidth="1.1" />
        </>
      );

    case 'play':
      return <path d="M7 5l12 7-12 7V5z" fill="#34d399" stroke="#090a10" strokeWidth="1.3" strokeLinejoin="round" />;

    case 'bulb':
      return (
        <>
          <path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z" fill="#fde047" stroke="#090a10" strokeWidth="1.3" />
        </>
      );

    case 'rotate_phone':
      return (
        <>
          <rect x="7" y="4" width="10" height="16" rx="2" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.8" />
          <path d="M19 8a8 8 0 01-2 9" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case 'medal_bronze':
    case 'medal_silver':
    case 'medal_gold': {
      const col = name === 'medal_gold' ? '#facc15' : name === 'medal_silver' ? '#cbd5e1' : '#d97706';
      return (
        <>
          <path d="M8 3h8l-2 6h-4L8 3z" fill="#be123c" stroke="#090a10" strokeWidth="1.1" />
          <circle cx="12" cy="14" r="6.5" fill={col} stroke="#090a10" strokeWidth="1.3" />
          <circle cx="12" cy="14" r="3.8" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1" />
        </>
      );
    }

    default:
      return <circle cx="12" cy="12" r="7" fill="#94a3b8" stroke="#090a10" strokeWidth="1.4" />;
  }
}

export function GameIcon({ name, className = 'h-4 w-4' }: GameIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
      fill="none"
    >
      {renderIconPaths(name)}
    </svg>
  );
}
