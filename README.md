# RAO VAULT

**Private, End-to-End Encrypted Standing Order 11 Document & Record PWA**

RAO VAULT is a mobile-first, zero-knowledge Progressive Web App (PWA) designed for organizing, authoring, and searching sensitive documents, Part-1 to Part-4 proforma dossiers, and `.docx` / PDF records under the canonical **Standing Order 11** four-section hierarchy.

All document payloads, folder names, acronyms, and titles are encrypted client-side in the browser using the Web Crypto API before anything is transmitted to Supabase.

---

## Core Capabilities

### 1. Zero-Knowledge End-to-End Encryption (Web Crypto API)
- **Key Hierarchy:** A random 256-bit Data Encryption Key (**DEK**) is generated in the browser and wrapped twice using **PBKDF2-HMAC-SHA256** (`310,000` iterations):
  1. Wrapped under your **Master Passphrase** (stored in `vault_keyrings`).
  2. Wrapped under a one-time **24-character Recovery Key** (`RAO-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`) so passphrases can be rotated without re-encrypting stored files.
- **Authenticated Encryption:** Every folder name, acronym, record title, proforma body, and uploaded binary file is encrypted locally with **AES-256-GCM** and a fresh 96-bit random IV.
- **WebAuthn Biometric Passkeys:** Optional device passkey enrollment and quick unlock (`src/lib/crypto/passkey.ts`) using WebAuthn PRF + HKDF-SHA-256 DEK wrapping.
- **Inline Vault Unlock:** Locked sessions unlock in-place on `/vault`, `/search`, `/security`, and `/vault/editor/[recordId]` without losing route context.

### 2. Standing Order 11 Hierarchy (351 Folders)
- Validated JSON hierarchy (`src/lib/templates/standing-order-11.json`) spanning all four canonical sections (`I` Social Affairs, `II` Current Affairs, `III` Other Important Aspects, `IV` Other Important Records) with **351 folders** and **102 acronyms**.
- **One-Click Encrypted Seeding:** Depth-sorted, chunked insertion into PostgreSQL `vault_folders` with client-side AES-256-GCM encryption and pre-seed custom-folder guards.
- **Destination Folder Picker:** Searchable folder selector inside the `+` quick-action sheet (`QuickActionSheet.tsx`) when creating records from any tab.

### 3. Global In-Memory Search (`/search`)
- Searches across both decrypted **folders** (name, acronym, code) and decrypted **records** (title, Proforma part, file type) with `All`, `Folders`, and `Records` tabs plus `Section I–IV` filters.
- Clicking a record deep-links directly to `/vault?folder=<folderId>&record=<recordId>`.

### 4. Full-Page Word `.docx` & Proforma Editor (`/vault/editor/[recordId]`)
- **Client-Side `.docx` Support:** Reads `.docx` binaries locally via `mammoth` and exports formatted `.docx` files locally via `docx`—zero plaintext ever touches a server.
- **Distraction-Free Word Workspace:** Sticky formatting toolbar (`Undo/Redo`, `H1/H2/H3/Body`, `Bold/Italic/Underline/Strikethrough`, `Text Color & Highlight Swatches`, `Align Left/Center/Right/Justify`, `Lists`, `Blockquote`, `Horizontal Divider`, `Insert Table`, `Clear Formatting`) over an A4-proportioned sheet.
- **Multi-Format Export & Clipboard:** Export as `.docx`, PDF/Print (`window.print()`), `.txt`, or standalone `.html`, or copy clean formatted plain text in one tap.
- **Fast Loading:** Instant `sessionStorage` handoff from the preview modal (`rao-editor-handoff:<id>`, cleared on vault lock/sign-out) and a direct single-record decryption path on page refresh.

### 5. Android & Desktop PWA (`display: standalone`)
- Configured via `src/app/manifest.ts` (`start_url: "/vault"`, `display: "standalone"`) with tightly cropped and maskable navy-and-gold crest icons (`public/icons/`).
- `public/sw.js` (`rao-vault-shell-v3`) enforces `cache: "no-store"` on document navigations, never caches `/api/`, `/auth/`, or RSC payloads, serves `/offline` when disconnected, and disables SW caching in development.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + custom design tokens (`src/styles/tokens.css`, `src/styles/globals.css`)
- **Backend / Auth / Storage:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`, PostgreSQL RLS, private `vault-files` bucket)
- **Validation:** Zod (`src/lib/validation/vault.ts`, `src/lib/templates/schema.ts`)
- **Document Processing:** `mammoth` (`.docx` → sanitized HTML) & `docx` (HTML → `.docx`)
- **Testing:** Node.js built-in test runner (`node --test`)

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```bash
   cp .env.example .env.local
   ```
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```
   > Never expose `SUPABASE_SERVICE_ROLE_KEY` with a `NEXT_PUBLIC_` prefix or commit `.env.local`.

3. **Apply Supabase migrations:**
   Run the SQL files in order inside your **Supabase Dashboard → SQL Editor**:
   1. `supabase/migrations/202612260001_init_rao_vault.sql` — Creates `vault_keyrings`, `vault_folders`, `vault_records`, RLS policies, and the private `vault-files` storage bucket (`50 MB` limit, `application/octet-stream`).
   2. `supabase/migrations/202612290001_harden_rls_updates.sql` — Hardens `UPDATE` RLS policies on `vault_folders` and `vault_records` to verify `parent_id` / `folder_id` ownership.

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. **Run verification checks:**
   ```bash
   npm test         # Web Crypto, HTML sanitizer & Standing Order 11 schema tests
   npm run typecheck
   npm run lint
   npm run build
   ```

---

## Security Highlights

- **HTTP Security Headers (`next.config.ts`):** `Strict-Transport-Security`, strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `X-Frame-Options: SAMEORIGIN`.
- **XSS Sanitization (`src/lib/utils/sanitizeRichHtml.ts`):** Strict allowlist HTML & inline-style sanitizer for all rich-text notes and `.docx` imports.
- **Auth Redirect Safety:** Relative-path validation blocking `//` and `/\` open redirects in `/login` and `/auth/callback`.
