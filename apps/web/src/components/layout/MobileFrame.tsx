import type { ReactNode } from 'react';

interface MobileFrameProps {
  children: ReactNode;
}

export function MobileFrame({ children }: MobileFrameProps) {
  return (
    <div
      dir="rtl"
      className="min-h-dvh w-full bg-[#06060b] bg-[radial-gradient(ellipse_at_top,_rgba(88,28,135,0.22),_transparent_55%),radial-gradient(ellipse_at_bottom,_rgba(15,23,42,0.5),_transparent_60%)] flex items-center justify-center sm:p-4"
    >
      <main className="relative w-full max-w-[430px] h-dvh sm:h-[min(92dvh,860px)] sm:rounded-[28px] bg-[#0e0f18] text-neutral-100 overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:border sm:border-white/10 flex flex-col">
        {children}
      </main>
    </div>
  );
}
