import { CLAN_BADGE_BY_ID } from '@manhwa-arena/shared';
import { GameIcon } from './GameIcon';

interface ClanBadgeProps {
  badgeId?: string | null;
  sizeClass?: string;
  iconClass?: string;
  className?: string;
}

export function ClanBadge({
  badgeId,
  sizeClass = 'h-10 w-10',
  iconClass = 'h-5 w-5',
  className = '',
}: ClanBadgeProps) {
  const def =
    (badgeId ? CLAN_BADGE_BY_ID.get(badgeId) : undefined) ??
    CLAN_BADGE_BY_ID.get('badge_shadow')!;

  return (
    <div
      className={`relative shrink-0 inline-flex items-center justify-center ${sizeClass} ${className}`}
      title={def.nameFa}
      style={{
        clipPath: 'polygon(50% 2%, 94% 20%, 88% 72%, 50% 98%, 12% 72%, 6% 20%)',
        background: `linear-gradient(180deg, ${def.borderColor} 0%, ${def.primaryColor} 65%, ${def.secondaryColor} 100%)`,
        padding: '2px',
        filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.85))',
      }}
    >
      <div
        className="w-full h-full flex items-center justify-center"
        style={{
          clipPath: 'polygon(50% 2%, 94% 20%, 88% 72%, 50% 98%, 12% 72%, 6% 20%)',
          background: `radial-gradient(circle at 38% 28%, ${def.primaryColor} 0%, ${def.secondaryColor} 88%)`,
        }}
      >
        <GameIcon name={def.icon} className={iconClass} />
      </div>
    </div>
  );
}
