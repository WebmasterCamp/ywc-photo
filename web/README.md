This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Cloudflare Workers

Runs on Workers via [OpenNext](https://opennext.js.org/cloudflare). Wrangler needs Node >= 22.19 (`nvm use`).

One-time setup:

```bash
npx wrangler login
# Supabase → Connect → "Session pooler" (port 5432). Caching off so names/claims show up immediately.
npx wrangler hyperdrive create ywc-photo-db --caching-disabled --connection-string="postgresql://postgres.<ref>:<password>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres"
# put the returned id into wrangler.jsonc → hyperdrive[0].id
npx wrangler secret put ADMIN_PASSWORD
```

The custom domain (`routes` in `wrangler.jsonc`) needs the `ywc.in.th` zone in the same Cloudflare account (Young Webmaster Camp).

```bash
npm run preview   # build + run the Worker locally (Images binding runs in local mode: no crop)
npm run deploy    # build + deploy
npm run cf-typegen  # after changing bindings in wrangler.jsonc
```
