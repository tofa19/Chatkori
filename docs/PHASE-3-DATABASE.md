# Phase 3: Database & Prisma

## Overview
Phase 3 sets up PostgreSQL and Prisma ORM to manage the database for the ChatKori application. This phase establishes the foundation for all database operations.

## What Was Set Up

### 1. **Prisma Installed**
- Prisma Client (ORM for database access)
- Prisma CLI (for migrations and database management)
- PostgreSQL Adapter (@prisma/adapter-pg)

### 2. **Database Schema Created** (`prisma/schema.prisma`)
The schema includes all models from your project bible:
- **User** - User accounts and profiles
- **Conversation** - DMs and group chats
- **Participant** - User membership in conversations
- **Message** - Chat messages
- **Attachment** - Files attached to messages
- **Reaction** - Emoji reactions to messages

### 3. **Prisma Service for NestJS** (`src/prisma/`)
- `prisma.service.ts` - Manages database connection lifecycle
- `prisma.module.ts` - Exports PrismaService for dependency injection

### 4. **NPM Scripts Added**
- `pnpm db:migrate:dev` - Run migrations during development
- `pnpm db:migrate:deploy` - Deploy migrations to production
- `pnpm db:generate` - Regenerate Prisma Client
- `pnpm db:studio` - Open Prisma Studio to view/edit data
- `pnpm db:reset` - Reset database (development only!)

## Prerequisites: Local PostgreSQL Setup

### Windows
1. Download PostgreSQL 15+ from https://www.postgresql.org/download/windows/
2. Run the installer
3. During installation:
   - Set password for `postgres` user (remember this!)
   - Keep port as 5432 (default)
   - Choose pgAdmin as additional component (helpful for management)

### macOS
```bash
brew install postgresql@15
brew services start postgresql@15
```

### Linux (Ubuntu)
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
```

## Configuration

### Update `.env` File
After installing PostgreSQL locally, update `backend/.env` with your credentials:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/chatkori_dev"
JWT_SECRET="your-super-secret-dev-key-change-this-in-production"
FRONTEND_URL="http://localhost:3000"
PORT=4000
```

Replace `YOUR_PASSWORD` with the password you set during PostgreSQL installation.

### Create Database
```bash
# Connect to PostgreSQL as admin
psql -U postgres

# Create the development database
CREATE DATABASE chatkori_dev;

# Exit psql
\q
```

## Running Migrations

### First Migration (Create Tables)
```bash
cd backend
pnpm db:migrate:dev --name init
```

This command will:
1. Create the initial migration file in `prisma/migrations/`
2. Create all tables in your database
3. Generate Prisma Client

### View Migration Files
All migrations are stored in `prisma/migrations/` with timestamps:
```
prisma/migrations/
├── migration_lock.toml
└── 20260721000000_init/
    └── migration.sql
```

## Using Prisma Studio

Prisma Studio is a visual tool to view and edit your database:

```bash
pnpm db:studio
```

This opens a browser window at `http://localhost:5555` where you can:
- View all tables and records
- Add/edit/delete data
- Inspect relationships
- Test queries

## Integrating with NestJS

The Prisma module is ready to use. In any service, inject `PrismaService`:

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.user.findMany();
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async create(data) {
    return this.prisma.user.create({
      data,
    });
  }
}
```

## Database Schema Reference

### User
```
id (String) - Primary key
username (String) - Unique username
email (String) - Unique email
password (String) - Hashed password
avatar (String?) - URL to avatar image
bio (String?) - User bio
lastSeen (DateTime) - Last active time
isOnline (Boolean) - Current online status
createdAt (DateTime) - Account creation
updatedAt (DateTime) - Last update
```

### Conversation
```
id (String) - Primary key
type (String) - "direct" or "group"
name (String?) - Group name
image (String?) - Group image
createdAt (DateTime) - Creation time
```

### Participant
```
id (String) - Primary key
conversationId (String) - Foreign key to Conversation
userId (String) - Foreign key to User
role (String) - "member" or "admin"
joinedAt (DateTime) - When user joined
```

### Message
```
id (String) - Primary key
conversationId (String) - Foreign key to Conversation
senderId (String) - Foreign key to User
content (String) - Message text
messageType (String) - "text", "image", "video", etc.
edited (Boolean) - Was message edited?
createdAt (DateTime) - Sent time
updatedAt (DateTime) - Last edit time
```

### Attachment
```
id (String) - Primary key
messageId (String) - Foreign key to Message
url (String) - File URL (Cloudinary)
fileName (String) - Original filename  
mimeType (String) - Content type
size (Int) - File size in bytes
```

### Reaction
```
id (String) - Primary key
messageId (String) - Foreign key to Message
userId (String) - Foreign key to User
emoji (String) - Emoji character
```

## Common Prisma Commands

```bash
# Generate Prisma Client after schema changes
pnpm db:generate

# Create a new migration
pnpm db:migrate:dev --name add_feature_name

# Deploy migrations (production)
pnpm db:migrate:deploy

# Check migration status
npx prisma migrate status

# View database in GUI
pnpm db:studio

# Reset database (WARNING: deletes all data)
pnpm db:reset

# Format schema file
npx prisma format
```

## Useful Prisma Patterns

### Fetch with Relations
```typescript
const conversation = await this.prisma.conversation.findUnique({
  where: { id: conversationId },
  include: {
    participants: true,
    messages: {
      include: {
        sender: true,
        attachments: true,
        reactions: true,
      },
    },
  },
});
```

### Filter and Paginate
```typescript
const messages = await this.prisma.message.findMany({
  where: {
    conversationId: conversationId,
  },
  include: {
    sender: true,
  },
  orderBy: {
    createdAt: 'desc',
  },
  take: 20,
  skip: 0,
});
```

### Transaction
```typescript
await this.prisma.$transaction([
  this.prisma.message.create({
    data: {
      conversationId,
      senderId,
      content,
    },
  }),
  this.prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  }),
]);
```

## Troubleshooting

### Database Connection Error
- Ensure PostgreSQL is running
- Check `.env` DATABASE_URL is correct
- Verify database name exists
- Confirm username/password

### Migration Conflicts
```bash
# Fix by resetting (development only)
pnpm db:reset
```

### Prisma Client Out of Sync
```bash
# Regenerate the client
pnpm db:generate
```

## Next Steps

Now that Phase 3 is complete:

1. **Verify**: Ensure `pnpm db:studio` opens successfully and shows all tables
2. **Learn**: Familiarize yourself with Prisma query patterns in `src/common/`
3. **Phase 4**: Start building authentication endpoints (register, login, JWT)
4. **Documentation**: Each feature should document its Prisma operations

## Resources

- [Prisma Documentation](https://www.prisma.io/docs/)
- [Prisma Best Practices](https://www.prisma.io/docs/guides/framework/apollo)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)

## Definition of Done

Phase 3 is complete when:

- ✅ PostgreSQL is running locally
- ✅ `.env` has valid DATABASE_URL
- ✅ `pnpm db:migrate:dev --name init` completes successfully
- ✅ `pnpm db:studio` opens and shows all 6 tables
- ✅ PrismaService is injectable in NestJS
- ✅ You understand the database schema
- ✅ You can write basic Prisma queries
