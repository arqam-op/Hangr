# Hangr

**Your closet, out in the open.** Hangr is a shared virtual closet: catalog what you own, build outfits on a canvas, plan them around the weather, see what you actually wear, and mix pieces with what your friends have.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/arqam-op/Hangr)

## Put it online and on your phone

1. Click **Deploy to Render** above, sign in with GitHub, and click **Apply**. Render reads `render.yaml`: it builds the app, attaches a 1 GB disk for the database and photos, and generates the session secret. The smallest plan with a disk is about $7.25/month ($7 instance + $0.25 disk).
2. When it says **Live**, open the `https://hangr-….onrender.com` link on your phone.
3. Install it:
   - **iPhone (Safari):** tap Share, then **Add to Home Screen**.
   - **Android (Chrome):** tap **Install** on the banner, or ⋮ menu → **Install app**.
4. Send the same link to friends. They sign up, then find each other on the Friends tab.

Hangr is a Progressive Web App: it gets a home-screen icon, opens full screen without browser bars, uses the phone camera for photos, and keeps working on a shaky connection. No app store is needed.

## Features

| Area | What it does |
|---|---|
| **Accounts** | Email + password sign-up, each person has their own private closet. Sessions are httpOnly cookies (JWT). |
| **Closet** | Take a photo (opens the phone camera) or upload one. Photos are resized in the browser and the main color is detected automatically. Tag by type, color, season, brand, plus optional price and notes. Filter by any tag or search. |
| **Outfit builder** | Drag pieces onto a canvas, move, resize, rotate and layer them, then save the look. Mix in pieces friends share with you (marked with their name). |
| **Stylist** | *Suggest pairings* recommends what to add (your pieces first, friends' pieces as "borrow from …"), using color theory, season and the day's forecast. *Style me* builds a full look from your closet, favouring pieces you wear less. Uses Claude when `ANTHROPIC_API_KEY` is set, otherwise a built-in rules engine. With Claude on, new photos are auto-tagged too. |
| **Planner** | Month or two-week calendar with a 16-day forecast for your city. Plan looks by day and occasion, mark them worn, and create trips with a destination forecast and an automatic packing list. |
| **Insights** | Utilization, most worn, never worn, gathering dust (60+ days), cost per wear, closet mix by type, color palette, seasons, top brands, over 30/90/365 days. |
| **Friends** | Find people by handle, name or email; send/accept requests. For **each friend** choose what they see: pieces (whole closet / only pieces you pick / none) and looks (all / only looks you pick / none). Browse friends' closets and shared looks. |

## Run it locally

Needs **Node.js 22.13+** (it uses the built-in `node:sqlite`, so there is no database to install).

```bash
npm run install:all     # installs server + web dependencies
npm run seed            # optional: demo accounts (password "closet123")
npm run dev             # API on :4000, web app on http://localhost:5173
```

Demo logins after seeding: `maya@hangr.demo` (main demo), `zayn@hangr.demo` (Maya's friend), `lena@hangr.demo` (has sent Maya a friend request).

### Production build

```bash
npm run build && npm start   # serves the web app and API on http://localhost:4000
```

Set `NODE_ENV=production` behind HTTPS so the session cookie is marked secure. Keep `data/` on a persistent disk: it holds the SQLite database and uploaded photos.

### Configuration

Copy `.env.example` to `.env`. All settings are optional:

- `ANTHROPIC_API_KEY` turns on the Claude stylist and photo auto-tagging (model `claude-opus-5-5`, override with `ANTHROPIC_MODEL`).
- Weather comes from [Open-Meteo](https://open-meteo.com), which needs no key. `WEATHER_MOCK=1` uses fake weather offline.

## How it's built

- **Web:** React 18 + Vite + React Router, plain CSS (`client/src`).
- **API:** Express on Node, SQLite via `node:sqlite`, bcrypt passwords, multer uploads (`server/`).
- **Sharing rules** live in `server/sharing.js`. A friend can see one of your pieces if your setting for them is "whole closet", or "pieces I pick" and the piece is marked shared, or it appears in a look you share with them.
- **Stylist:** `server/stylist.js` (rules) and `server/ai.js` (Claude, with structured JSON output and a fallback to rules on any error).

## Phone app (PWA) details

`client/public/manifest.webmanifest` (name, icons, shortcuts), `client/public/sw.js` (offline app shell, cached photos; API calls always go to the network), and `client/src/components/InstallPrompt.jsx` (install banner on Android, Add to Home Screen hint on iOS). A native App Store / Play Store build would need Apple ($99/yr) and Google ($25) developer accounts; the PWA avoids that.

## Known limits of this MVP

- Photo URLs are unguessable random names but are not access-checked; move them behind an authenticated route or signed URLs before a public launch.
- No password reset, email verification or rate limiting yet.
- No background removal on photos; flat lays on a plain background look best.
- Borrowing is visual only: there is no request/lend workflow yet.
