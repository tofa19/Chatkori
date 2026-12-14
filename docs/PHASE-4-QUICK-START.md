# Phase 4: Authentication - Quick Start Guide

## 🚀 Start Backend Immediately

```bash
cd backend
pnpm start:dev
```

Server runs at: `http://localhost:4000`
Swagger API docs: `http://localhost:4000/api`

## 📝 Test Endpoints

### First Time? Follow These Exact Steps

#### Step 1: Register a User
```bash
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "alice01",
    "email": "alice01@example.com",
    "password": "MySecurePassword123"
  }'
```

**You should see:**
```json
{
  "id": "clvp...",
  "username": "alice01",
  "email": "alice01@example.com",
  "avatar": null,
  "bio": null,
  "isOnline": false,
  "createdAt": "2026-07-21T14:00:00Z",
  "accessToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

#### Step 2: Copy the accessToken

From the response above, copy the `accessToken` value (starts with `eyJ...`)

#### Step 3: Try Login
```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice01@example.com",
    "password": "MySecurePassword123"
  }'
```

**Should return new token (same format)**

#### Step 4: Test Wrong Password (Should Fail)
```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice01@example.com",
    "password": "WrongPassword"
  }'
```

**Should see:** 
```json
{
  "statusCode": 401,
  "message": "Unauthorized"
}
```

## 🔍 Verify in Database

Check that password is hashed and never plaintext:

```bash
pnpm db:studio
```

Opens browser at `http://localhost:5555`
- Click on `users` table
- You should see `alice01`
- Password looks like: `$2b$10$LQX...` (NOT plaintext!)

## 🛠️ If Something Fails

### Error: "Cannot connect to database"
```bash
# Make sure PostgreSQL is running and database exists
pnpm db:migrate:dev --name init
pnpm start:dev
```

### Error: "Module not found"
```bash
# Reinstall dependencies
cd backend
pnpm install
pnpm start:dev
```

### Error: EADDRINUSE (Port 4000 in use)
```bash
# Change port in .env or kill process
lsof -i :4000
kill -9 <PID>
```

## 📚 What You Can Do Now

### Build a Protected Endpoint

Add this to `app.controller.ts`:

```typescript
import { UseGuards, Get } from '@nestjs/common';
import { JwtAuthGuard } from './auth/guard/jwt-auth.guard';
import { CurrentUser } from './auth/decorator/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Get('me')
getCurrentUser(@CurrentUser() user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt
  };
}
```

### Test It with Your Token
```bash
TOKEN="eyJhbGciOiJIUzI1NiIs..."  # Your token from login

curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:4000/me
```

**Should return your user info**

## 📊 Architecture You Built

```
┌─────────────────────────────────────┐
│  Client (Browser/cURL)              │
└──────────────┬──────────────────────┘
               │
               ├─ POST /auth/register────────┐
               ├─ POST /auth/login───────────┤
               └─ GET /protected (w/ token)──┤
                                             ▼
                                    ┌────────────────────┐
                                    │   AuthController   │
                                    └──────────┬─────────┘
                                               │
                        ┌──────────────────────┼──────────────────────┐
                        ▼                      ▼                      ▼
                   ┌─────────────┐    ┌──────────────┐    ┌──────────────┐
                   │AuthService  │    │JwtAuthGuard  │    │CurrentUser   │
                   ├─────────────┤    ├──────────────┤    │Decorator     │
                   │ register()  │    │ canActivate()│    ├──────────────┤
                   │ login()     │    │ validates    │    │ Extracts user│
                   │ validate()  │    │ JWT token    │    │ from request │
                   └────┬────────┘    └──────────────┘    └──────────────┘
                        │
                        ▼
                   ┌──────────────┐
                   │ PrismaService│
                   ├──────────────┤
                   │ user.create()│
                   │ user.findOne │
                   └────┬─────────┘
                        │
                        ▼
                   ┌──────────────┐
                   │ PostgreSQL   │
                   │   Database   │
                   └──────────────┘
```

## 🔐 Security Verified

- ✅ Passwords are bcrypt hashed (10 rounds)
- ✅ JWT tokens expire after 7 days
- ✅ Tokens extracted from Authorization header
- ✅ Routes protected with guards
- ✅ Input validated (email format, password length)
- ✅ No plaintext data in responses

## 🎯 Next: Build Services

Now you can create other services and modules:

```bash
# Generate a new service
nest generate service conversations
nest generate controller conversations
```

Then use authentication:
```typescript
@UseGuards(JwtAuthGuard)
@Post('conversations')
create(
  @CurrentUser() user,
  @Body() dto
) {
  // user.id is automatically extracted from JWT
}
```

## 📖 Full Documentation

- **[PHASE-4-COMPLETE.md](./PHASE-4-COMPLETE.md)** - Overview
- **[PHASE-4-AUTHENTICATION.md](./PHASE-4-AUTHENTICATION.md)** - Complete reference
- **[PHASE-4-TESTING.md](./PHASE-4-TESTING.md)** - All test cases
- **[PHASE-4-FLOWS.md](./PHASE-4-FLOWS.md)** - Architecture diagrams

## 🚨 Common Mistakes to Avoid

❌ **Don't:** Send password in response
✅ **Do:** Exclude password in serialization

❌ **Don't:** Use `any` for User type
✅ **Do:** Create UserEntity type

❌ **Don't:** Store JWT secret in code
✅ **Do:** Use environment variables

❌ **Don't:** Never expire tokens
✅ **Do:** Set expiration (7 days here)

## ⚡ Performance Tips

- JWT is stateless - no database lookup for every request
- Bcrypt hashing is slow intentionally (security)
- Use Redis for tokens if you need revocation

## 🎓 Knowledge Check

After this phase, you should know:

- [ ] What JWT contains and how it works
- [ ] How bcrypt hashes passwords
- [ ] How Passport strategies work
- [ ] What guards and decorators do
- [ ] How to protect routes
- [ ] How to validate input with DTOs
- [ ] How to handle authentication errors

If unsure about any, check the documentation files above.

---

## 🚀 You're Ready!

Everything works out of the box. If you get:

```
HTTP 201 Created (Register)
HTTP 200 OK (Login)
HTTP 200 OK (Protected Route with token)
HTTP 401 Unauthorized (Protected Route without token)
```

✅ **Phase 4 is working perfectly!**

Next: Phase 5 - Frontend Integration 🎨

