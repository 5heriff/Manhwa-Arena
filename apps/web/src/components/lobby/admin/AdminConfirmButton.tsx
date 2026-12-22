import { useState } from 'react';
import { GameButton, GameIcon } from '../../game-ui';

interface AdminConfirmButtonProps {
  label: string;
  confirmLabel?: string;
  variant?: 'crimson' | 'gold' | 'arcane' | 'emerald' | 'stone';
  size?: 'xs' | 'sm';
  icon?: string;
  disabled?: boolean;
  className?: string;
  onConfirm: () => void | Promise<void>;
}

/**
 * دکمه تأییدیه دو مرحله‌ای داخلی (بدون window.confirm و بدون تایمر)
 * برای جلوگیری از کلیک اشتباه روی عملیات حساس و مخرب پنل مدیریت.
 */
export function AdminConfirmButton({
  label,
  confirmLabel = 'مطمئنید؟ تأیید',
  variant = 'crimson',
  size = 'xs',
  icon,
  disabled = false,
  className = '',
  onConfirm,
}: AdminConfirmButtonProps) {
  const [armed, setArmed] = useState(false);

  if (armed) {
    return (
      <div className={`inline-flex items-center gap-1 ${className}`}>
        <GameButton
          variant="crimson"
          size={size}
          disabled={disabled}
          onClick={() => {
            setArmed(false);
            void onConfirm();
          }}
        >
          <GameIcon name="check" className="h-3 w-3" />
          <span>{confirmLabel}</span>
        </GameButton>
        <GameButton
          variant="stone"
          size={size}
          disabled={disabled}
          onClick={() => setArmed(false)}
          title="لغو"
        >
          <GameIcon name="close" className="h-3 w-3" />
        </GameButton>
      </div>
    );
  }

  return (
    <GameButton
      variant={variant}
      size={size}
      disabled={disabled}
      className={className}
      onClick={() => setArmed(true)}
    >
      {icon && <GameIcon name={icon} className="h-3.5 w-3.5" />}
      <span>{label}</span>
    </GameButton>
  );
}
