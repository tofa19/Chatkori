# Phase 4 - Authentication Flow Diagram

## Registration Flow
```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       │ POST /auth/register
       │ { username, email, password }
       ▼
┌──────────────────────────┐
│  AuthController@register │
└──────────┬───────────────┘
           │
           ▼
┌──────────────────────────┐
│  AuthService@register    │
├──────────────────────────┤
│ 1. Check if user exists  │
│ 2. Hash password (bcrypt)│
│ 3. Create user in DB     │
│ 4. Generate JWT token    │
│ 5. Return user + token   │
└──────────┬───────────────┘
           │
           ▼ AuthResponseDto
       ┌────────────────────────────────┐
       │ {                               │
       │   id, username, email,         │
       │   avatar, bio, isOnline,       │
       │   createdAt,                   │
       │   accessToken: "eyJ..."        │
       │ }                               │
       │ HTTP 201 Created                │
       └────────────────────────────────┘
```

## Login Flow
```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       │ POST /auth/login
       │ { email, password }
       ▼
┌──────────────────────────┐
│  AuthController@login    │
└──────────┬───────────────┘
           │
           ▼
┌──────────────────────────┐
│  AuthService@login       │
├──────────────────────────┤
│ 1. Find user by email    │
│ 2. Compare passwords     │
│    (bcrypt.compare)      │
│ 3. If match:             │
│    - Generate JWT token  │
│    - Return user + token │
│ 4. If no match:          │
│    - Return 401 error    │
└──────────┬───────────────┘
           │
           ▼ AuthResponseDto or Error
       ┌────────────────────────────────┐
       │ {                               │
       │   accessToken: "eyJ...",        │
       │   ...user data                 │
       │ }                               │
       │ HTTP 200 OK                     │
       └────────────────────────────────┘
```

## Protected Route Access
```
┌─────────────────────────────────┐
│ Client (with stored token)      │
└──────────┬──────────────────────┘
           │
           │ GET /protected
           │ Authorization: Bearer eyJ...
           ▼
┌─────────────────────────────────┐
│ JwtAuthGuard@canActivate        │
├─────────────────────────────────┤
│ 1. Extract token from header    │
│ 2. Verify signature             │
│ 3. If valid:                    │
│    - Call JwtStrategy@validate  │
│    - Fetch user from DB         │
│    - Attach user to request     │
│ 4. If invalid:                  │
│    - Return 401 Unauthorized    │
└──────────┬──────────────────────┘
           │
           ├─► Valid ──────────────────────┐
           │                               │
           └─► Invalid ──────────────────┐ │
               HTTP 401               HTTP 200
                                         │
                                         ▼
                                ┌──────────────────┐
                                │ Route Handler    │
                                │ @UseGuards(JWT)  │
                                │ @CurrentUser()   │
                                │ getProfile(user) │
                                └──────────────────┘
```

## JWT Token Structure
```
Header.Payload.Signature

Header:
{
  "alg": "HS256",
  "typ": "JWT"
}

Payload (decoded):
{
  "sub": "user-id-cuid",
  "email": "user@example.com",
  "username": "john_doe",
  "iat": 1687354800,
  "exp": 1687959600  (7 days later)
}

Signature:
HMACSHA256(
  base64UrlEncode(header) + "." +
  base64UrlEncode(payload),
  JWT_SECRET
)
```

## Password Security Flow
```
User enters password: "SecurePass123"
              │
              ▼
        bcrypt.hash(password, 10)
              │
              ├─► Generate random salt
              ├─► Hash password with salt
              └─► Result: $2b$10$...64chars...
              │
    Stored in database (never plain text)
              │
              ▼
    User logs in with same password
              │
              ▼
        bcrypt.compare(password, hash)
              │
              ├─► Compare plain text with hash
              └─► Returns true/false
              │
    If match → Generate JWT → Return token
    If no match → Return 401 error
```

## Request/Response Examples

### Register Request
```http
POST /auth/register HTTP/1.1
Host: localhost:4000
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "SecurePassword123"
}
```

### Register Response (201 Created)
```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "clvpz8x2m0000qz088hx4ywf5",
  "username": "john_doe",
  "email": "john@example.com",
  "avatar": null,
  "bio": null,
  "isOnline": false,
  "createdAt": "2026-07-21T14:30:00.000Z",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjbHZwejh4Mm0wMDAwcXowODhoeHc0eXdmNSIsImVtYWlsIjoiam9obkBleGFtcGxlLmNvbSIsInVzZXJuYW1lIjoiam9obl9kb2UiLCJpYXQiOjE2ODczNTQ0MDAsImV4cCI6MTY4Nzk1OTYwMH0.abc123..."
}
```

### Protected Route Request
```http
GET /profile HTTP/1.1
Host: localhost:4000
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjbHZwejh4Mm0wMDAwcXowODhoeHc0eXdmNSIsImVtYWlsIjoiam9obkBleGFtcGxlLmNvbSIsInVzZXJuYW1lIjoiam9obl9kb2UiLCJpYXQiOjE2ODczNTQ0MDAsImV4cCI6MTY4Nzk1OTYwMH0.abc123...
```

### Protected Route Response (200 OK)
```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "clvpz8x2m0000qz088hx4ywf5",
  "username": "john_doe",
  "email": "john@example.com",
  "avatar": null,
  "bio": null,
  "lastSeen": "2026-07-21T14:35:00.000Z",
  "isOnline": false,
  "createdAt": "2026-07-21T14:30:00.000Z",
  "updatedAt": "2026-07-21T14:35:00.000Z"
}
```

### Invalid Token Response (401 Unauthorized)
```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "message": "Unauthorized",
  "statusCode": 401
}
```

## Service Integration Example
```typescript
// Example: Create Conversation Service

@Injectable()
export class ConversationsService {
  constructor(private prisma: PrismaService) {}

  // Protected by JwtAuthGuard in controller
  async createConversation(
    userId: string, // From @CurrentUser()
    createDto: CreateConversationDto
  ) {
    // userId is automatically extracted from JWT
    return this.prisma.conversation.create({
      data: {
        type: 'direct',
        participants: {
          createMany: {
            data: [
              { userId: userId, role: 'member' },
              { userId: createDto.participantId, role: 'member' }
            ]
          }
        }
      }
    });
  }
}
```

## Error Handling Flow
```
┌────────────────────┐
│  Client Request    │
└────────┬───────────┘
         │
         ▼
    ┌─────┴─────┐
    │           │
    ▼           ▼
 Valid    Invalid/Missing
 Token    Token/User
   │           │
   │           ├─ JWT expired
   │           ├─ Invalid signature
   │           ├─ Malformed token
   │           └─ User not found
   │               │
   │               ▼
   │          401 Unauthorized
   │          "Unauthorized"
   │
   ▼
Guard Passes
Request → Route Handler
```

---

## Key Takeaways

1. **Register**: Creates user → hashes password → issues JWT
2. **Login**: Finds user → verifies password → issues JWT
3. **Protection**: Guard checks JWT → validates signature → fetches user
4. **User Context**: `@CurrentUser()` decorator extracts user from JWT payload
5. **Security**: Passwords never stored/transmitted in plain text

