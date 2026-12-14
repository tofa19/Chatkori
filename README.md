# ChatKori

ChatKori is a work-in-progress chat application with a Next.js frontend, NestJS backend and PostgreSQL database. Registration, login, and one-to-one text messaging are implemented. Messages are stored in PostgreSQL and live updates use a connection to the backend.

## Local setup

Requirements: Node.js, pnpm and PostgreSQL. Create a PostgreSQL database, then copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and a long, random `JWT_SECRET`. The backend refuses to start if either is missing. Keep environment files private.

```sh
cd backend
pnpm install
pnpm db:generate
pnpm db:migrate:deploy
pnpm start:dev
```

In a second terminal:

```sh
cd frontend
pnpm install
pnpm dev
```

The frontend defaults to http://localhost:3000 and the API to http://localhost:4000; API documentation is at http://localhost:4000/api. Set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` if the API runs elsewhere, and `FRONTEND_URL` in `backend/.env` if the frontend origin differs.

## Checks

```sh
cd backend
pnpm build
pnpm lint
pnpm test -- --runInBand
pnpm test:e2e -- --runInBand
pnpm exec prisma validate
pnpm exec prisma migrate status
```

```sh
cd frontend
pnpm lint
pnpm build
```

Migration status and the existing end-to-end test require the configured database to be reachable. The end-to-end suite exercises registration, login, session verification, validation, and invalid tokens using a uniquely named temporary account that it removes afterward. The browser logout clears the locally stored token; issued tokens remain valid until expiry because server-side revocation is not implemented.

## One-to-one messaging

Create two accounts, sign in in separate browsers or private windows, and search for the other account by username. Select the person to send a request; the recipient can accept or decline it. A conversation starts when the recipient accepts. Existing conversations remain available. Both users need access to the same running backend and database.

The default settings use localhost, so this setup works on your own computer at no hosting cost. For people on other networks, you will need a reachable deployment or secure network connection; leaving your computer running alone does not provide public hosting. Live updates currently use in-memory events on one backend process. Messages survive restarts in PostgreSQL, and clients reload conversation state when they reconnect. Multiple backend instances would need shared event delivery.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for free-tier deployment steps and important limitations.
