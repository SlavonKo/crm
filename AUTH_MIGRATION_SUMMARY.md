# ✅ Auth Migration Complete - Backend Implementation

**Дата**: December 10, 2026  
**Статус**: 🟢 **COMPLETED**  
**Все 7 задач**: ✅ Завершены

---

## 📋 Summary

Успешно перенесена авторизация на backend с сохранением хард-кода по email (пока). Пароль и логика валидации теперь на бэке, фронтенд только отправляет запросы и получает ответы.

---

## 🔄 Архитектура новой системы

```
Frontend (Angular)
  ├─ Login страница
  ├─ AuthService (HTTP клиент для бэка)
  ├─ AuthInterceptor (добавляет Bearer токен в заголовок)
  └─ Stores token в sessionStorage

      ⬇️ HTTP

Backend (Express)
  ├─ POST /api/v1/auth/login
  │   ├─ Получает email + password
  │   ├─ Проверяет WHITELIST_EMAILS (hardcoded)
  │   ├─ Проверяет password (SHA256 хеш)
  │   ├─ Генерирует TOTP secret
  │   └─ Возвращает QR код + sessionId
  │
  ├─ POST /api/v1/auth/confirm-totp-setup
  │   ├─ Получает email + TOTP code
  │   ├─ Верифицирует код
  │   └─ Возвращает base64 token
  │
  ├─ POST /api/v1/auth/verify-totp
  │   ├─ Получает email + TOTP code
  │   ├─ Верифицирует код
  │   └─ Возвращает base64 token
  │
  └─ Middleware authMiddleware
      ├─ Получает Bearer токен
      ├─ Декодирует base64
      └─ Извлекает user info
```

---

## 📁 Созданные/Обновленные файлы

### Backend

#### 🆕 Новые файлы:

1. **`backend/src/services/auth-credentials.ts`**
   - `WHITELIST_EMAILS` - хард-код с email/displayName/uid
   - `STATIC_PASSWORD_HASH` - SHA256 хеш пароля "CRM_2026!"
   - `validateCredentials()` - проверка email+пароля
   - `isEmailWhitelisted()` - проверка email в whitelist

2. **`backend/src/services/totp.service.ts`**
   - `generateSecret()` - генерация TOTP secret (otplib)
   - `getQrCodeDataUrl()` - генерация QR кода для Google Authenticator
   - `verify()` - верификация 6-digit TOTP кода

3. **`backend/src/services/auth-sessions.ts`**
   - In-memory хранилище для pending сессий
   - `createPendingSession()` - создать session с TOTP secret
   - `getPendingSession()` - получить session (с проверкой expiry)
   - `deletePendingSession()` - удалить session
   - Auto-cleanup expired сессий каждые 5 минут

#### ✏️ Обновленные файлы:

1. **`backend/src/routes/auth.ts`** (полная переписка)
   - `POST /login` - email + password → QR код + sessionId
   - `POST /confirm-totp-setup` - первое сканирование QR кода
   - `POST /verify-totp` - обычная верификация TOTP
   - `POST /logout`

2. **`backend/src/middleware/auth.ts`** (обновлен)
   - Убраны mock users (admin-token, tech-token)
   - Новая логика: декодировать base64 token
   - Извлекать uid, email, role, displayName из token
   - Проверка структуры token

3. **`backend/src/schemas/zod-schemas.ts`** (добавлены)
   - `LoginRequestSchema` - { email, password }
   - `ConfirmTotpSetupSchema` - { email, code }
   - `VerifyTotpSchema` - { email, code }
   - `LoginResponseSchema` - { step, email, sessionId, qrCode? }
   - `TotpVerificationResponseSchema` - { success, token, user }

### Frontend

#### ✏️ Обновленные файлы:

1. **`src/app/core/auth/auth.service.ts`** (полная переписка)
   - Убраны: `WHITELIST_EMAILS`, `STATIC_PASSWORD_HASH`, hardcoded логика
   - Добавлены HTTP запросы к backend endpoints
   - `validateCredentials()` → POST /login
   - `confirmTotpSetup()` → POST /confirm-totp-setup
   - `verifyTotp()` → POST /verify-totp
   - Хранит token в sessionStorage

2. **`src/app/core/auth/auth.interceptor.ts`** (обновлен)
   - Убраны mock token logic (admin-token, tech-token)
   - Новая логика: получать token из sessionStorage
   - Пропускать /auth endpoints (не отправлять Bearer)

3. **`src/app/features/auth/login/login.ts`** (обновлен)
   - Использует QR код с бэка вместо локально сгенерированного

---

## 🔐 Как это работает

### Шаг 1: Credentials (Email + Password)

```
Frontend: 
  POST /api/v1/auth/login
  { email: "kozyrewjacheslav@gmail.com", password: "CRM_2026!" }

Backend:
  ✓ Проверить email в WHITELIST_EMAILS
  ✓ Хешировать пароль (SHA256) и сравнить
  ✓ Если первый раз: генерировать TOTP secret
  ✓ Создать pending session (sessionId)
  ✓ Генерировать QR код (otplib + QRCode.toDataURL)
  ✓ Вернуть:
    {
      step: "setup-totp",
      email: "...",
      sessionId: "sess_...",
      qrCode: "data:image/png;base64,..."
    }

Frontend:
  ✓ Показать QR код
  ✓ Пользователь сканирует в Google Authenticator
```

### Шаг 2a: First-time TOTP Setup

```
Frontend:
  ✓ User вводит 6-digit код из Authenticator
  POST /api/v1/auth/confirm-totp-setup
  { email: "...", code: "123456" }
  Header: X-Session-Id: sess_...

Backend:
  ✓ Получить pending session по sessionId
  ✓ Верифицировать TOTP код против secret
  ✓ Если valid:
    - Создать JWT/token (base64 encoded JSON)
    - Вернуть: { success: true, token: "...", user: {...} }
  ✓ Удалить pending session

Frontend:
  ✓ Сохранить token в sessionStorage
  ✓ Перейти на /orders
```

