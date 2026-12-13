# 🚀 Quick Reference - Database Auth

## Test Users

```
👤 Admin
   Email: kozyrewjacheslav@gmail.com
   Pass:  CRM_2026!
   Role:  admin

👤 Technician
   Email: tech@motoworkshop.ua
   Pass:  CRM_2026!
   Role:  technician
```

## Commands

```bash
# Setup
npm run db:push    # Create tables
npm run db:seed    # Add test data

# Dev
npm run dev        # Start backend :3001

# Test
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"kozyrewjacheslav@gmail.com","password":"CRM_2026!"}'
```

## Endpoints

```
POST /api/v1/auth/login
  → { email, password }
  ← { step, sessionId, qrCode? }

POST /api/v1/auth/confirm-totp-setup
  → { email, code, sessionId }
  ← { token, user }

POST /api/v1/auth/verify-totp
  → { email, code, sessionId }
  ← { token, user }

POST /api/v1/auth/logout
  ← { message }
```

## Database

```sql
-- View users
SELECT email, displayName, role, totpConfigured FROM CrmUser;

-- Check password
SELECT passwordHash FROM CrmUser WHERE email = 'kozyrewjacheslav@gmail.com';

-- View login history
SELECT email, lastLoginAt FROM CrmUser;
```

## Status

✅ Users in database (not hardcoded)  
✅ TOTP secrets persistent  
✅ Full auth flow working  
✅ JWT tokens generated  
⏳ Next: Admin panel, rate limiting
