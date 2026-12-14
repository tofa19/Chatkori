# ChatKori

ChatKori is a work-in-progress chat application with a Next.js frontend, NestJS backend and PostgreSQL database. Registration, member requests, one-to-one and group text messaging are implemented. Messages are stored in PostgreSQL and live updates use a connection to the backend. Groups can include accepted contacts, with an admin who can add or remove members.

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

To start both development servers with one command after setup, run this from the project root:

```sh
npm run dev
```

Press Ctrl+C to stop them. PostgreSQL must already be running. Stop any existing frontend or backend processes before starting another copy.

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

## Chat features

Open an existing chat to reply, react, search its messages, pin it, choose your own color, or save a message as a shared moment. A shared moment is visible to every conversation member; choosing a new one replaces the previous one. Use the plus button beside Messages to create a group from your accepted contacts. The group admin can add or remove members, and leaving as the only admin transfers that role to another member. The last member cannot leave.

Online and typing indicators use the active live connection and are best-effort. Browser notifications require permission and work while the chat page is open; they are not background push notifications. Conversation search currently searches loaded messages.

New database migrations must be applied before starting the updated backend. Render's documented start command runs `prisma migrate deploy`; local developers can run `pnpm db:migrate:deploy` in `backend` and then `pnpm db:generate`. Keep a private database backup before deploying schema changes.