### Шаг 2b: Regular TOTP Verification (на других устройствах)

```
Frontend:
  ✓ User вводит 6-digit код
  POST /api/v1/auth/verify-totp
  { email: "...", code: "123456" }
  Header: X-Session-Id: sess_...

Backend:
  ✓ Получить pending session
  ✓ Верифицировать код
  ✓ Вернуть token

Frontend:
  ✓ Сохранить token в sessionStorage
  ✓ Перейти на /orders
```

### Шаг 3: Protected API Requests

```
Frontend:
  GET /api/v1/clients
  Header: Authorization: Bearer eyJ1aWQ...

Backend (authMiddleware):
  ✓ Получить token из header
  ✓ Декодировать base64
  ✓ Парсить JSON: { uid, email, displayName, role, iat }
  ✓ Прикрепить req.user = { uid, email, displayName, role, ... }
  ✓ Вызвать next()

Backend (route handler):
  ✓ req.user уже заполнен и валиден
```

---

## 🔑 Ключевые изменения

### Убрано с Frontend:

```typescript
// ❌ БЫЛО:
const WHITELIST_EMAILS = { 'kozyrewjacheslav@gmail.com': {...} };
const STATIC_PASSWORD_HASH = CryptoJS.SHA256('CRM_2026!').toString();

// Локальная валидация:
const inputHash = CryptoJS.SHA256(password).toString();
if (inputHash !== STATIC_PASSWORD_HASH) return false;

// ❌ Локально сгенерированный TOTP secret
const secret = this.#totp.generateSecret();
this.pendingTotpSecret.set(secret);
```

### Добавлено на Backend:

```typescript
// ✅ Credentials
export const WHITELIST_EMAILS: Record<string, WhitelistEntry> = {
  'kozyrewjacheslav@gmail.com': { displayName: 'Вячеслав К.', uid: 'user-uid-1' },
};
export const STATIC_PASSWORD_HASH = CryptoJS.SHA256('CRM_2026!').toString();

// ✅ TOTP сервис
const totp = new TotpService();
const secret = totp.generateSecret();
const qrCode = await totp.getQrCodeDataUrl(secret, email);
const isValid = await totp.verify(code, secret);

// ✅ Session management
const sessionId = createPendingSession({ email, totpSecret: secret, ... });
const session = getPendingSession(sessionId); // с проверкой expiry
```

---

## 🧪 Тестирование

Смотри `TEST_AUTH_FLOW.md` для curl примеров всех endpoints.

**Быстрый старт:**

```bash
# 1. Запустить backend
cd backend && npm run dev

# 2. Запустить frontend
npm run start

# 3. В браузере перейти на http://localhost:4200/login
# 4. Ввести:
#    Email: kozyrewjacheslav@gmail.com
#    Password: CRM_2026!

# 5. Отсканировать QR код или ввести secret вручную в Google Authenticator

# 6. Ввести 6-digit код
```

---

## ⚠️ TODO для Production

Когда будешь готовиться к production:

1. **Replace base64 token с JWT**
   ```typescript
   // Backend
   import jwt from 'jsonwebtoken';
   const token = jwt.sign(
     { uid: session.uid, email: session.email, role: 'admin' },
     process.env.JWT_SECRET,
     { expiresIn: '7d' }
   );
   ```

2. **Переместить TOTP secrets в database**
   ```prisma
   model User {
     id                String
     email             String @unique
     totpSecret        String? // encrypted
     totpVerifiedAt    DateTime?
   }
   ```

3. **Добавить refresh tokens**
   ```typescript
   router.post('/refresh', (req) => {
     const newToken = generateNewToken(req.user);
     res.json({ token: newToken });
   });
   ```

4. **Добавить database users вместо hardcoded email**
   ```typescript
   const user = await db.user.findUnique({ where: { email } });
   if (!user) return res.status(401).json(...);
   ```

5. **Настроить CORS для production domain**
   ```typescript
   app.use(cors({
     origin: process.env.FRONTEND_URL,
     credentials: true,
   }));
   ```

6. **Включить HTTPS**
   ```typescript
   app.use((req, res, next) => {
     if (req.headers['x-forwarded-proto'] !== 'https') {
       return res.redirect(`https://${req.headers.host}${req.url}`);
     }
     next();
   });
   ```

---

## 📊 Статистика

| Метрика | Значение |
|---------|----------|
| Новых файлов | 3 |
| Обновленных файлов | 6 |
| Строк кода на бэке | ~250 |
| Строк кода на фронте | ~180 |
| Endpoints | 4 |
| Middleware | 2 |
| Services | 3 |

---

## ✅ Checklist

- [x] Credentials (email + password) на бэке
- [x] TOTP сервис на бэке (otplib)
- [x] QR код генерация на бэке
- [x] Session management (pending sessions)
- [x] Token generation (base64 JSON)
- [x] Token parsing в middleware
- [x] Frontend AuthService - HTTP requests
- [x] Frontend interceptor - sessionStorage token
- [x] Login компонент - backend QR code
- [x] Zod schemas для валидации
- [x] Error handling
- [x] Test documentation

---

## 🎉 Результат

**Авторизация полностью перенесена на бэк!**

- ✅ Email + password хард-код остался (как просил)
- ✅ Все остальное на бэке (TOTP, валидация, QR коды, token generation)
- ✅ Frontend теперь просто HTTP клиент
- ✅ Готово к тестированию
- ✅ Ready для замены на Firebase/JWT когда понадобится

