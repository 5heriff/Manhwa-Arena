import { formatFaNumber } from '../../utils/format';
import { GameIcon } from './GameIcon';

interface RankNumberBadgeProps {
  rank: number;
  className?: string;
}

const RANK_SHIELD_CLIP =
  'polygon(50% 0%, 95% 22%, 95% 74%, 50% 100%, 5% 74%, 5% 22%)';

const TOP_THREE_STYLES: Record<
  1 | 2 | 3,
  { outer: string; inner: string; textColor: string; highlight: string }
> = {
  1: {
    outer: 'linear-gradient(180deg, #FDE68A 0%, #E6A83A 48%, #B86D14 100%)',
    inner: 'linear-gradient(180deg, #3D280A 0%, #2D1E08 65%, #1A1104 100%)',
    textColor: '#FEF3C7',
    highlight: 'rgba(253, 230, 138, 0.5)',
  },
  2: {
    outer: 'linear-gradient(180deg, #F1F5F9 0%, #CBD5E1 48%, #64748B 100%)',
    inner: 'linear-gradient(180deg, #243247 0%, #162030 65%, #0D131F 100%)',
    textColor: '#F8FAFC',
    highlight: 'rgba(241, 245, 249, 0.48)',
  },
  3: {
    outer: 'linear-gradient(180deg, #FDBA74 0%, #EA580C 50%, #9A3412 100%)',
    inner: 'linear-gradient(180deg, #3B1C0B 0%, #2A1408 65%, #180A03 100%)',
    textColor: '#FFEDD5',
    highlight: 'rgba(253, 186, 116, 0.45)',
  },
};

export function RankNumberBadge({ rank, className = '' }: RankNumberBadgeProps) {
  if (rank === 1 || rank === 2 || rank === 3) {
    const st = TOP_THREE_STYLES[rank];
    return (
      <span
        aria-label={`رتبه ${formatFaNumber(rank)}`}
        className={[
          'relative inline-flex items-center justify-center w-8 h-9 shrink-0 select-none',
          className,
        ].join(' ')}
      >
        {rank === 1 && (
          <GameIcon
            name="crown"
            className="absolute -top-1.5 left-1/2 -translate-x-1/2 h-3 w-3 text-[#FDE68A] z-20"
          />
        )}
        <span
          className="relative h-8 w-7 p-[1.5px] flex items-center justify-center"
          style={{
            clipPath: RANK_SHIELD_CLIP,
            background: st.outer,
          }}
        >
          <span
            className="relative h-full w-full flex items-center justify-center"
            style={{
              clipPath: RANK_SHIELD_CLIP,
              background: st.inner,
              boxShadow: `inset 0 1px 0 ${st.highlight}`,
            }}
          >
            <span
              className="text-[13px] font-extrabold game-num leading-none pt-0.5"
              style={{
                color: st.textColor,
                textShadow: '0 1px 1px rgba(0,0,0,0.9)',
              }}
            >
              {formatFaNumber(rank)}
            </span>
          </span>
        </span>
      </span>
    );
  }

  return (
    <span
      className={[
        'inline-flex items-center justify-center w-8 text-center text-xs font-extrabold game-num text-[#96A0B5] shrink-0 select-none',
        className,
      ].join(' ')}
    >
      <span className="text-[10px] font-bold text-[#647087] ml-[1px]">#</span>
      {formatFaNumber(rank)}
    </span>
  );
}
