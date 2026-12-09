# Database Setup Guide

## Overview

The CRM uses **SQLite** with **Prisma ORM** for database management. The database is stored locally in `prisma/dev.db`.

## What's Set Up

✅ **SQLite Database** — Free, file-based database  
✅ **Prisma ORM** — Type-safe database queries  
✅ **Database Schema** — Users, Sessions, Services, Forms  
✅ **Migrations** — Version control for database changes  
✅ **Seed Data** — Pre-populated service categories  

## Database Structure

### Tables

1. **User** — Telegram users
   - `userId` — Telegram user ID (unique)
   - `chatId` — Telegram chat ID (unique)
   - `userName` — User's first name

2. **Session** — User conversation state
   - Tracks current dialog state (main_menu, asking_phone, etc.)
   - Stores form data being collected
   - Linked to User

3. **Service** — Service categories
   - Pre-populated with 7 service types
   - Each service has name, icon, and requiresDetails flag

4. **Form** — Submitted orders
   - Stores complete form submissions
   - Linked to User
   - Has status: submitted, in_progress, completed

## Available Commands

### Development

```bash
# Start dev server with database
npm run dev

# Build the project
npm run build

# Start production server
npm start
```

### Database Commands

```bash
# Push schema changes to database
npm run db:push

# Seed database with initial data (service categories)
npm run db:seed

# Open Prisma Studio (GUI for database)
npm run db:studio
```

## Connecting to the Database

The database URL is set in `.env.local`:

```
DATABASE_URL="file:./prisma/dev.db"
```

## Working with the Database

### In Code

Use the `db-service.ts` module for all database operations:

```typescript
import * as db from './db-service.js';

// Get or create user
const user = await db.createOrGetUser(userId, chatId, userName);

// Create a form submission
const form = await db.submitForm(userId, {
  service: 'Техническое обслуживание',
  serviceDetails: 'Замена масла',
  bikeBrand: 'Yamaha YZF-R1',
  phone: '+1234567890',
});

// Get all forms
const forms = await db.getAllForms();

// Get forms by status
const submittedForms = await db.getFormsByStatus('submitted');
```

## Migration Guide

If you need to modify the schema:

1. Update `prisma/schema.prisma`
2. Run:
   ```bash
   DATABASE_URL="file:./prisma/dev.db" npx prisma migrate dev --name describe_your_change
   ```
3. Prisma will create a migration file and apply it

## Switching to PostgreSQL (Production)

To use PostgreSQL instead:

1. Install PostgreSQL locally or use a cloud service
2. Update `.env.local`:
   ```
   DATABASE_URL="postgresql://user:password@localhost:5432/crm"
   ```
3. Update `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
4. Run migrations:
   ```bash
   DATABASE_URL="..." npx prisma migrate deploy
   ```

## Backup

SQLite database file is at: `backend/prisma/dev.db`

To backup:
```bash
cp backend/prisma/dev.db backend/prisma/dev.db.backup
```

## Troubleshooting

### "Database is locked" error
- Close Prisma Studio if open
- Kill the dev server and restart

### "Schema validation error"
- Clear node_modules and reinstall:
  ```bash
  npm ci
  ```

### Need to reset database
```bash
rm backend/prisma/dev.db
npm run db:seed
```

## Production Notes

- For production, use PostgreSQL or similar managed database
- Prisma supports: PostgreSQL, MySQL, SQL Server, SQLite, MongoDB
- Keep `DATABASE_URL` in environment variables, never in code
- Set up automated backups
