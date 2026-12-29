# RAO VAULT — Core Project Rules
- **Stack:** Next.js (App Router), TypeScript, Tailwind CSS, Supabase (`@supabase/ssr`), custom `public/sw.js` PWA.
- **Theme ("Modern Private"):** Light-first (`#FFFFFF` bg, `#F4F5F7` surface cards, `#172B4D` deep navy accent, `#526D9A` muted blue, `#202938` slate text). Mobile-first bottom nav + bottom sheets.
- **Security (E2EE):** Client-side Web Crypto API (PBKDF2 + AES-GCM) encrypts files & metadata before Supabase upload. Separate Supabase Auth from Master Passphrase unlock.
- **Token-Saving Rule:** Never print the full `src/lib/templates/standing-order-11.json` array in chat; only read its structure.
