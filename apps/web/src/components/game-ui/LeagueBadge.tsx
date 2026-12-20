import { getLeagueForTrophies } from '@manhwa-arena/shared';
import { GameIcon } from './GameIcon';

interface LeagueBadgeProps {
  trophies: number;
  compact?: boolean;
  className?: string;
}

export function LeagueBadge({ trophies, compact = false, className = '' }: LeagueBadgeProps) {
  const league = getLeagueForTrophies(trophies);
  return (
    <span
      title={league.nameFa}
      className={[
        'inline-flex items-center gap-1 rounded border font-black leading-none shrink-0',
        league.badgeColorClass,
        compact ? 'px-1.5 py-[2px] text-[8.5px]' : 'px-2 py-0.5 text-[9.5px]',
        className,
      ].join(' ')}
    >
      <GameIcon name={league.icon} className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{compact ? league.shortLabelFa : league.nameFa}</span>
    </span>
  );
}
