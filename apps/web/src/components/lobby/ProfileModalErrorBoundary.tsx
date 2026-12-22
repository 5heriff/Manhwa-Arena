import { Component, type ErrorInfo, type ReactNode } from 'react';
import { GameButton, GameIcon } from '../game-ui';

export interface ProfileModalErrorBoundaryProps {
  children: ReactNode;
  resetKey: string;
  onRetry: () => void;
  onClose: () => void;
}

interface ProfileModalErrorBoundaryState {
  hasError: boolean;
}

export class ProfileModalErrorBoundary extends Component<
  ProfileModalErrorBoundaryProps,
  ProfileModalErrorBoundaryState
> {
  override state: ProfileModalErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ProfileModalErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[PlayerProfileModal render error]', error, info);
  }

  override componentDidUpdate(prevProps: ProfileModalErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-4">
          <GameIcon name="ban" className="h-8 w-8 text-rose-400" />
          <div className="space-y-1">
            <div className="text-sm font-black text-rose-200">
              خطا در نمایش اطلاعات پروفایل
            </div>
            <div className="text-xs text-slate-300">
              بخشی از اطلاعات دریافت‌شده ناقص است یا هنگام رندر خطایی رخ داد.
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <GameButton
              variant="gold"
              size="sm"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onRetry();
              }}
            >
              تلاش مجدد
            </GameButton>
            <GameButton variant="stone" size="sm" onClick={this.props.onClose}>
              بستن
            </GameButton>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
