# Hangr

**Your closet, out in the open.** Hangr is a shared virtual closet: catalog what you own, build outfits on a canvas, plan them around the weather, see what you actually wear, and mix pieces with what your friends have.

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

## Known limits of this MVP

- Photo URLs are unguessable random names but are not access-checked; move them behind an authenticated route or signed URLs before a public launch.
- No password reset, email verification or rate limiting yet.
- No background removal on photos; flat lays on a plain background look best.
- Borrowing is visual only: there is no request/lend workflow yet.
