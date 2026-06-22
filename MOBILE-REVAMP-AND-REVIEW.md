# Exotic POS — Mobile UI Revamp, System Review & Free Hosting Guide

Branch: `feat/mobile-ui-revamp`

This document covers three things:

1. **What changed** in the mobile UI/UX refactor
2. **A system review** — current shortcomings and recommended improvements
3. **A step-by-step guide** to host the whole app for free on a custom domain using your GitHub Student Developer Pack

---

## 1. Mobile UI/UX Refactor — What Changed

The goal was a cohesive, modern, "app-like" experience on phones without breaking the existing desktop layouts or any backend behaviour.

### Design foundation (new)
- **Type & theme:** Added *Plus Jakarta Sans*, a `brand` (indigo) colour scale, custom soft/elevated shadows, and spring-style animations in `tailwind.config.cjs`.
- **`index.css`:** Rewritten into a small design system — safe-area helpers (notch / home-indicator), glass surfaces, premium thin scrollbars, skeleton shimmer, tap-highlight removal, and number-spinner cleanup.
- **`index.html`:** Proper PWA/mobile meta (`viewport-fit=cover`, `theme-color`, Apple web-app tags), real app title, and font preconnect.

### Reusable primitives (new)
- **`components/ui/Feedback.jsx`** — a Toast + Confirm system that **replaces every native `alert()` and `confirm()`** in the app. Native dialogs are the #1 thing that makes a web app feel "cheap"; these are now branded, animated, non-blocking toasts and a styled confirm modal (`useToast()` / `useConfirm()`).
- **`utils/colors.js`** — the product‑colour map (previously duplicated in three files) is now centralized and expanded (pink, orange, brown, teal, etc.).

### Screen-by-screen
- **App shell:** Sticky **glass header** with a mobile brand mark and a greeting, a branded splash/loading screen, a polished sign‑in screen with ambient gradient, skeleton loaders, and safe‑area padding.
- **Bottom navigation:** Redesigned into a **floating glass pill** with an *expanding active tab* (icon + label slides in) and a notification badge — a modern, thumb-friendly pattern.
- **Sales / POS (core screen):**
  - Product **search** box.
  - Product cards now lead with the colour as a hero swatch + price chip + clear stock badge and a selected check‑mark.
  - A **thumb-reachable selection bar** slides up when you pick a product (quantity stepper + Add), instead of a panel buried below the grid.
  - A **floating cart bar** shows item count + running total and opens checkout.
  - Redesigned **checkout bottom sheet** with inline quantity editing, **quick-payment chips (Full / Half / Credit)**, live balance, and a drag handle.
- **Inventory:** Summary stat tiles (colours / units / low‑stock), search, modern product cards with inline edit, and a restyled stock‑request sheet. Staff requests now use the **real signed-in username** instead of a hardcoded `"Staff User"`.
- **Transaction History:** Modern expandable cards with colour dots, a **customer search**, restyled filters and modals. Admin delete now uses a single clear confirm dialog instead of two stacked `confirm()` popups.
- **Dashboard:** **2×2 stat grid** on mobile, restyled batch history cards, and a redesigned batch-details sheet with inline debt settlement.

### Notes
- Production build passes (`npm run build`).
- All API calls, state logic, and data shapes are unchanged — this is a presentation + feedback-layer refactor.
- `API_URL` is now read from `VITE_API_URL` (falls back to localhost) so the same build can target your hosted backend.

---

## 2. System Review — Shortcomings & Recommendations

Ordered by severity. The most important section is **Security** — right now the backend trusts the client completely.

### 🔴 Critical — Security (fix before going public)

