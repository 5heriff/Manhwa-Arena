import { FormEvent, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { getBackgroundUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { GameButton, GameIcon, GamePanel } from '../game-ui';

export function LoginView() {
  const lastUsername = useGameStore((s) => s.lastUsername);
  const isBusy = useGameStore((s) => s.isBusy);
  const login = useGameStore((s) => s.login);
  const toast = useGameStore((s) => s.toast);

  const [username, setUsername] = useState(lastUsername || '');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    soundManager.playSfx('ui_click');
    void login(username);
  };

  return (
    <div className="relative h-full w-full flex items-center justify-center overflow-hidden bg-[#06060d] select-none">
      <SmartImage
        src={getBackgroundUrl('lobby_bg')}
        alt="مانهوا آرنا"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-55 pointer-events-none"
        fallback={
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.34),_rgba(15,23,42,0.8)_48%,_rgba(5,5,10,1)_100%)]" />
        }
      />
      <div className="absolute inset-0 manhwa-speedlines opacity-35 pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(5,5,10,0.35)_0%,_rgba(5,5,10,0.88)_100%)] pointer-events-none" />

      <GamePanel
        variant="gold"
        chamfer="lg"
        className="relative z-10 w-full max-w-md mx-6"
        contentClassName="p-7 text-center"
      >
        <div
          className="inline-flex items-center gap-2 px-3 py-1 bg-violet-500/20 border border-amber-400/40 text-[11px] font-black text-amber-200 mb-4 game-title-stroke"
          style={{
            clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%)',
          }}
        >
          <GameIcon name="swords" className="h-4 w-4" />
          <span>نسخه آزمایشی • ورود سریع</span>
        </div>

        <h1 className="text-3xl font-black tracking-tight text-amber-200 mb-1.5 game-num-lg">
          مانهوا آرنا
        </h1>
        <p className="text-xs text-neutral-300 leading-relaxed mb-6">
          نام کاربری خود را وارد کنید تا حساب شما با ۵ قهرمان معمولی و تیم آغازین آماده نبرد شود.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="text-right">
            <label htmlFor="username" className="block text-[11px] font-black text-amber-100 mb-1.5 game-title-stroke">
              نام کاربری
            </label>
            <input
              id="username"
              type="text"
              autoFocus
              maxLength={24}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="مثلاً: سونگ_شکارچی یا آریا"
              className="w-full bg-black/65 border-2 border-amber-500/45 px-4 py-3 text-sm font-black text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-300 transition"
              style={{
                clipPath: 'polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0 calc(100% - 7px), 0 7px)',
              }}
            />
          </div>

          <GameButton
            type="submit"
            variant="gold"
            size="lg"
            fullWidth
            disabled={isBusy || username.trim().length < 2}
          >
            {isBusy ? 'در حال ورود...' : (
              <span className="inline-flex items-center gap-1.5">
                ورود به میدان نبرد
                <GameIcon name="swords" className="h-4 w-4" />
              </span>
            )}
          </GameButton>
        </form>

        <p className="mt-5 text-[10px] text-neutral-400">
          ورود با همان نام کاربری، تمام پیشرفت، تیم، کاپ و صندوقچه‌های شما را بازیابی می‌کند.
        </p>
      </GamePanel>

      {toast && (
        <div
          className={[
            'absolute top-5 left-1/2 -translate-x-1/2 z-50 rounded-xl px-4 py-2 text-xs font-bold border shadow-xl',
            toast.kind === 'error'
              ? 'bg-rose-950/95 border-rose-400/60 text-rose-100'
              : 'bg-emerald-950/95 border-emerald-400/60 text-emerald-100',
          ].join(' ')}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
