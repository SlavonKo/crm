# 🚀 Quick Start — Database Setup

## Status: ✅ READY

Your CRM backend now has a full SQLite database with Prisma ORM!

## What Was Done

✅ Installed Prisma & SQLite  
✅ Created database schema (Users, Sessions, Services, Forms)  
✅ Seeded 7 service categories  
✅ Integrated Telegram bot with database persistence  
✅ Added API endpoints to retrieve forms  

## Start Development

```bash
cd backend
npm run dev
```

The server will start on port 4000 (configurable in .env.local).

## Check Database Status

### Open Prisma Studio (GUI)
```bash
npm run db:studio
```
Opens web interface on `http://localhost:5555`

### View service categories
```bash
npm run db:studio
# Navigate to "Service" table in the UI
```

You'll see 7 services pre-populated:
- 🔧 Техническое обслуживание
- 🔩 Ремонт мотоциклов
- 🎨 Кузовные работы
- 📡 Установка/доработка оборудования
- ⚙️ Подготовка к сезону
- 🛞 Ремонт дисков
- ⛽ Ремонт/настройка топливной

## Test the Integration

When a user submits a form via Telegram bot:

1. **User fills form** → Telegram bot collects data
2. **Data saved to database** → `Form` table
3. **User linked** → `User` table tracks who submitted
4. **Session cleared** → User back to main menu

### Retrieve submitted forms via API

```bash
curl http://localhost:4000/api/telegram/forms
```

Response:
```json
{
  "count": 2,
  "forms": [
    {
      "id": "...",
      "userId": 123456,
      "service": "🔧 Техническое обслуживание",
      "serviceDetails": "Замена масла",
      "bikeBrand": "Yamaha YZF-R1",
      "phone": "+1234567890",
      "status": "submitted",
      "submittedAt": "2026-12-09T23:00:00.000Z"
    }
  ],
  "timestamp": "2026-12-09T23:01:00.000Z"
}
```

## Filter Forms by Status

```bash
# Get submitted forms
curl http://localhost:4000/api/telegram/forms/submitted

# Get in-progress forms
curl http://localhost:4000/api/telegram/forms/in_progress

# Get completed forms
curl http://localhost:4000/api/telegram/forms/completed
```

## Update Form Status

```bash
curl -X PATCH http://localhost:4000/api/telegram/forms/:id \
  -H "Content-Type: application/json" \
  -d '{"status": "in_progress"}'
```

## Database Files

```
backend/prisma/
  ├── dev.db          ← SQLite database file
  ├── schema.prisma   ← Database schema
  ├── seed.ts         ← Initial data script
  └── migrations/     ← Version control for schema changes
```

## Key Database Operations

All available in `backend/src/db-service.ts`:

```typescript
// Get all submitted forms
const forms = await db.getAllForms();

// Get forms by status
const inProgress = await db.getFormsByStatus('in_progress');

// Update form status
await db.updateFormStatus(formId, 'completed');

// Create user (auto-creates if doesn't exist)
const user = await db.createOrGetUser(userId, chatId, userName);

// Get user's current session
const session = await db.getSession(userId);
```

## Useful Commands

```bash
# Build TypeScript
npm run build

# Start server in production
npm start

# Seed database (re-populate services)
npm run db:seed

# Check compilation errors
npm run build  # Shows any TypeScript errors
```

## Production Notes

- Database: `prisma/dev.db` is SQLite (suitable for MVP/testing)
- For production: Switch to PostgreSQL/MySQL
- For deployment: See `DB_SETUP.md` → "Switching to PostgreSQL"

## Troubleshooting

### Database locked error
```bash
# Stop dev server and restart
npm run dev
```

### Need to reset database
```bash
rm prisma/dev.db
npm run db:seed
```

### Connection issues
Check `.env.local`:
```
DATABASE_URL="file:./prisma/dev.db"
```

## Next Steps

1. ✅ Database is set up and working
2. Next: Build admin dashboard to manage forms
3. Then: Add more features (payment integration, notifications, etc.)

---

**Everything is ready!** Run `npm run dev` and start collecting form submissions! 🎉
