# Phase 4: Authentication

## Overview
Phase 4 implements JWT-based authentication with registration and login endpoints. This is the foundation for user identity management throughout the application.

## Architecture

### Components Created

#### 1. **DTOs** (`src/auth/dto/index.ts`)
- `RegisterDto` - Register validation
  - `username` (3-30 chars, unique)
  - `email` (valid email, unique)
  - `password` (min 8 chars)
- `LoginDto` - Login validation
  - `email` (valid email)
  - `password` (string)
- `AuthResponseDto` - Response with user + token

#### 2. **Auth Service** (`src/auth/auth.service.ts`)
Business logic for authentication:
- `register()` - Create new user with hashed password
- `login()` - Verify credentials and issue JWT
- `validateUser()` - Used by JWT strategy to fetch user

#### 3. **Auth Controller** (`src/auth/auth.controller.ts`)
REST endpoints with Swagger docs:
- `POST /auth/register` - Create new account
- `POST /auth/login` - Get access token

#### 4. **JWT Strategy** (`src/auth/strategy/jwt.strategy.ts`)
Passport strategy that:
- Extracts JWT from Authorization header
- Validates token signature
- Calls `validateUser()` to fetch user data
- Attaches user to request object

#### 5. **JWT Guard** (`src/auth/guard/jwt-auth.guard.ts`)
Reusable guard to protect routes requiring authentication

#### 6. **CurrentUser Decorator** (`src/auth/decorator/current-user.decorator.ts`)
Extracts authenticated user from request in controllers

#### 7. **Auth Module** (`src/auth/auth.module.ts`)
Wires everything together with:
- JWT module configured with secret and 7-day expiration
- Passport module for strategies
- Exports for other modules

## API Endpoints

### Register
```
POST /auth/register
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "SecurePassword123"
}

Response 201:
{
  "id": "cuid-123...",
  "username": "john_doe",
  "email": "john@example.com",
  "avatar": null,
  "bio": null,
  "isOnline": false,
  "createdAt": "2026-07-21T10:00:00Z",
  "accessToken": "eyJhbGc..."
}

Response 409 Conflict:
{
  "message": "Email or username already taken",
  "statusCode": 409
}
```

### Login
```
POST /auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePassword123"
}

Response 200:
{
  "id": "cuid-123...",
  "username": "john_doe",
  "email": "john@example.com",
  "avatar": null,
  "bio": null,
  "isOnline": false,
  "createdAt": "2026-07-21T10:00:00Z",
  "accessToken": "eyJhbGc..."
}

Response 401 Unauthorized:
{
  "message": "Invalid credentials",
  "statusCode": 401
}
```

## Using Protected Routes

### 1. Apply Guard to Controller Method
```typescript
import { UseGuards, Get } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guard/jwt-auth.guard';
import { CurrentUser } from '../auth/decorator/current-user.decorator';

@Get('profile')
@UseGuards(JwtAuthGuard)
getProfile(@CurrentUser() user) {
  return user; // Returns authenticated user object
}
```

### 2. Send Token in API Requests
```bash
# Use Authorization header with Bearer scheme
curl -H "Authorization: Bearer eyJhbGc..." http://localhost:4000/profile
```

### 3. In Frontend (Example)
```typescript
// Store token after login
const { accessToken } = await loginResponse.json();
localStorage.setItem('accessToken', accessToken);

// Send with every request
const response = await fetch('/profile', {
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
  }
});
```

## Testing Authentication

### 1. Register a User
```bash
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "password": "TestPassword123"
  }'
```

### 2. Copy the accessToken from response

### 3. Test Protected Route
```bash
curl http://localhost:4000/profile \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

### 4. Try Login
```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123"
  }'
