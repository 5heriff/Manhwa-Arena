import { GameIcon } from './GameIcon';

export type ResourceKind = 'gold' | 'crystals' | 'trophies';

interface ResourcePillProps {
  kind: ResourceKind;
  value: number | string;
  onClick?: () => void;
  size?: 'sm' | 'md';
  showPlus?: boolean;
  className?: string;
}

const RESOURCE_STYLE: Record<
  ResourceKind,
  {
    iconName: 'gold' | 'crystal' | 'trophy';
    iconClass: string;
    accentBar: string;
    label: string;
  }
> = {
  gold: {
    iconName: 'gold',
    iconClass: 'text-[#E6A83A]',
    accentBar: 'bg-[#E6A83A]',
    label: 'سکه طلا',
  },
  crystals: {
    iconName: 'crystal',
    iconClass: 'text-[#38BDF8]',
    accentBar: 'bg-[#38BDF8]',
    label: 'کریستال جادویی',
  },
  trophies: {
    iconName: 'trophy',
    iconClass: 'text-[#E6A83A]',
    accentBar: 'bg-[#E6A83A]',
    label: 'کاپ آرنا',
  },
};

export function ResourceIcon({
  kind,
  className = 'h-5 w-5',
}: {
  kind: ResourceKind;
  className?: string;
}) {
  const st = RESOURCE_STYLE[kind];
  return <GameIcon name={st.iconName} className={`${st.iconClass} ${className}`} />;
}

export function ResourcePill({
  kind,
  value,
  onClick,
  size = 'md',
  showPlus = false,
  className = '',
}: ResourcePillProps) {
  const st = RESOURCE_STYLE[kind];
  const formatted = typeof value === 'number' ? value.toLocaleString('fa-IR') : value;
  const isSm = size === 'sm';

  const content = (
    <span
      className={[
        'relative inline-flex items-center border border-[#2B354B] bg-[#0D111A]/95 overflow-hidden transition-colors',
        onClick ? 'group-hover:border-[#38445C]' : '',
        isSm ? 'h-[26px] gap-1.5 px-2 text-[10.5px]' : 'h-[32px] gap-2 pr-2.5 pl-1.5 text-xs',
      ].join(' ')}
      style={{
        clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
      }}
    >
      {/* خط باریک شاخص منبع در لبه راست */}
      <span aria-hidden="true" className={`w-[2px] self-stretch -mr-1.5 opacity-80 ${st.accentBar}`} />

      <ResourceIcon kind={kind} className={isSm ? 'h-3.5 w-3.5' : 'h-4 w-4'} />

      <span className="game-num text-[#F1EFEA] leading-none min-w-[2ch] text-left">
        {formatted}
      </span>

      {showPlus && (
        <span
          aria-hidden="true"
          className={[
            'inline-flex items-center justify-center border border-[#38445C] bg-[#181E2B] text-[#96A0B5] transition-colors',
            onClick ? 'group-hover:border-[#E6A83A] group-hover:text-[#FDE68A]' : '',
            isSm ? 'h-[16px] w-[16px]' : 'h-[20px] w-[20px]',
          ].join(' ')}
          style={{
            clipPath: 'polygon(3px 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 0 100%, 0 3px)',
          }}
        >
          <GameIcon name="plus" className={isSm ? 'h-2.5 w-2.5 text-current' : 'h-3 w-3 text-current'} />
        </span>
      )}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={st.label}
        className={[
          'group inline-flex items-center select-none cursor-pointer transition-transform duration-100 active:translate-y-[1px]',
          className,
        ].join(' ')}
      >
        {content}
      </button>
    );
  }

  return (
    <div title={st.label} className={['inline-flex items-center select-none', className].join(' ')}>
      {content}
    </div>
  );
}
