# Legal and Blessed '26

A personalized, shareable birthday keepsake website celebrating **Elizabeth's 18th year in 2026**. Built with a warm editorial aesthetic, it gives friends, family, and well-wishers a single place to browse her photos, send birthday wishes (named or anonymous), view bank details for monetary gifts, and confirm gifts—while giving Elizabeth a private, protected Admin Dashboard to manage everything and share wishes as styled PNG cards.

---

## Design Direction & Palette

- **Background (Base):** Warm Ivory — `#FDF9F5`
- **Primary (Headings, Buttons, Highlights):** Deep Plum — `#5B2358` *(hover: `#471A45`)*
- **Accent (Icons, Borders, `'26` detail, Gift highlights):** Warm Gold — `#C89B3C`
- **Surfaces / Cards:** Pure White (`#FFFFFF`) & Soft Blush-Lavender (`#F6EFF6`)
- **Body Text:** Deep Espresso — `#2A1E24`
- **Typography:** *Cormorant Garamond* (editorial serif headings) paired with *Plus Jakarta Sans* (body copy) and *IBM Plex Mono* (tabular account numbers)

---

## Public Website Features

### 1. Hero Section
- Displays the exact title **Legal and Blessed '26** with Warm Gold `'26` styling and a short welcome message celebrating Elizabeth's **18th year in 2026**.
- Primary CTA (**Write a Birthday Wish**) smoothly scrolls to the wish box.
- External gallery link (**Access Elizabeth's Pictures**) opens the configured Google Drive folder in a new tab.
- **Celebrate** button triggers a plum, gold, and ivory confetti burst.
- Deep Plum & Warm Gold celebration marquee ribbon responds dynamically to page scrolling.

### 2. Continuous Scroll Choreography
- Razor-thin Deep Plum & Warm Gold scroll progress bar beneath the sticky header.
- Multi-layer hero parallax drift on scroll.
- Smooth bidirectional GPU-composited (`translate3d` + subtle scale settle) scroll-linked motion across every section.
- Respects `prefers-reduced-motion` automatically.

### 3. Birthday Photo Gallery (Auto-Sliding Carousel)
- Smooth continuously sliding horizontal carousel powered by Firestore metadata and ImgBB-hosted images.
- Manual previous/next controls and pause/resume button (also auto-pauses on hover, touch, focus, or lightbox open).
- Click any image to open the full-resolution lightbox with keyboard navigation (`←`, `→`, `Escape`).
- Individual **Download** button beneath each photograph (proxied safely through `/api/download-image`).
- Preserves original image aspect ratios.
- Displays soft, shimmering **blurred placeholders** while images load (and until photos are uploaded), fading smoothly from blur into sharp focus.

### 4. Interactive Eighteen Candles Birthday Cake
- Custom two-tier illustrated **18** birthday cake with flickering candles.
- Visitors can blow out the candles to trigger confetti and reveal Elizabeth's 18th year blessing, trigger more confetti, or relight the candles.

### 5. Birthday Wish Box (*A Little Something for Elizabeth*)
- NGL-inspired birthday message submission form.
- Optional sender name, required message (max 800 characters with live counter), and an **Anonymous** toggle (stores sender strictly as `Anonymous`).
- Server-side validation, sanitization, hidden honeypot protection, and rate limiting via `/api/submissions/validate`.
- Client-side duplicate-submission cooldown with loading, success, and error states.

### 6. Send a Gift
- Dedicated card separate from the wish form displaying **Bank Name**, **Account Name**, and **Account Number**.
- One-click **Copy Account Number** button with confirmation feedback and subtle confetti celebration.
- Displays bank details only—no payment processing, card fields, or OTPs.

### 7. Gift Confirmation
- Self-reported confirmation form separate from birthday wishes.
- Optional **Name**, **Amount Sent**, **Short Note**, and **Anonymous** toggle.
- Stored in its own Firestore collection (`gift_confirmations`).

### 8. Auto-Playing Birthday Soundtrack
- Headless Web Audio API soundtrack that plays **Happy Birthday** (in warm F major) and a **Celebration Waltz** continuously on the public site with no floating widget or play/pause buttons.
- Boosted volume with a soft dynamics compressor so notes stay full and clear without clipping.
- Automatically pauses when visiting `/admin`.

### 9. Minimal Footer
- Clean Deep Plum footer with appreciation copy and the **Access Elizabeth's Pictures** Google Drive link.
- The Admin Dashboard link is intentionally hidden from the footer; visit **`/admin`** directly to sign in.

---

## Private Admin Dashboard (`/admin`)

Access the dashboard directly at **`/admin`**. There is **no public registration**—only explicitly authorized administrator accounts can sign in.

### Authentication & Access Control
- Firebase Authentication supporting **Email & Password** and **Google Sign-In**.
- Access enforced by both verified email check (`fasinujoshua20096@gmail.com` or records in Firestore `admins` collection) and strict `firestore.rules`.

### Overview KPIs
- Live counts for **Total Wishes**, **Named Wishes**, **Anonymous Wishes**, and **Gift Confirmations**.

### Birthday Wishes Management
- View all submitted birthday wishes with sender name (or `Anonymous`), message, and timestamp.
- Sort by **Newest first** or **Oldest first**, and filter by **All**, **Named**, or **Anonymous**.
- Two-step confirmation before deleting a wish.
- **Tap-to-Share Wish Card Image Generator:** Tap any wish (or click **Share**) to render it as a crisp **`1080 × 1350`** PNG card featuring:
  - Subtle, faint two-tier **18** birthday cake watermark in the background.
  - Choice of **Warm Ivory** or **Deep Plum** card style.
  - Dynamic serif typography that neatly fits short or long wishes.
  - Your website link displayed cleanly **below the image** (with one-tap **Copy Link**).
  - Native **Share** (sends image + link caption on supported devices, or falls back to downloading + copying the caption) and direct **Download** button.

### Gift Confirmations Management
- View all self-reported gift notes separately from birthday wishes, including name/Anonymous, optional amount, message, and timestamp.
- Two-step delete confirmation.

### Gallery Manager (ImgBB + Firestore)
- Upload photos securely via the server-side ImgBB proxy (`/api/upload-image`) so your API key and ImgBB delete URLs never reach the browser.
- Or paste a direct HTTPS ImgBB URL (`https://i.ibb.co/...`) immediately.
- Reorder carousel positions (move up/down) and delete gallery entries.

