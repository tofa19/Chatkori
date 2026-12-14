# Deploy ChatKori for a small personal test

This setup uses Vercel for the frontend, Render for a single backend instance, and Neon for PostgreSQL. Accounts created in your local database will not automatically appear in the online database. Never commit or paste real credentials into the repository or chat.

## Before deploying

- Push the tested source code, including the Prisma migrations and both lockfiles, to a GitHub repository you control. Do not include `.env` files or local database files.
- Create or sign in to Vercel, Render, and Neon. Choose free plans where offered. Check their current limits and whether they require payment information. Vercel Hobby is for personal, non-commercial use.
- This app is suitable for a small trusted test, not a security-hardened public service: rate limiting, account recovery, abuse controls, server-side token revocation, and end-to-end encryption are not yet implemented. Messages are stored in the database and accessible to the operator. Use test data and do not share sensitive information.

## 1. Create a database in Neon

Create a project and copy its **direct** PostgreSQL connection string, including `sslmode=require`. Keep it private. This low-volume setup uses the same direct URL for migrations and the app. The cloud database starts empty; it does not copy local accounts or messages.

## 2. Deploy the backend on Render

Create a Web Service connected to the GitHub repository, with these settings:

- Root directory: `backend`
- Runtime: Node
- Instance type: Free
- Build command: `pnpm install --frozen-lockfile --prod=false && pnpm exec prisma generate && pnpm build`
- Start command: `pnpm exec prisma migrate deploy && pnpm start:prod`
- Environment variables:
  - `NODE_VERSION`: `22.16.0`
  - `DATABASE_URL`: the Neon **direct** connection string.
  - `JWT_SECRET`: a new, long random secret. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` in a private terminal; do not share it.
  - `FRONTEND_URL`: the exact Vercel production URL, without a trailing slash. You can add it after creating the frontend and then redeploy the backend.

Let Render provide `PORT`. Keep the backend to one instance: live updates currently use in-memory events and do not communicate across instances. The start command applies migrations to the configured database, so double-check the URL points to the intended new cloud database before deploying.

## 3. Deploy the frontend on Vercel

Import the same repository as a new project. Set the root directory to `frontend`, choose the Next.js framework, and add `NEXT_PUBLIC_API_URL` with the Render HTTPS URL (for example, `https://your-service.onrender.com`, without a trailing slash). This value is public by design; never put a secret in a `NEXT_PUBLIC_` variable. Deploy, then set `FRONTEND_URL` on Render to the exact Vercel URL and redeploy the backend. Redeploy the frontend after changing `NEXT_PUBLIC_API_URL`, because Next.js embeds it at build time.

## 4. Verify together

1. Open the Vercel URL in two separate browsers or private windows and register a different account in each.
2. Search for the other username. Select it to send a member request.
3. In the other account, choose **Accept**. Open the resulting conversation and exchange messages in both directions.
4. Reload both pages and verify that the messages remain.

Render free services can sleep after inactivity, so the first connection may take time. Free tiers have usage limits and may change; verify the current provider terms and usage before relying on them. The public site, backend, database, DNS/TLS, and real-time delivery cannot be verified until accounts are connected and the actual deployment is created.
