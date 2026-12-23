import { getLeagueForTrophies } from '@manhwa-arena/shared';
import { LeagueEmblem } from './LeagueEmblem';

interface LeagueBadgeProps {
  trophies: number;
  compact?: boolean;
  showLabel?: boolean;
  className?: string;
}

export function LeagueBadge({
  trophies,
  compact = false,
  showLabel = false,
  className = '',
}: LeagueBadgeProps) {
  const league = getLeagueForTrophies(trophies);
  const tooltip = `${league.nameFa} (${trophies.toLocaleString('fa-IR')} کاپ)`;

  if (!showLabel) {
    return (
      <span
        title={tooltip}
        aria-label={tooltip}
        className={['inline-flex items-center justify-center shrink-0', className].join(' ')}
      >
        <LeagueEmblem
          leagueId={league.id}
          icon={league.icon}
          size={compact ? 'sm' : 'md'}
          animated
        />
      </span>
    );
  }

  return (
    <span
      title={tooltip}
      className={[
        'inline-flex items-center gap-1 rounded border font-black leading-none shrink-0',
        league.badgeColorClass,
        compact ? 'px-1.5 py-[2px] text-[8.5px]' : 'px-2 py-0.5 text-[9.5px]',
        className,
      ].join(' ')}
    >
      <LeagueEmblem
        leagueId={league.id}
        icon={league.icon}
        size={compact ? 'xs' : 'sm'}
        animated={!compact}
      />
      <span>{compact ? league.shortLabelFa : league.nameFa}</span>
    </span>
  );
}
