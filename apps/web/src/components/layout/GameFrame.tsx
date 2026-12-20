import type { ReactNode } from 'react';
import { GameIcon } from '../game-ui';

interface GameFrameProps {
  children: ReactNode;
}

export function GameFrame({ children }: GameFrameProps) {
  return (
    <div
      dir="rtl"
      onDragStart={(e) => e.preventDefault()}
      className="min-h-dvh w-full bg-[#05050a] bg-[radial-gradient(ellipse_at_top,_rgba(88,28,135,0.22),_transparent_55%),radial-gradient(ellipse_at_bottom,_rgba(15,23,42,0.55),_transparent_60%)] flex items-center justify-center p-0 sm:p-3 overflow-hidden select-none"
    >
      {/* کادر افقی 16:9 حداکثر 1120px وسط صفحه با حاشیه فلزی-ابسیدین حجاری‌شده */}
      <main className="relative w-full max-w-[1120px] aspect-video max-h-[96dvh] bg-[#090a12] text-neutral-100 overflow-hidden shadow-[0_30px_95px_rgba(0,0,0,0.96),0_0_0_2px_rgba(180,138,68,0.35),0_0_0_4px_rgba(7,7,14,0.95)] sm:rounded-[14px] flex flex-col select-none">
        {children}
      </main>

      {/* لایه هشدار چرخش گوشی در حالت عمودی موبایل */}
      <div className="portrait-mobile-overlay fixed inset-0 z-[100] hidden flex-col items-center justify-center bg-[#06060c]/96 backdrop-blur-md p-6 text-center select-none">
        <div className="mb-5 animate-bounce">
          <GameIcon name="rotate_phone" className="h-16 w-16" />
        </div>
        <h2 className="text-xl font-black text-amber-300 mb-2 game-title-stroke">
          لطفاً گوشی را افقی بگیرید
        </h2>
        <p className="text-xs text-neutral-300 max-w-xs leading-relaxed">
          میدان نبرد مانهوا آرنا برای نمایش افقی (۱۶:۹) طراحی شده است. برای تجربه کامل بازی، دستگاه خود را بچرخانید.
        </p>
      </div>
    </div>
  );
}
