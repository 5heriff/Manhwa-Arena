import type { ReactNode } from 'react';

interface GameFrameProps {
  children: ReactNode;
}

export function GameFrame({ children }: GameFrameProps) {
  return (
    <div
      dir="rtl"
      className="min-h-dvh w-full bg-[#05050a] bg-[radial-gradient(ellipse_at_top,_rgba(88,28,135,0.22),_transparent_55%),radial-gradient(ellipse_at_bottom,_rgba(15,23,42,0.55),_transparent_60%)] flex items-center justify-center p-0 sm:p-4 overflow-hidden"
    >
      {/* کادر افقی 16:9 حداکثر 1120px وسط صفحه */}
      <main className="relative w-full max-w-[1120px] aspect-video max-h-[96dvh] bg-[#0b0c14] text-neutral-100 overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.9)] sm:rounded-2xl sm:border sm:border-white/10 flex flex-col">
        {children}
      </main>

      {/* لایه هشدار چرخش گوشی در حالت عمودی موبایل */}
      <div className="portrait-mobile-overlay fixed inset-0 z-[100] hidden flex-col items-center justify-center bg-[#06060c]/95 backdrop-blur-md p-6 text-center">
        <div className="mb-5 text-6xl animate-bounce">📱↻</div>
        <h2 className="text-xl font-black text-amber-300 mb-2">
          لطفاً گوشی را افقی بگیرید
        </h2>
        <p className="text-xs text-neutral-400 max-w-xs leading-relaxed">
          میدان نبرد مانهوا آرنا برای نمایش افقی (۱۶:۹) طراحی شده است. برای تجربه کامل بازی، دستگاه خود را بچرخانید.
        </p>
      </div>
    </div>
  );
}
