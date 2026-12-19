import { FormEvent, useState } from 'react';
import { useGameStore } from '../../store/gameStore';

export function LoginView() {
  const lastUsername = useGameStore((s) => s.lastUsername);
  const isBusy = useGameStore((s) => s.isBusy);
  const login = useGameStore((s) => s.login);
  const toast = useGameStore((s) => s.toast);

  const [username, setUsername] = useState(lastUsername || '');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void login(username);
  };

  return (
    <div className="relative h-full w-full flex items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.34),_rgba(15,23,42,0.8)_48%,_rgba(5,5,10,1)_100%)]">
      {/* خطوط سرعت کمیک/مانهوایی در پس‌زمینه */}
      <div className="absolute inset-0 manhwa-speedlines opacity-40 pointer-events-none" />
      <div className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-violet-600/20 blur-[110px] pointer-events-none" />
      <div className="absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-amber-500/15 blur-[100px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md mx-6 rounded-3xl bg-[#0e101d]/90 border border-violet-400/25 shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-md p-7 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-[11px] font-bold text-violet-200 mb-4">
          <span>⚔️</span>
          <span>نسخه آزمایشی • ورود سریع (Mock Auth)</span>
        </div>

        <h1 className="text-3xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-l from-amber-300 via-white to-violet-300 mb-1.5">
          مانهوا آرنا
        </h1>
        <p className="text-xs text-neutral-400 leading-relaxed mb-6">
          نام کاربری خود را وارد کنید تا حساب شما با ۵ قهرمان معمولی و تیم آغازین آماده نبرد شود.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="text-right">
            <label htmlFor="username" className="block text-[11px] font-bold text-neutral-300 mb-1.5">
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
              className="w-full rounded-xl bg-black/50 border border-white/15 px-4 py-3 text-sm font-bold text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-400/70 focus:border-amber-400/60 transition"
            />
          </div>

          <button
            type="submit"
            disabled={isBusy || username.trim().length < 2}
            className={[
              'w-full py-3 rounded-xl font-black text-sm transition-all',
              !isBusy && username.trim().length >= 2
                ? 'bg-gradient-to-l from-violet-600 via-fuchsia-600 to-amber-500 text-white shadow-lg shadow-violet-600/30 hover:brightness-110 active:scale-[0.98] cursor-pointer'
                : 'bg-neutral-800 text-neutral-500 cursor-not-allowed',
            ].join(' ')}
          >
            {isBusy ? 'در حال ورود...' : 'ورود به میدان نبرد ⚔️'}
          </button>
        </form>

        <p className="mt-5 text-[10px] text-neutral-500">
          ورود با همان نام کاربری، تمام پیشرفت، تیم، کاپ و صندوقچه‌های شما را بازیابی می‌کند.
        </p>
      </div>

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
