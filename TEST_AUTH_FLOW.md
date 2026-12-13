# Testing Auth Flow - JWT Version

## Setup

Убедись что backend запущен на `http://localhost:3001`

```bash
cd backend && npm run dev
```

## Test Flow

### 1. Login с email + password

```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"kozyrewjacheslav@gmail.com","password":"CRM_2026!"}'
```

**Expected Response:**
```json
{
  "step": "setup-totp",
  "email": "kozyrewjacheslav@gmail.com",
  "totpConfigured": false,
  "sessionId": "sess_abc123def456",
  "qrCode": "data:image/png;base64,iVBORw0KGgo..."
}
```

### 2. Get TOTP code

Используй Google Authenticator или похожее приложение:
1. Отсканируй QR код
2. Получи 6-digit code (обновляется каждые 30 секунд)

**Или используй Node.js для генерации:**
```bash
node -e "
const { generateSecret, generate } = require('otplib');
const secret = 'YOUR_SECRET_FROM_QR'; // Извлеки из QR кода
const code = generate(secret);
console.log('TOTP Code:', code);
"
```

### 3. Confirm TOTP Setup (First Time)

```bash
SESSION_ID="sess_abc123def456"
TOTP_CODE="123456"  # Замени на actual code из Authenticator

curl -X POST http://localhost:3001/api/v1/auth/confirm-totp-setup \
  -H "Content-Type: application/json" \
  -H "X-Session-Id: $SESSION_ID" \
  -d "{\"email\":\"kozyrewjacheslav@gmail.com\",\"code\":\"$TOTP_CODE\"}"
```

**Expected Response (JWT Token):**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1aWQiOiJ1c2VyLXVpZC0xIiwiZW1haWwiOiJrb3p5cmV3amFjaGVzbGF2QGdtYWlsLmNvbSIsImRpc3BsYXlOYW1lIjoi0JLQuNCy0LDQu9C1INCaLiIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTczMzc2NjMxNywiZXhwIjoxNzM0MzcxMTE3fQ.vK5mJ2nP8qR9xYzL3bC6dE4fG7hI8jK0lM1nO2pQ3rS",
  "user": {
    "uid": "user-uid-1",
    "email": "kozyrewjacheslav@gmail.com",
    "displayName": "Вячеслав К.",
    "role": "admin"
  }
}
```

### 4. Decode JWT (проверить содержимое)

```bash
JWT_TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."

# Декодировать (без верификации подписи):
node -e "
const jwt = require('jsonwebtoken');
const decoded = jwt.decode('$JWT_TOKEN');
console.log(JSON.stringify(decoded, null, 2));
"
```

**Output:**
```json
{
  "uid": "user-uid-1",
  "email": "kozyrewjacheslav@gmail.com",
  "displayName": "Вячеслав К.",
  "role": "admin",
  "iat": 1733766317,
  "exp": 1734371117
}
```

### 5. Use JWT token in protected requests

```bash
JWT_TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."

curl http://localhost:3001/api/v1/clients \
  -H "Authorization: Bearer $JWT_TOKEN"
```

Backend должен:
1. Извлечь token из Authorization header
2. Верифицировать JWT подпись
3. Извлечь user info (uid, email, role)
4. Прикрепить к req.user
5. Вызвать обработчик маршрута

---

## Invalid Credentials Test

```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"wrong@example.com","password":"CRM_2026!"}'
```

**Expected:**
```json
{
  "error": "INVALID_CREDENTIALS",
  "message": "Invalid email or password"
}
```

---

## Expired/Invalid JWT Test

```bash
INVALID_JWT="invalid.token.here"

curl http://localhost:3001/api/v1/clients \
  -H "Authorization: Bearer $INVALID_JWT"
```

**Expected:**
```json
{
  "message": "Unauthorized",
  "error": "Invalid or expired token"
}
```

---

## TOTP Verification Test (Returning User)

Если уже настроен TOTP, вторая попытка входа:

```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"kozyrewjacheslav@gmail.com","password":"CRM_2026!"}'
```

**Response (без QR кода):**
```json
{
  "step": "totp",
  "email": "kozyrewjacheslav@gmail.com",
  "totpConfigured": true,
  "sessionId": "sess_def789ghi012"
}
```

Затем:
```bash
curl -X POST http://localhost:3001/api/v1/auth/verify-totp \
  -H "Content-Type: application/json" \
  -H "X-Session-Id: sess_def789ghi012" \
  -d '{"email":"kozyrewjacheslav@gmail.com","code":"123456"}'
```

---

## JWT Details

- **Algorithm**: HS256 (HMAC with SHA-256)
- **Secret**: `JWT_SECRET` из `.env.local`
- **Expiry**: 7 days
- **Payload**: 
  - `uid` - user ID
  - `email` - user email
  - `displayName` - display name
  - `role` - user role (admin/technician)
  - `iat` - issued at timestamp
  - `exp` - expiration timestamp

---

## Troubleshooting

### "No token provided" error
- Убедись что Authorization header присутствует
- Формат: `Authorization: Bearer <JWT>`

### "Invalid or expired token" error
- Проверь что token валиден (не истек)
- Проверь что JWT_SECRET в `.env.local` установлен
- Проверь что backend перезагружен после изменения .env.local

### TOTP code не работает
- Убедись что время на сервере и клиенте синхронизировано
- TOTP код валиден только ~30 секунд
- Попробуй следующий код если текущий не работает

---

## Notes

- `sessionId` valid for 15 minutes
- `email` must match whitelist (only `kozyrewjacheslav@gmail.com` for now)
- `password` must be `CRM_2026!` (хеш на бэке)
- TOTP code должен быть valid для текущего времени
- JWT token valid for 7 days (после expiry нужно заново залогиниться)