1. **The backend has no authentication or authorization.**
   Every route in `backend/server.js` (`/api/products`, `/api/transactions`, `/api/batches/end`, approve/reject, `/api/reset`, …) is fully public. The admin/staff role checks live **only in the React UI**, which anyone can bypass by calling the API directly. Recommendation: verify the **Clerk session JWT on the backend** (Clerk's `@clerk/express` / networkless JWT verification) and enforce roles server-side on every mutating route.

2. **`POST /api/reset` wipes all transactions and batch history with no auth.** A public "delete everything" endpoint. Lock it behind admin auth (and ideally remove it from production entirely).

3. **`POST /api/users` is public and takes `role` from the request body.** Anyone can create an `admin` user. Remove it or protect it; never trust a client-supplied role.

4. **Passwords are stored and compared in plaintext** (`UserSchema.password`, `/api/login`). Even though Clerk now handles real auth, this legacy model/route is a liability. Remove it, or if kept, hash with `bcrypt`.

5. **CORS is wide open (`origin: "*"`).** Restrict to your actual frontend domain once deployed (see hosting guide).

6. **Verify secrets are not committed.** Confirm `backend/.env` (Mongo URI) and `frontend/.env` (Clerk key) are git-ignored, and rotate any key that has ever been pushed. Add a committed `.env.example` instead.

### 🟠 High — Data Integrity & Correctness

7. **Stock can oversell / go negative.** `POST /api/transactions` does `$inc: { stockCount: -quantity }` with no server-side availability check (only the UI checks). Two simultaneous sales can both succeed. Validate stock on the server and reject if insufficient.

8. **No atomic/multi-document transactions.** A sale writes the `Transaction`, then loops products to decrement stock. If the process dies midway, data is left inconsistent. Use a **MongoDB session/transaction** so the sale + all stock updates commit or roll back together.

9. **Deletion reversal updates the wrong batch.** On approving a deletion, the code grabs the *most recent batch* (`Batch.findOne().sort({createdAt:-1})`) and subtracts the transaction's totals from it. But current/active sales aren't part of any saved batch yet (live totals are computed from non-deleted transactions). Marking `isDeleted` already removes it from live figures — additionally editing the last *archived* batch corrupts historical records. Reversal should only touch a batch the transaction actually belongs to.

10. **Mongoose may not persist `itemsSummary` mutations.** It's a plain `Object`/Mixed type that is mutated in place (`activeBatch.itemsSummary[color] -= qty`). Mongoose often won't detect this without `markModified('itemsSummary')`. Either call `markModified` or model it as a `Map`/sub-document.

11. **Dates are stored as strings** (`date: String`). Range filtering and sorting become fragile and timezone-dependent. Store real `Date` objects.

### 🟡 Medium — Scalability & Architecture

12. **No pagination.** `GET /api/sales` and `/api/products` return *everything* on every refresh. This grows unbounded and hurts mobile data/performance. Add server-side pagination, date filtering, and limits.

13. **Schema duplication / confusion.** `backend/models/*.js` exist but `server.js` redefines all schemas inline and ignores them. The whole backend is one ~800-line file. Split into `models/`, `routes/`, `controllers/`, and use the model files as the single source of truth.

14. **Role mismatch.** `UserSchema` enum is `['admin','manager','clerk']` but the app uses `admin`/`staff`. Pick one taxonomy.

15. **Bundle size (~688 KB).** `recharts` is heavy. Lazy-load the Dashboard/chart route with `React.lazy` + dynamic import so the POS screen loads fast on mobile.

16. **Silent fetch failures.** `fetchData` only `console.error`s. Surface a toast so users know when they're offline/stale (the toast system is now available for this).

### 🟢 Nice-to-have — Product features

17. **Receipts.** A POS should generate/share a bill (printable PDF or a WhatsApp/share-sheet summary). High value, currently missing.
18. **Offline-first.** The app is a PWA but a sale fails if the network drops. Add an offline queue + background sync so sales never get lost.
19. **Per-product reorder thresholds** instead of a hard-coded `< 5` low-stock rule.
20. **Automated tests** (none currently) and a committed `.env.example`.

---

## 3. Free Hosting on a Custom Domain (GitHub Student Developer Pack)

This is a **MERN** app with three parts, each of which has a free tier:

| Part | What it is | Free host |
|------|-----------|-----------|
| Frontend | Vite/React static build (`frontend/`) | **Vercel** (or Netlify / Cloudflare Pages) |
| Backend | Express/Node API (`backend/`) | **Render** free web service (or Railway / Azure credits) |
| Database | MongoDB | **MongoDB Atlas** M0 (already in use) |
| Domain | Custom URL | **Namecheap free `.me`** via the Student Pack |

### Step 0 — Get a free domain (Student Pack)
In your [GitHub Student Developer Pack](https://education.github.com/pack):
- **Namecheap** → 1 free year of a `.me` domain + SSL (e.g. `exoticpos.me`). *(Alternatives in the pack: `.tech` via "name.com"/".TECH", etc.)*
- Claim it and you'll manage DNS in the Namecheap dashboard.

> Plan: frontend at `exoticpos.me` (+ `www`), backend at `api.exoticpos.me`.

### Step 1 — Database: MongoDB Atlas (free M0)
1. Create a free **M0** cluster at mongodb.com/atlas (the Student Pack also includes Atlas credits if you want a bigger tier).
2. Create a DB user + password.
3. Network Access → allow `0.0.0.0/0` (or Render's egress IPs).
4. Copy the connection string → this is your `MONGO_URI`.

### Step 2 — Backend: Render (free web service)
1. Push this repo to GitHub.
2. On [render.com](https://render.com): **New → Web Service** → connect the repo.
3. Settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Environment variable:** `MONGO_URI = <your Atlas string>`
4. Deploy. You'll get `https://<name>.onrender.com`. Test `https://<name>.onrender.com/api/products`.
5. **Custom domain:** In Render → Settings → Custom Domains → add `api.exoticpos.me`. Render shows a target host; in **Namecheap → Advanced DNS** add a `CNAME` record: `api` → `<name>.onrender.com`.

> Render's free tier **sleeps after ~15 min idle** (first request is slow). If you want no cold starts for free, use **Railway** or your Student Pack **Azure ($100)** / **DigitalOcean ($200)** credits to run the same Node service instead.

### Step 3 — Harden the backend for production
Before exposing it, apply the security fixes (Section 2):
- In `server.js`, change CORS from `origin: "*"` to your frontend origin:
  ```js
  app.use(cors({ origin: "https://exoticpos.me", methods: ["GET","POST","PUT","DELETE","OPTIONS"], allowedHeaders: ["Content-Type","Authorization"] }));
  ```
- Protect/remove `/api/reset` and `/api/users`, and ideally verify the Clerk JWT on mutating routes.

### Step 4 — Frontend: Vercel
1. On [vercel.com](https://vercel.com): **New Project** → import the repo.
2. Settings:
   - **Root Directory:** `frontend`
   - **Framework preset:** Vite (build `npm run build`, output `dist`).
   - **Environment variables:**
     - `VITE_CLERK_PUBLISHABLE_KEY = pk_live_...` (from Clerk)
     - `VITE_API_URL = https://api.exoticpos.me/api`
3. Deploy → you'll get `https://<project>.vercel.app`.
4. **Custom domain:** Project → Settings → Domains → add `exoticpos.me` and `www.exoticpos.me`. Vercel will tell you the DNS records:
   - In **Namecheap → Advanced DNS**, set an `A` record `@` → Vercel's IP (`76.76.21.21`) and a `CNAME` `www` → `cname.vercel-dns.com` (use exactly what Vercel shows). SSL is issued automatically.

### Step 5 — Point Clerk at the live domain
In the Clerk dashboard, add `https://exoticpos.me` to allowed origins / production instance, and use the **production publishable key** in Vercel.

### Step 6 — Verify
- Visit `https://exoticpos.me` → sign in → create a product → make a sale.
- Confirm the frontend calls `https://api.exoticpos.me` (Network tab) and CORS passes.

### DNS summary (Namecheap → Advanced DNS)
| Type | Host | Value |
|------|------|-------|
| A | `@` | `76.76.21.21` *(whatever Vercel shows)* |
| CNAME | `www` | `cname.vercel-dns.com` |
| CNAME | `api` | `<your-service>.onrender.com` |

### Fully-free recap
- Domain: **Namecheap `.me`** (Student Pack, 1 yr) · Frontend: **Vercel** · Backend: **Render free** · DB: **Atlas M0**.
- For a backend that never sleeps, spend Student Pack **Azure/DigitalOcean** credits instead of Render's free tier.
