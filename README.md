# ChatKori

**A welcoming space to stay connected, one conversation at a time.**

ChatKori is a full-stack chat application for finding people by username, connecting through requests, and sharing messages in private or group conversations. It is an evolving personal project built with Next.js, NestJS, and PostgreSQL.

### [Open ChatKori →](https://frontend-lake-three-25.vercel.app/)

## Get started

1. Open the [live site](https://frontend-lake-three-25.vercel.app/) and select **Join ChatKori** or **Get started**.
2. Create an account with a username, email address, and password. Usernames are unique without regard to capitalization.
3. On the Messages page, search for a person's username and select **Send request**.
4. Ask them to sign in and accept your request. Once accepted, open the conversation and start chatting.
5. To create a group, select the **+** beside Messages, give the group a name, and choose people you have already connected with.

You can test a conversation yourself by using two accounts in separate browsers or a private window. Messages are stored in the connected database and should appear again when you return.

## Features

- **Connections:** Find members by username and send, accept, or decline requests.
- **Messaging:** Chat one-to-one or in groups, reply to messages, search loaded messages, and copy text.
- **Reactions and emoji:** Choose quick reactions or browse the emoji picker; reactions appear for conversation members.
- **Groups:** Create groups from accepted contacts and manage members as a group admin.
- **Chat experience:** See unread counts, date separators, typing indicators, read receipts, and best-effort online status.
- **Personalization:** Choose a conversation color, switch light and dark themes, edit your profile, or change the background pattern.
- **Comfort and accessibility:** Filter conversations, use larger chat text or reduced motion, and return to drafts saved on your device.

Browser notifications require your permission and work while the chat tab is open; they are not background push notifications. Drafts and device appearance preferences are stored in your browser and do not sync to other devices.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | NestJS, TypeScript, Prisma, JWT authentication |
| Data | PostgreSQL |
| Live updates | Server-Sent Events from a single backend process |
| Deployment | Vercel, Render, and Neon |

## Run locally

### Prerequisites

- Node.js 20.9 or later, pnpm, and a running PostgreSQL server.
- A local PostgreSQL database for ChatKori.

### 1. Configure the backend

Copy `backend/.env.example` to `backend/.env`, then set the variables for your local environment:

```dotenv
DATABASE_URL=postgresql://postgres:password@localhost:5432/chatkori_dev
JWT_SECRET=replace-with-a-long-random-secret
PORT=4000
FRONTEND_URL=http://localhost:3000
```

Replace the example database credentials and secret with your own. Generate a secret in a private terminal with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Keep `.env` files private and never commit real credentials. The backend requires `DATABASE_URL` and `JWT_SECRET` to start.

### 2. Install dependencies and prepare the database

From the project root, run:

```sh
cd backend
pnpm install
pnpm db:generate
pnpm db:migrate:deploy
cd ../frontend
pnpm install
cd ..
```

`pnpm db:migrate:deploy` applies migrations to the database specified by `DATABASE_URL`. Check the connection before running it. Existing username collisions that differ only in capitalization or surrounding spaces must be resolved before the username uniqueness migration can apply.

### 3. Start the app

With PostgreSQL running, start both development servers from the project root:

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The backend runs at [http://localhost:4000](http://localhost:4000), with API documentation at [http://localhost:4000/api](http://localhost:4000/api). Press **Ctrl+C** to stop both servers.

The frontend defaults to the local backend. If your API is hosted elsewhere, set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` to its base URL. Set `FRONTEND_URL` in `backend/.env` to the exact frontend origin if it differs from `http://localhost:3000`.

## Testing

Run the following from the project root:

```sh
cd frontend
pnpm lint
pnpm build
cd ../backend
pnpm build
pnpm test --runInBand
pnpm test:e2e --runInBand
```

The end-to-end tests create and remove test records in the database specified by `DATABASE_URL`. Use a dedicated test database; do not run them against production data.

## Deployment and availability

See [the deployment guide](docs/DEPLOYMENT.md) for the Vercel, Render, and Neon setup, including environment variables and migration commands. Frontend and backend changes must both be deployed when a feature changes both parts of the app.

On a free hosting plan, the backend may take time to wake after inactivity. If ChatKori is slow to connect, wait a little and try again. Hosting providers' free-tier limits and availability can change.

## Project status and privacy

ChatKori is a work in progress intended for small personal tests. Messages are stored in the database and are not end-to-end encrypted. Server-side token revocation, account recovery, rate limiting, and abuse controls are not yet implemented. Logging out removes the locally stored token; an issued token remains valid until it expires. Avoid sharing sensitive information.

Live events are currently held in memory by one backend process. Running multiple backend instances requires shared event delivery.
