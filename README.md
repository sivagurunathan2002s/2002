# Amuthan Cattle Feeds — Enterprise Dashboard

A Next.js + Postgres (Neon) point-of-sale, warehouse, analytics, and CRM dashboard for a cattle feed business.

## Project structure

```
.
├── lib/
│   └── db.js                      # Neon Postgres client + table auto-creation
├── pages/
│   ├── index.js                   # Main dashboard UI (Billing / Warehouse / Analytics / CRM)
│   └── api/
│       ├── products.js            # GET list / POST create product
│       ├── products/[id].js       # PATCH restock / DELETE product
│       ├── checkout.js            # POST — creates order + sends SMS receipt
│       ├── order/[id].js          # GET single order detail (for invoices)
│       ├── analytics.js           # GET sales report (all-time or single day)
│       ├── crm.js                 # GET order history for a phone number
│       ├── crm-monthly.js         # GET month-by-month spend breakdown
│       ├── customer-lookup.js     # GET — auto-fill customer name from phone
│       └── send-sms.js            # POST — standalone SMS sender (textbelt)
├── public/
│   └── videos/
│       └── cow-background.mp4     # Background video used on the dashboard
├── next.config.js
├── package.json
└── .env.example
```

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure your database**
   Copy `.env.example` to `.env.local` and set `DATABASE_URL` to a Postgres/Neon connection string:
   ```bash
   cp .env.example .env.local
   ```
   Tables are created automatically on first request to `/api/products` (see `initDB()` in `lib/db.js`).

3. **(Optional) SMS**
   The app sends an SMS receipt on checkout via [textbelt.com](https://textbelt.com). It works out of the box with the shared `textbelt` test key (1 free message/day). For production use, get a paid key and set `TEXTBELT_API_KEY` in `.env.local`.

4. **Run locally**
   ```bash
   npm run dev
   ```
   Visit http://localhost:3000

5. **Deploy**
   Works out of the box on Vercel — just add `DATABASE_URL` (and optionally `TEXTBELT_API_KEY`) as Environment Variables in your Vercel project settings.

## Notes on the UI

- The background video sits at 40% opacity behind a colorful teal/blue/purple-tinted overlay (no flat black/gray panels).
- Cards tilt toward your cursor, buttons burst with sparkles on click, and a colorful glow follows your mouse — all pure CSS/JS, no extra dependencies.
- To swap the background video, replace `public/videos/cow-background.mp4` and keep the same filename, or update the `<source src="...">` path in `pages/index.js`.
