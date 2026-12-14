# Phase 4 Setup Summary - Authentication

## ✅ Completed

### Created Files
- ✅ `src/auth/auth.service.ts` - Register, login, validate user logic
- ✅ `src/auth/auth.controller.ts` - REST endpoints with Swagger docs
- ✅ `src/auth/auth.module.ts` - Module with JWT config
- ✅ `src/auth/strategy/jwt.strategy.ts` - Passport JWT strategy
- ✅ `src/auth/guard/jwt-auth.guard.ts` - Route protection guard
- ✅ `src/auth/decorator/current-user.decorator.ts` - Extract user from JWT
- ✅ `src/auth/dto/index.ts` - Request/response validation
- ✅ Updated `src/app.module.ts` - Integrated AuthModule

### Features
- ✅ **Register**: Create new user with hashed password (bcrypt, 10 rounds)
- ✅ **Login**: Email + password → access token (7-day JWT)
- ✅ **Password Security**: Never stored/returned in plain text
- ✅ **Validation**: Email format, password length, username uniqueness
- ✅ **Error Handling**: Generic login errors, specific register errors
- ✅ **Route Protection**: `@UseGuards(JwtAuthGuard)` decorator
- ✅ **User Context**: `@CurrentUser()` decorator in controllers
- ✅ **Swagger Docs**: All endpoints documented

## Endpoints (Ready to Test)

### Register
```bash
POST /auth/register
Content-Type: application/json

{
  "username": "john",
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

### Login
```bash
POST /auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

## How to Use in Code

### Protect a Route
```typescript
import { UseGuards, Get } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guard/jwt-auth.guard';
import { CurrentUser } from '../auth/decorator/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Get('me')
getMe(@CurrentUser() user) {
  return user; // { id, email, username, ... without password }
}
```

### Create Protected Service
```typescript
@Injectable()
export class ConversationsService {
  constructor(
    private prisma: PrismaService,
    private auth: AuthService,
  ) {}

  async getMyConversations(userId: string) {
    return this.prisma.conversation.findMany({
      where: {
        participants: {
          some: { userId },
        },
      },
    });
  }
}
```

## Testing

### With cURL
```bash
# 1. Register
TOKEN=$(curl -s -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"test","email":"test@example.com","password":"TestPass123"}' \
  | jq -r '.accessToken')

# 2. Use token
curl -H "Authorization: Bearer $TOKEN" http://localhost:4000/me
```

### With Postman
1. **Register**: POST to `/auth/register` with body
2. **Copy accessToken** from response
3. **Create Auth**: In Headers, set `Authorization: Bearer {token}`
4. **Test**: POST to protected endpoint

## Database

### Passwords
Stored as bcrypt hashes:
```
$2b$10$LQX.7f8I7JGY8s2qH8R...  (bcrypt hash of password)
```

### User Table
```sql
SELECT id, username, email, password, createdAt 
FROM users;
```
Use Prisma Studio to view: `pnpm db:studio`

## Security Checklist

- ✅ Passwords hashed with bcrypt (10 rounds)
- ✅ No passwords in responses
- ✅ No passwords in logs
- ✅ JWT signed with secret key
- ✅ Tokens expire after 7 days
- ✅ Token extracted from Bearer header only
- ✅ SQL injection prevention (Prisma)
- ✅ Generic error on failed login
- ✅ Unique constraint on email/username

## Environment Variables Required

```env
# .env
JWT_SECRET="your-super-secret-key-min-32-chars"
DATABASE_URL="postgresql://postgres:password@localhost:5432/chatkori_dev"
PORT=4000
FRONTEND_URL="http://localhost:3000"
```

## Next Phase (Phase 5)

Frontend will:
1. Call `POST /auth/register` 
2. Call `POST /auth/login`
3. Store token in `localStorage`
4. Send token in headers for protected requests
5. Handle token expiration with refresh

## Quick Commands

```bash
# Build
pnpm build

# Start development
pnpm start:dev

# Test server is running
curl http://localhost:4000

# View Swagger docs
# Open http://localhost:4000/api in browser

# View database
pnpm db:studio
```

## Learning Outcomes

After Phase 4, you understand:
- ✅ How JWT authentication works
- ✅ How to hash and verify passwords securely
- ✅ How to use Passport strategies in NestJS
- ✅ How to protect routes with guards
- ✅ How to extract user data from requests
- ✅ How to validate input with DTOs
- ✅ How to handle authentication errors properly

---

**Status**: Phase 4 Complete and Ready ✅  
**Ready For**: Testing with curl/Postman  
**Next**: Phase 5 - Frontend integration
