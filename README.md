# Zomato Lite

A tiny, complete restaurant review app for **Ludhiana Burrito** — Indian, Sector 32.

**Live:** [zomato-lite-phi-ten.vercel.app](https://zomato-lite-phi-ten.vercel.app)

Two screens, two APIs, two database tables, and one live URL. The point is not the size of the app; it is where each piece of logic lives.

## The idea in one sentence

**Store facts, compute answers.** The database stores each review. It never stores the average rating, the review count, or the latest review — the backend calculates those fresh on every request.

## What it does

- **`/restaurant/1`** — the restaurant page. Shows the name, cuisine and area, a large average rating, the review count, the latest review highlighted on its own, older reviews below it, and a link to write a review.
- **`/review/1`** — the review form. A 1–5 star picker, a comment box, and a Submit button that stays disabled until both are valid. A successful submission redirects to the restaurant page.
- **`/`** — redirects to `/restaurant/1`.
- **`POST /api/reviews`** — validates and saves a review.
- **`GET /api/restaurants/[id]`** — returns the restaurant page data with freshly computed rating information.

There is no login, editing, deleting, photo upload, search, listing page, chart, ORM, or client state library. Those are deliberate omissions.

## Stack

- Next.js 15 (App Router) with React 19 and TypeScript
- Tailwind CSS v4
- Neon Postgres through `@neondatabase/serverless`
- Raw SQL only — no Prisma, Drizzle, or any other ORM
- Deployed on Vercel

## How the pieces fit

| Layer | Where it lives | What it does |
| --- | --- | --- |
| Frontend | `app/restaurant/[id]/page.tsx`, `app/review/[restaurantId]/page.tsx` | Displays data and collects input. Does no rating maths. |
| Backend | `app/api/reviews/route.ts`, `app/api/restaurants/[id]/route.ts` | Validates input, enforces business rules, computes averages, counts and ordering. |
| Database | `db/schema.sql`, `db/index.ts` | Stores the two tables of facts in Neon Postgres. |
| Config | `.env.local`, `.env.example`, `next.config.ts`, `package.json` | Connects the app to its database and defines how it runs. |
| Deployment | GitHub + Vercel | Takes a push to `main` and builds it into a public URL. |

## Database

Two tables:

```sql
CREATE TABLE restaurants (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL,
  cuisine   TEXT NOT NULL,
  area      TEXT NOT NULL
);

CREATE TABLE reviews (
  id            SERIAL PRIMARY KEY,
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
  rating        INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

Seed data: one restaurant (`Ludhiana Burrito`, `Indian`, `Sector 32`) and three reviews dated 8, 6, and 2 days ago.

### What is intentionally missing

There is **no `average_rating` column** and **no `latest_review` column**.

- A fact is “Priya gave 4 stars on 14 August.” That is stored forever.
- An average is a result: add the ratings up and divide by the count at the moment somebody asks.
- Storing `average_rating` would mean updating it on every insert. The first time an update is missed, the app lies.
- Storing `latest_review` would duplicate a fact that already has a timestamp.

The backend runs the calculations on every `GET /api/restaurants/[id]`:

```sql
AVG(rating)   -- average rating, rounded to one decimal in the API
COUNT(*)      -- total reviews
ORDER BY created_at DESC, id DESC   -- newest first; the first row is the latest review
```

The `id DESC` tie-breaker makes the order deterministic if two reviews have the same timestamp.

## API contract

### `POST /api/reviews`

Request body:

```json
{ "restaurantId": 1, "rating": 4, "comment": "Good, but slow service" }
```

Validation runs in this order. The first failure returns HTTP `400` with `{ "error": "<plain-English reason>" }`:

1. `rating` is a whole number from 1 to 5.
2. `comment` is a non-empty string after trimming whitespace.
3. `restaurantId` refers to a restaurant that exists (checked with a database lookup).

On success, inserts exactly one row and returns HTTP `201`:

```json
{ "success": true, "reviewId": 104 }
```

The backend re-checks everything even though the form already limits input. Frontend validation is kindness; backend validation is security, because anyone can call the API directly.

### `GET /api/restaurants/[id]`

Returns HTTP `404` with `{ "error": "Restaurant not found." }` when the restaurant does not exist.

Otherwise returns HTTP `200` with exactly this shape:

```json
{
  "name": "Ludhiana Burrito",
  "cuisine": "Indian",
  "area": "Sector 32",
  "averageRating": 4.3,
  "totalReviews": 3,
  "latestReview": {
    "id": 3,
    "rating": 4,
    "comment": "Solid. Would repeat.",
    "createdAt": "2026-12-25T10:15:31.668Z"
  },
  "reviews": [
    { "id": 2, "rating": 4, "comment": "Good, but slow service", "createdAt": "2026-12-21T10:15:31.427Z" },
    { "id": 1, "rating": 5, "comment": "Paneer burrito is unreal", "createdAt": "2026-12-19T10:15:31.181Z" }
  ]
}
```

- `averageRating` is computed by `AVG(rating)` and rounded to one decimal place in the backend.
- `totalReviews` is computed by `COUNT(*)`.
- `latestReview` is the newest review by `created_at` (then `id`).
- `reviews` contains every review **except** the latest one, newest first. The latest review is not printed twice.
- With no reviews: `averageRating` is `null`, `totalReviews` is `0`, `latestReview` is `null`, and `reviews` is `[]`. That is a deliberate decision: “no ratings yet” is different from “rated zero stars,” and the screen has an honest empty state for it.

## Run it locally

You need Node 20 or newer.

```bash
npm install
```

Create `.env.local` with your Neon connection string:

```env
DATABASE_URL=postgresql://user:password@your-neon-host/neondb?sslmode=require
```

Create the tables and seed the sample data:

```bash
npm run db:setup
```

> `db:setup` drops and recreates `reviews` and `restaurants`, then inserts the one restaurant and its three seed reviews. Run it again whenever you want a clean demo database.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). “Localhost” only exists on your own machine; nobody else can reach it until the app is deployed.

### Test the API without a browser

```bash
curl http://localhost:3000/api/restaurants/1
curl http://localhost:3000/api/restaurants/999

curl -X POST http://localhost:3000/api/reviews \
  -H "Content-Type: application/json" \
  -d '{"restaurantId":1,"rating":5,"comment":"Great"}'

curl -X POST http://localhost:3000/api/reviews \
  -H "Content-Type: application/json" \
  -d '{"restaurantId":1,"rating":500,"comment":"Great"}'
```

The valid review returns `201`; the `rating: 500` request returns `400` with a plain-English error.

On Windows PowerShell, use `curl.exe` and put each JSON body in a file with `-d "@body.json"` if quote handling gets in the way.

## Design notes

- Off-white paper background, near-black ink, one warm terracotta accent, no gradients or shadows.
- One centred column capped at 560px, mobile-first.
- Instrument Serif for display type and DM Sans for UI text, loaded through `next/font`.
- The restaurant page fetches `GET /api/restaurants/[id]` and prints what it receives. The line that prints the average is:

  ```tsx
  const averageToPrint = data.averageRating === null ? "\u2014" : data.averageRating;
  ```

  There is no addition, division, sorting, or average calculation anywhere in the page. Formatting dates for display is the only transformation.
- The selected star picker is mirrored in `aria-checked`; the backend is still the source of truth.
- A `400` from `POST /api/reviews` is shown using the backend’s own `error` text, never a substitute message.

## Deploying

1. Push this repository to GitHub.
2. Import the repository into Vercel as a Next.js project.
3. In Vercel → Project → Settings → Environment Variables, add `DATABASE_URL` with the same value as `.env.local`.
4. Deploy.

The deployed project is connected to `srajput26apr-wq/Zomato_-lite`, tracks the `main` branch, and deploys automatically when commits are pushed. `DATABASE_URL` is stored in Vercel as a sensitive environment variable for Production and Preview.

If `DATABASE_URL` is missing in Vercel, the build can still succeed, but API requests return `500` and the screens cannot load the restaurant. That is expected: the secret exists on your laptop, not on the server, until you add it to the project settings.

`.env.local` is listed in `.gitignore` and must never be committed. Environment files are how secrets stay on machines rather than in the public history of a repository.
