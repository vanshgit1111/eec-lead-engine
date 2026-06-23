# EEC Lead Engine

AI-powered supplier and buyer discovery for **Elan Exports Consultancy (EEC)** — a Singapore-based international sourcing consultancy connecting buyers across Europe, the Middle East, Asia, Africa, and North America with manufacturers in food commodities, fresh produce, textiles, and consumer products.

**Live demo:** [https://eec-lead-engine.vercel.app](https://eec-lead-engine.vercel.app)

**Author:** [vanshgit1111](https://github.com/vanshgit1111)

---

## The problem

Trade sourcing teams spend hours manually searching for suppliers and buyers, copying details into spreadsheets, qualifying leads, and drafting outreach. EEC Lead Engine automates that workflow in one internal tool.

## What it does

| Feature | Description |
|---------|-------------|
| **AI Discovery** | Finds 4 real suppliers or buyers from product, market, origin, and certification criteria |
| **Mode-aware filtering** | Separate supplier vs buyer prompts and server-side filtering to reduce wrong company types |
| **Website verification** | Auto-verifies the top candidate via page fetch + web search |
| **Reachability checks** | Unreachable domains are flagged; links fall back to a Google search for the company |
| **Lead scoring** | Fit scores 1–10 with certification-aware reasoning |
| **Pipeline** | Persistent lead storage in Turso with duplicate detection by domain + mode |
| **Outreach emails** | AI-generated 130–160 word cold emails from EEC |
| **Export** | CSV and XLSX download; optional Notion push |

## Tech stack

- **Framework:** Next.js 14 (App Router), TypeScript, Tailwind CSS
- **AI:** Google Gemini (free, primary) → Groq (free, fast fallback) → Anthropic Claude (optional paid fallback)
- **Search:** Tavily (optional, improves Groq discovery results)
- **Database:** Turso / libSQL (`@libsql/client`)
- **Export:** SheetJS (`xlsx`)
- **Deploy:** [Vercel](https://eec-lead-engine.vercel.app)

## Screenshots / routes

- `/` — Discovery: supplier/buyer toggle, criteria form, scored candidate cards
- `/pipeline` — Saved leads table, filters, CSV/XLSX export, Notion push (if configured)

## Getting started

### Prerequisites

- Node.js 18+
- At least one AI provider key (Gemini + Groq recommended — both free)
- Turso database (free tier works)

### Install

```bash
git clone https://github.com/vanshgit1111/eec-lead-engine.git
cd eec-lead-engine
npm install
cp .env.local.example .env.local
```

### Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | Recommended | Free — [Google AI Studio](https://aistudio.google.com/apikey) |
| `GROQ_API_KEY` | Recommended | Free — [Groq Console](https://console.groq.com/keys) |
| `TAVILY_API_KEY` | Optional | Free tier — [Tavily](https://tavily.com) |
| `ANTHROPIC_API_KEY` | Optional | Paid fallback — [Anthropic Console](https://console.anthropic.com/settings/keys) |
| `TURSO_DATABASE_URL` | **Yes** | [Turso](https://turso.tech) database URL |
| `TURSO_AUTH_TOKEN` | **Yes** | Turso auth token |
| `NOTION_TOKEN` | Optional | Notion integration secret |
| `NOTION_DATABASE_ID` | Optional | Target Notion database ID |

Turso setup:

```bash
turso auth login
turso db create eec-leads
turso db show eec-leads --url
turso db tokens create eec-leads
```

The database schema is created automatically on first API call.

### Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

If you see stale build errors, run:

```bash
npm run dev:clean
```

## Usage

1. **Discovery** — Toggle *Find Suppliers* / *Find Buyers*, enter product criteria, click **Find & Verify**
2. Review 4 scored candidates; the top match is auto-verified in the background
3. **Save to Pipeline** — Persists leads (duplicate domain + mode is rejected)
4. **Generate outreach email** — Creates a tailored cold email from EEC
5. **Pipeline** — Filter leads, export CSV/XLSX, optionally push to Notion

Discovery results persist when navigating to Pipeline and back. Refreshing the Discovery page clears the session; Pipeline data stays in the database.

## API routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/discover` | POST | AI discovery of up to 4 candidates |
| `/api/verify` | POST | Website verification with search fallback |
| `/api/email` | POST | Generate outreach email |
| `/api/leads` | GET / POST / DELETE | List, save (dedup), delete leads |
| `/api/leads/notion-status` | GET | Check if Notion is configured |
| `/api/export/csv` | GET | Download CSV |
| `/api/export/xlsx` | GET | Download XLSX |
| `/api/export/notion` | POST | Push leads to Notion (501 if unconfigured) |

## Deploy to Vercel

1. Fork or clone this repo
2. Import at [vercel.com/new](https://vercel.com/new)
3. Add all environment variables from `.env.local.example`
4. Deploy

Turso is required in production — Vercel's ephemeral filesystem cannot persist SQLite locally.

## Security

- API keys are server-only (never exposed to the browser)
- `.env.local` is gitignored — never commit secrets
- All API routes return `{ error: string }` on failure

## License

Private portfolio / demo project for Elan Exports Consultancy.
