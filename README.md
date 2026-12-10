# Doylestown Auto Content Engine

One Next.js screen. Type a repair topic, generate a Dan Kennedy-style blog post for Audi and Porsche owners in Doylestown, and save it to WordPress as a draft.

This repository used to be a Mintlify docs starter. That site is gone. The app lives in `app/`.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. `npm run build` then `npm start` runs the production server.

## Environment

Copy `.env.example`. It lists names only. Never commit `.env.local` or any real key, token, or password.

| Name | Required | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | Yes | OpenAI API key used to draft the post |
| `OPENAI_MODEL` | No | Model id. Defaults to `gpt-6.2-sol`. The old `gpt-4-turbo-preview` id is shut down |
| `WORDPRESS_URL` | Yes, to save | Site origin. The public shop site `https://doylestownautoshop.com` exposes `POST /wp-json/wp/v2/posts` |
| `WORDPRESS_USERNAME` | Yes, to save | WordPress user login that owns the application password |
| `WORDPRESS_APP_PASSWORD` | Yes, to save | WordPress Application Password (Users → Profile). Not the account password |
| `SHOP_LABOR_RATE` | No | Shop hourly rate text. Used only when `DEALER_LABOR_RATE` is set too |
| `DEALER_LABOR_RATE` | No | Dealer comparison rate text |
| `SHOP_PHONE` | No | Call-to-action phone. Defaults to the number published on the shop site |

Posts are created with `status: "draft"`.

## Labor rates

An older handler told the model the shop rate was $204/hr and the dealer rate was $300/hr. Those figures are not on the current shop homepage, and other pages on the site disagree with each other. The generator does not state a dollar labor rate unless both `SHOP_LABOR_RATE` and `DEALER_LABOR_RATE` are set. Put the current figures in `.env.local` when you have them. Do not put them in git.

The call-to-action phone and the Harvey Avenue address are the ones published on the shop site.

## API

`POST /api/generate` with JSON `{ "topic": "Audi Q5 Timing Chain" }`.

Success (`200`) is only when OpenAI returned a draft **and** WordPress accepted it as a draft:

```json
{ "ok": true, "message": "...", "draft": { "title": "...", "content": "..." }, "wordpress": { "id": 1, "status": "draft", "link": "..." } }
```

Any other outcome is `ok: false` with an `error` string. If OpenAI succeeded and WordPress did not, the body still includes `draft`. The screen treats a response as success only when the HTTP status is OK and `ok` is `true`. A JSON `message` by itself is not success.

## Build policy

`next.config.js` still ignores TypeScript and ESLint errors during `next build`. `tsconfig.json` still has `"strict": false`. Those settings were left as they were.

Next.js is pinned to 14.2.35, the patched 14.x release for the December 2025 App Router advisories. `vercel.json` sets the framework to Next.js. This project was created as a Mintlify site, and every Git deployment has failed since the first `package.json`.
