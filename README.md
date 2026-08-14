
## 📈 The Ledger — Cryptocurrency Price Tracker

A plain HTML/CSS/JS app (no build step, no framework) built on the free [CoinGecko API](https://www.coingecko.com/en/api).

## vercel
https://crypto-tracker-ten-ruby.vercel.app/

**Features:**
- Headline cards for Bitcoin & Ethereum — price, 24h % change, market cap, 24h high/low
- A market ledger table of the top 50 coins by market cap, filterable by name or symbol
- **INR / USD** currency switching, applied across every price on the page
- A **favourites watchlist** — star any coin to pin it, persisted in `localStorage` across visits
- A scrolling ticker-tape headline strip
- Auto-refreshes every 60 seconds; shows live/error connection status; never blanks the UI on a failed fetch

**Design direction:** a "financial ledger meets ticker tape" aesthetic — warm paper background with a faint ruled-notebook grid, ink-navy ink, gold/jade/crimson as the only accent colors, `IBM Plex Mono` for all tabular numbers, `Newsreader` (serif, editorial) for headings — deliberately not the generic dark-mode/neon-green crypto-dashboard look.

### Run it locally

No build step required:

```bash
cd crypto-tracker
python3 -m http.server 8000
# open http://localhost:8000
```

### Deploy

This repo includes a GitHub Actions workflow (`.github/workflows/deploy.yml`) that deploys the `crypto-tracker/` folder to **GitHub Pages** automatically on every push to `main`.

To activate it after pushing this repo to GitHub:
1. Go to your repo's **Settings → Pages**.
2. Under "Build and deployment", set **Source** to **GitHub Actions**.
3. Push to `main` (or re-run the workflow from the **Actions** tab) — the site will publish to `https://<your-username>.github.io/<repo-name>/`.

### API notes

- Uses CoinGecko's free, keyless `/coins/markets` endpoint — no API key or `.env` needed.
- The free tier is rate-limited; the app polls once every 60 seconds rather than on every interaction to stay well within it. See the tutorial for the reasoning.

## 🚀 Pushing this repo to GitHub

This folder is already an initialized git repository with an initial commit. To push it to your own GitHub:

```bash
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git branch -M main
git push -u origin main
```
