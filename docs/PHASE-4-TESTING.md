# Phase 4 - Testing Guide

## Prerequisites

1. Backend running: `pnpm start:dev` (from `backend/` directory)
2. PostgreSQL running locally
3. Database migrated: `pnpm db:migrate:dev --name init`

## Testing with cURL

### 1. Register New User
```bash
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "alice",
    "email": "alice@example.com",
    "password": "SecurePass123"
  }'
```

**Expected Response (201):**
```json
{
  "id": "cuid-123...",
  "username": "alice",
  "email": "alice@example.com",
  "avatar": null,
  "bio": null,
  "isOnline": false,
  "createdAt": "2026-07-21T...",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### 2. Register Duplicate User (Should Fail)
```bash
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "alice",
    "email": "alice@example.com",
    "password": "AnotherPass123"
  }'
```

**Expected Response (409):**
```json
{
  "statusCode": 409,
  "message": "Email or username already taken"
}
```

### 3. Login with Correct Credentials
```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "SecurePass123"
  }'
```

**Expected Response (200):**
```json
{
  "id": "cuid-123...",
  "username": "alice",
  "email": "alice@example.com",
  "avatar": null,
  "bio": null,
  "isOnline": false,
  "createdAt": "2026-07-21T...",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### 4. Login with Wrong Password (Should Fail)
```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "WrongPassword123"
  }'
```

**Expected Response (401):**
```json
{
  "statusCode": 401,
  "message": "Unauthorized",
  "error": "Unauthorized"
}
```

### 5. Login with Non-Existent Email (Should Fail)
```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "nonexistent@example.com",
    "password": "SecurePass123"
  }'
```

**Expected Response (401):**
```json
{
  "statusCode": 401,
  "message": "Unauthorized",
  "error": "Unauthorized"
}
```

### 6. Save Token for Protected Routes
```bash
# Store token in variable
TOKEN=$(curl -s -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "SecurePass123"
  }' | grep -o '"accessToken":"[^"]*' | cut -d'"' -f4)

echo "Token: $TOKEN"
```

### 7. Access Protected Route (After adding protection)

First, add this to a service controller to test:

```typescript
import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './auth/guard/jwt-auth.guard';
import { CurrentUser } from './auth/decorator/current-user.decorator';

@Controller()
export class AppController {
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  getProfile(@CurrentUser() user) {
    return user;
  }
}
```

Then test with token:
```bash
curl -X GET http://localhost:4000/profile \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

**Expected Response (200):**
```json
{
  "id": "cuid-123...",
  "username": "alice",
  "email": "alice@example.com",
  // ... user data
}
```

### 8. Access Protected Route Without Token (Should Fail)
```bash
curl -X GET http://localhost:4000/profile
```

**Expected Response (401):**
```json
{
  "statusCode": 401,
  "message": "Unauthorized",
  "error": "Unauthorized"
}
```

### 9. Access Protected Route with Invalid Token (Should Fail)
```bash
curl -X GET http://localhost:4000/profile \
  -H "Authorization: Bearer invalid_token_here"
```

**Expected Response (401):**
```json
{
  "statusCode": 401,
  "message": "Unauthorized",
  "error": "Unauthorized"
}
```

## Testing with Postman

### 1. Import Collection
Create new collection: `ChatKori`

### 2. Create Register Request
- **Name**: `Register`
- **Method**: `POST`
- **URL**: `http://localhost:4000/auth/register`
- **Body** (JSON):
```json
{
  "username": "bob",
  "email": "bob@example.com",
  "password": "SecurePass123"
}
```

### 3. Create Login Request
- **Name**: `Login`
- **Method**: `POST`
- **URL**: `http://localhost:4000/auth/login`
- **Body** (JSON):
```json
{
  "email": "bob@example.com",
  "password": "SecurePass123"
}
```

### 4. Save Token from Login Response
- In Login request response, click on the `accessToken` value
- Save to Postman variable: Set `token` = response token
- Or right-click → Set as variable `Bearer Token`

### 5. Create Protected Route Request
- **Name**: `Get Profile`
- **Method**: `GET`
- **URL**: `http://localhost:4000/profile`
- **Headers**:
  - Key: `Authorization`
  - Value: `Bearer {{token}}`  (Postman will replace variable)

### 6. Test Sequence
1. Run `Register` request
2. Run `Login` request and save token
3. Run `Get Profile` request - should see your user data

## Validation Testing

### Test Empty Fields
```bash
# Missing username
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePass123"
  }'
```

**Expected Response (400):** Validation error

### Test Invalid Email
```bash
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "not-an-email",
    "password": "SecurePass123"
  }'
```

**Expected Response (400):** Email validation error

### Test Short Password
```bash
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "password": "short"
  }'
```

**Expected Response (400):** Password too short error

## Database Verification

### Check Created Users
```bash
pnpm db:studio

# Or via psql:
psql -U postgres -d chatkori_dev -c "SELECT id, username, email, created_at FROM users;"
```

### Verify Passwords are Hashed
```bash
psql -U postgres -d chatkori_dev -c "SELECT id, username, password FROM users LIMIT 1;"
```

Output should show:
```
 id      | username | password
---------|----------|------------------------------------------
 cuid... | alice    | $2b$10$LQX... (bcrypt hash, not plaintext)
```

## Common Issues & Solutions

### Issue: 500 Internal Server Error
**Cause**: Server not running or database connection error

**Solution**:
```bash
cd backend
pnpm start:dev
```

### Issue: 400 Validation Error
**Cause**: Missing required fields or invalid format

**Solution**: Check request body against DTOs:
- `username`: 3-30 chars, required
- `email`: valid email format, required
- `password`: min 8 chars, required

### Issue: 409 Conflict
**Cause**: Email or username already registered

**Solution**: Use different email/username or login instead

### Issue: 401 on Login
**Causes**:
1. Wrong password
2. Non-existent email
3. User not in database

**Solution**: Verify credentials in database with `pnpm db:studio`

### Issue: 401 on Protected Route
**Causes**:
1. Missing Authorization header
2. Invalid token
3. Token expired (after 7 days)

**Solution**:
- Include `Authorization: Bearer TOKEN` header
- Get new token with login
- Check token validity

## Batch Testing Script

Create file: `test-auth.sh`

```bash
#!/bin/bash

BASE_URL="http://localhost:4000"

# 1. Register
echo "1. Testing Register..."
RESPONSE=$(curl -s -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser'$(date +%s)'",
    "email": "test'$(date +%s)'@example.com",
    "password": "TestPass123"
  }')

echo $RESPONSE | jq .

TOKEN=$(echo $RESPONSE | jq -r '.accessToken')
echo "Got Token: ${TOKEN:0:20}..."

# 2. Test Protected Route
echo -e "\n2. Testing Protected Route..."
curl -s -X GET $BASE_URL/profile \
  -H "Authorization: Bearer $TOKEN" | jq .

# 3. Test Without Token
echo -e "\n3. Testing Without Token (Should Fail)..."
curl -s -X GET $BASE_URL/profile | jq .

echo -e "\n✓ Tests Complete!"
```

Run with:
```bash
chmod +x test-auth.sh
./test-auth.sh
```

## Performance Testing

### Load Testing (Generate Multiple Users)
```bash
for i in {1..10}; do
  curl -s -X POST http://localhost:4000/auth/register \
    -H "Content-Type: application/json" \
    -d '{
      "username": "user'$i'",
      "email": "user'$i'@example.com",
      "password": "SecurePass123"
    }' > /dev/null
  echo "Created user$i"
done
```

## Checklist

- ✅ Register creates user with hashed password
- ✅ Register rejects duplicate email/username
- ✅ Login returns token for valid credentials
- ✅ Login rejects invalid credentials
- ✅ Protected routes work with valid token
- ✅ Protected routes reject missing token
- ✅ Protected routes reject invalid token
- ✅ `@CurrentUser()` returns authenticated user
- ✅ Passwords are bcrypt hashed in database
- ✅ Passwords never returned in responses
- ✅ Error messages are appropriate
- ✅ Validation works for all fields

---

Once all tests pass, Phase 4 is verified! Ready for Phase 5 (Frontend).
