# Manhwa Arena — Architecture & Non-Negotiable Rules

این سند قوانین قطعی و غیرقابل نقض معماری پروژه **Manhwa Arena** را تعریف می‌کند. تمامی تصمیمات فنی، توسعه فیچرها و کدنویسی در سراسر Monorepo باید کاملاً مطابق با این اصول باشد.

---

## 1. Server-Authoritative (مرجعیت کامل سرور)

- تمامی محاسبات مبارزه، تولید اعداد تصادفی (**RNG**)، محاسبه دمیج، اعمال افکت‌ها/باف‌ها/دیباف‌ها، و اعتبارسنجی نوبت‌ها (Turn Validation) **فقط و فقط** در `apps/server/src/engine` انجام می‌شود.
- کلاینت (`apps/web`) هیچ‌گونه منطق محاسباتی مبارزه یا تصمیم‌گیری درباره نتیجه اکشن ندارد؛ کلاینت صرفاً اکشن کاربر (Intent/Action) را به سرور ارسال می‌کند و آرایه `CombatEvent[]` دریافتی از سرور را به‌صورت بصری و انیمیشنی پخش (Animate/Render) می‌کند.
- هرگونه اکشن نامعتبر، خارج از نوبت یا دستکاری‌شده باید در سمت سرور رد شود.

---

## 2. Single Source of Truth (منبع واحد حقیقت برای داده‌های بازی)

- تمامی آمار کاراکترها، ویژگی‌ها (Stats)، مهارت‌ها (Skills)، ضرایب، کول‌داون‌ها و مقادیر تعادلی بازی **فقط** از فایل `packages/shared/data/characters.json` خوانده می‌شوند.
- **هیچ عددی مربوط به آمار کاراکترها یا مهارت‌ها نباید در کد (نه در سرور و نه در کلاینت) هاردکد شود.**
- هر دو اپلیکیشن `apps/server` و `apps/web` داده‌ها و تایپ‌های مشترک را از طریق پکیج `@manhwa-arena/shared` مصرف می‌کنند.

---

## 3. Adapter Pattern (الگوی آداپتور برای احراز هویت و کیف پول)

- سیستم ورود/احراز هویت کاربر و سیستم کیف پول (موجودی، کسر، واریز و تراکنش‌ها) باید به‌طور کامل پشت اینترفیس‌های `IAuthProvider` و `IWalletProvider` پیاده‌سازی شوند:
  - احراز هویت: `apps/server/src/adapters/auth/` (`IAuthProvider`)
  - کیف پول: `apps/server/src/adapters/wallet/` (`IWalletProvider`)
- سرویس‌ها و منطق هسته بازی هرگز نباید وابستگی مستقیم به پیاده‌سازی مشخصی از Auth یا Wallet داشته باشند.
- در مرحله ساخت و توسعه اولیه، از پیاده‌سازی‌های **Mock** استفاده می‌شود و در مرحله نهایی، بدون تغییر در منطق بازی، آداپتورهای سیستم خارجی **Kronko** جایگزین خواهند شد.

---

## 4. UI / UX (رابط و تجربه کاربری)

- زبان رابط کاربری **فقط فارسی** و جهت چیدمان به‌صورت سراسری **راست‌به‌چپ (`dir="rtl"`)** است.
- تم بصری بازی **دارک‌فانتزی و کمیک/مانهوایی** است.
- لی‌اوت بازی **افقی (Landscape)** با نسبت تصویر **`16:9`** است: روی دسکتاپ، کانتینر اصلی بازی داخل یک کادر افقی با حداکثر عرض **`max-w-[1120px]`** (`aspect-video`) در وسط صفحه و روی یک پس‌زمینه تیره نمایش داده می‌شود.
- اگر کاربر با موبایل در حالت عمودی (Portrait) وارد بازی شود، یک لایه هشدار (Overlay) با پیام **«لطفاً گوشی را افقی بگیرید»** نمایش داده می‌شود.
- **قانون دائمی آیکون‌ها:** تولید یا رسم دستی آیکون SVG با کد ممنوع است؛ تمام آیکون‌های فعلی و آینده بازی باید صرفاً از پکیج `@phosphor-icons/react` از طریق کامپوننت `GameIcon` استفاده شوند: از `weight="fill"` برای تمام آیکون‌های شکلی و شیءمحور، و از `weight="bold"` صرفاً برای آیکون‌های ذاتاً خطی/جهتی (فلش‌ها/Caretها، `+`، `×`، تیک `Check`، خروج و تمام‌صفحه).

---

## ساختار Monorepo

```text
manhwa-arena/
├── pnpm-workspace.yaml
├── package.json
├── tsconfig.base.json
├── ARCHITECTURE.md
├── packages/
│   └── shared/                 # @manhwa-arena/shared
│       ├── data/
│       │   └── characters.json # Single Source of Truth
│       └── src/
│           ├── types/
│           └── constants/
└── apps/
    ├── server/                 # Fastify + Socket.IO + Vitest
    │   └── src/
    │       ├── engine/         # Server-Authoritative Combat Engine
    │       ├── adapters/
    │       │   ├── auth/       # IAuthProvider (Mock -> Kronko)
    │       │   └── wallet/     # IWalletProvider (Mock -> Kronko)
    │       ├── services/
    │       └── socket/
    └── web/                    # React + Vite + Tailwind (RTL) + Zustand + socket.io-client
        └── src/
            ├── components/
            │   ├── layout/
            │   ├── arena/
            │   └── lobby/
            ├── hooks/
            └── store/
```