### Site Details Settings
- Edit **Title**, **Hero Welcome Message**, **Google Drive Gallery Link**, **Bank Name**, **Account Name**, **Account Number**, and **Gift Appreciation Note** live from Firestore (`site_config/main`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Backend / API Proxy:** Express (`server.ts`) with Zod validation, rate limiting, Firebase ID token verification, ImgBB upload proxy, and allowlisted image download proxy
- **Database & Auth:** Firebase Firestore (Enterprise) & Firebase Authentication
- **Image Hosting:** ImgBB API (`IMGBB_API_KEY`)
- **Audio:** Web Audio API synthesizer with dynamics compression
- **Share Cards:** HTML5 `<canvas>` PNG generator

---

## Project Structure

```
├── index.html                        # SEO, OpenGraph, Twitter/X, Favicon, and JSON-LD metadata
├── public/
│   ├── og-preview.jpg                # Place your 1200x630 social link preview image here
│   ├── favicon.png                   # Place your 512x512 square tab/home screen icon here
│   └── README.txt                    # Quick asset placement reminder
├── server.ts                         # Express server + API routes + Vite middleware
├── firebase-blueprint.json           # Firestore schema blueprint
├── firebase-applet-config.json       # Firebase web app configuration
├── firestore.rules                   # Hardened Firestore security rules
├── security_spec.md                  # Security verification matrix
└── src/
    ├── App.tsx                       # Route switching (/ and /admin), Firestore data loading
    ├── index.css                     # Tailwind v4 theme tokens & animations
    ├── shared/validation.ts          # Shared limits, sanitizers, and types
    ├── lib/
    │   ├── firebase.ts               # Firebase initialization & error handler
    │   └── editorialImages.ts        # Download URL helpers & legacy asset filter
    └── components/
        ├── Navbar.tsx                # Fixed navigation header
        ├── ScrollProgressBar.tsx     # Scroll-linked reading progress line
        ├── RevealOnScroll.tsx        # Continuous GPU scroll-linked parallax
        ├── HeroSection.tsx           # Hero header, CTAs, and scroll-reactive ribbon
        ├── PhotoGallery.tsx          # Auto-sliding carousel + lightbox + downloads
        ├── SafeImage.tsx             # Blurred shimmering placeholder + smooth fade-in
        ├── BirthdayCakeWidget.tsx    # Interactive 18th birthday cake widget
        ├── WishBoxSection.tsx        # Anonymous/named birthday wish form
        ├── GiftSection.tsx           # Bank details card with one-click copy
        ├── GiftConfirmationSection.tsx # Self-reported gift confirmation form
        ├── BirthdayMusicPlayer.tsx   # Auto-playing compressed Web Audio soundtrack
        ├── ConfettiCanvas.tsx        # Plum, gold, and ivory confetti canvas
        ├── Footer.tsx                # Minimal footer (no public Admin link)
        └── admin/
            ├── AdminLogin.tsx        # Email/password & Google sign-in
            ├── AdminDashboard.tsx    # Private dashboard (Wishes, Gifts, Gallery, Settings)
            └── WishShareModal.tsx    # 1080x1350 PNG wish card generator with cake watermark
```

---

## Social Preview Image & Favicon

- **`public/favicon.svg`** *(already included)* — Custom Deep Plum, Warm Gold, and Warm Ivory birthday cake icon used as the browser tab favicon.
- **`public/og-preview.jpg`** *(add your image here)* — Social preview image used on WhatsApp, Facebook, X/Twitter, iMessage & LinkedIn (recommended size: `1200 × 630 px` landscape JPG).

Vite and Vercel automatically serve them at `/favicon.svg` and `/og-preview.jpg`.

---

## Environment Variables

Configure these in your host (or local `.env`, never committed to git):

| Variable | Required? | Description |
|---|---|---|
| `IMGBB_API_KEY` | For direct Admin uploads | Server-side ImgBB API key (**never** prefix with `VITE_`). If omitted, you can still add direct `https://i.ibb.co/...` URLs manually. |
| `ADMIN_EMAIL` | Optional | Comma-separated extra authorized admin email(s) for server-side image uploads beyond `fasinujoshua20096@gmail.com`. |
| `NODE_ENV` | Auto on most hosts | Set to `production` in production deployments. |
| `PORT` | Auto on most hosts | Server port (defaults to `3000`). |

*Note:* `GEMINI_API_KEY` and `APP_URL` are not required by this app.

---

## Local Development & Build

```bash
npm install
npm run dev      # Starts Express + Vite dev server on port 3000
npm run lint     # TypeScript type-check (tsc --noEmit)
npm run build    # Builds frontend into dist/
npm start        # Runs server.ts serving dist/ and /api/*
```

---

## Firebase & Deployment Notes

1. **Authorized Domains:** Add your production domain (e.g., `your-app.vercel.app`) under **Firebase Console → Authentication → Settings → Authorized domains** so Admin login works on your live URL.
2. **Email/Password Sign-In:** Enable the **Email/Password** provider in **Firebase Console → Authentication → Sign-in method** if you want to sign in with email and password (Google Sign-In is supported out of the box).
3. **Security Rules:** Review and test `firestore.rules` before sharing the site broadly. Public visitors can create wishes and gift notes (without reading anyone else's submissions), while only authorized admins can read, manage, reorder gallery items, or update site settings.
4. **Hosting Backend Routes:** Because `/api/upload-image`, `/api/download-image`, `/api/submissions/validate`, and `/api/config-status` run in Express (`server.ts`), deploy either on a Node-capable host (Render, Railway, Fly.io, Cloud Run) or convert those routes into Vercel Serverless Functions (`api/*.ts` + `vercel.json`).
#   E l i z a b e t h - 2 6  
 