```

## Security Features

### Password Hashing
- Uses `bcrypt` with 10 salt rounds
- Passwords are never stored in plain text
- Passwords never returned to client

### JWT Security
- Token signed with `JWT_SECRET` from environment
- Tokens expire after 7 days
- Token extracted from Authorization header only
- Invalid/expired tokens rejected

### Validation
- Email format validated with `class-validator`
- Password minimum 8 characters
- Username 3-30 characters
- No SQL injection (Prisma parameterized queries)

### Error Messages
- Login errors generic: "Invalid credentials" (don't reveal if email exists)
- Register errors specific: "Email or username already taken"

## Configuration

### Environment Variables
```env
JWT_SECRET="your-super-secret-dev-key-change-this-in-production"
```

### JWT Settings (in auth.module.ts)
- Algorithm: HS256 (default)
- Expiration: 7 days
- Change in: `JwtModule.register()`

## Database Schema Update

No new migrations needed. Uses existing `User` model:
- `id` - Unique identifier (CUID)
- `email` - Unique, used for login
- `username` - Unique, user-friendly
- `password` - Hashed with bcrypt
- `createdAt` - Account creation timestamp

## File Structure
```
backend/
└── src/
    └── auth/
        ├── auth.module.ts           (Main module)
        ├── auth.service.ts          (Business logic)
        ├── auth.controller.ts       (REST endpoints)
        ├── dto/
        │   └── index.ts             (RegisterDto, LoginDto, etc)
        ├── strategy/
        │   └── jwt.strategy.ts      (Passport JWT strategy)
        ├── guard/
        │   └── jwt-auth.guard.ts    (Protection for routes)
        └── decorator/
            └── current-user.decorator.ts (Get user from request)
```

## Common Patterns

### Protect a Route
```typescript
@UseGuards(JwtAuthGuard)
@Get('protected')
protectedRoute(@CurrentUser() user) {
  return { message: `Hello ${user.username}` };
}
```

### Optional User (logged in or not)
```typescript
@Get('public')
publicRoute(@CurrentUser() user) {
  // user will be null if not authenticated
  return { isLoggedIn: !!user };
}
```

### Get User ID from Token
```typescript
@UseGuards(JwtAuthGuard)
@Post('action')
performAction(@CurrentUser() user) {
  const userId = user.id; // From JWT payload
  return { userId };
}
```

## Troubleshooting

### "Cannot find module '@nestjs/jwt'"
```bash
pnpm add @nestjs/jwt @nestjs/passport passport passport-jwt
pnpm add -D @types/passport-jwt
```

### "Invalid credentials" on Login
- Check email is correct
- Verify password is correct
- Ensure database has the user (check with Prisma Studio)

### "Unauthorized" on Protected Route
- Token might be expired (7 days)
- Login again to get new token
- Check Authorization header format: `Bearer TOKEN`

### Database Connection in Auth Service
- Make sure `PrismaModule` is imported in `AuthModule`
- Check `.env` has valid `DATABASE_URL`

## Next Steps

After Phase 4 is complete:

1. **Test Endpoints**: Use curl or Postman to verify registration and login
2. **Verify Database**: Open Prisma Studio and check User table for hashed passwords
3. **Token Storage**: Frontend will store token in localStorage (Phase 5)
4. **Phase 5**: Frontend authentication integration
5. **Phase 6**: User profile endpoints (view/edit profile)

## Definition of Done

Phase 4 is complete when:

- ✅ `POST /auth/register` creates users with hashed passwords
- ✅ `POST /auth/login` returns JWT token
- ✅ Protected routes reject requests without valid token
- ✅ JWT tokens contain user ID, email, username
- ✅ Swagger documentation shows all endpoints
- ✅ Database has hashed passwords (verify in Prisma Studio)
- ✅ You can protect routes with `@UseGuards(JwtAuthGuard)`
- ✅ You understand JWT token flow

## Resources

- [NestJS Authentication](https://docs.nestjs.com/security/authentication)
- [Passport.js](http://www.passportjs.org/)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8949)
- [bcrypt Documentation](https://github.com/kelektiv/node.bcrypt.js)
