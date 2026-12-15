# ChatKori backend

The ChatKori backend is a NestJS API using Prisma and PostgreSQL. See the [project README](../README.md) for setup and the [deployment guide](../docs/DEPLOYMENT.md) for hosting instructions.

Configure `DATABASE_URL` and `JWT_SECRET` in `.env`, install dependencies, generate the Prisma client, and apply migrations before starting the server. The API runs on port 4000 by default, with Swagger documentation at [http://localhost:4000/api](http://localhost:4000/api).
