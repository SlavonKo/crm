# MotoWorkshop CRM — Quick Start Guide

## Prerequisites

- Node.js 20+ (LTS)
- npm 10+
- Git

## Installation & Setup

### 1. Install Dependencies

```bash
# Root level
npm install

# Backend
cd backend
npm install
cd ..

# Frontend already has dependencies installed
```

### 2. Database Setup

```bash
cd backend

# Create SQLite database
npm run db:push

# Seed with sample data
npm run db:seed

cd ..
```

### 3. Environment Variables

Backend (`.env.local` already exists):
```env
DATABASE_URL="file:./prisma/dev.db"
PORT=3001
ALLOWED_ORIGINS=http://localhost:4200,http://localhost:3000
GROQ_API_KEY=<optional - for AI features>
GROQ_MODEL=llama-3.3-70b-versatile
TELEGRAM_BOT_TOKEN=<optional - for bot>
```

Frontend already configured for development.

## Running Locally

### Option 1: Development (Recommended)

**Start everything together:**
```bash
npm run dev:full
```

This starts:
- Frontend dev server: http://localhost:4200
- Backend API: http://localhost:3001
- JSON mock server: http://localhost:3000 (optional)

### Option 2: Manual Start

**Terminal 1 - Frontend:**
```bash
npm run dev:frontend
```

**Terminal 2 - Backend:**
```bash
cd backend
npm run dev
cd ..
```

**Terminal 3 - Optional Mock Server:**
```bash
npm run mock-server
```

## Accessing the Application

- **Frontend**: http://localhost:4200
- **Backend API**: http://localhost:3001/api/v1
- **Health Check**: http://localhost:3001/api/health
- **Mock Server**: http://localhost:3000 (optional)

## First Steps

### 1. View Sample Data

Backend automatically seeded with:
- 3 clients
- 3 motorcycles
- 2 work orders
- 3 inventory items
- 2 calendar events

Access via Frontend UI or API:
```bash
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/clients
```

### 2. Test API Endpoints

```bash
# Get all clients
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/clients

# Get all orders
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/orders

# Get inventory
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/inventory
```

For production API documentation, see `backend/REST_API_DOCUMENTATION.md`.

### 3. Test UI Features

1. **Clients**: View list, add new, edit, add motorcycles
2. **Orders**: Create order, see calculations, change status
3. **Inventory**: Browse items, adjust quantity
4. **Calendar**: View scheduled maintenance

## Development Tasks

### Add New Feature

1. **Define Model** (if needed):
   ```bash
   # Edit backend/prisma/schema.prisma
   # Run migration
   cd backend
   npm run db:push
   ```

2. **Add Backend Endpoint**:
   ```bash
   # Create route in backend/src/routes/
   # Add validation schema in backend/src/schemas/zod-schemas.ts
   ```

3. **Connect Frontend**:
   ```bash
   # Update Store in src/app/features/*/...store.ts
   # Update UI components
   ```

### Run Tests

```bash
# Frontend tests
npm run test

# Backend tests
cd backend
npm run test
```

### Build for Production

```bash
# Frontend build
npm run build

# Backend build
cd backend
npm run build
```

Output:
- Frontend: `dist/start/`
- Backend: `backend/dist/`

## Troubleshooting

### "Cannot find module" errors

```bash
npm install
cd backend && npm install && cd ..
```

### Database locked

```bash
rm backend/prisma/dev.db
npm run db:push
npm run db:seed
```

### CORS errors

Check `proxy.conf.json` points to correct backend port (3001).

### Port already in use

Change ports in:
- Backend: `backend/.env.local` (PORT)
- Frontend: `angular.json` (devServer.port)

### No data showing

1. Verify backend running: `curl http://localhost:3001/api/health`
2. Check browser console for errors
3. Verify token in requests: `-H "Authorization: Bearer admin-token"`

## Common Commands

```bash
# Start everything
npm run dev:full

# Just frontend
npm run dev:frontend

# Just backend
cd backend && npm run dev

# Build all
npm run build

# Database operations
cd backend
npm run db:push          # Migrate schema
npm run db:seed         # Populate sample data
npm run db:studio       # Open Prisma Studio

# View TypeScript errors
npm run build
```

## Project Structure

```
crm/
├── frontend (Angular app)
├── backend (Express API)
├── package.json (root scripts)
└── proxy.conf.json (dev proxy)
```

For detailed structure, see `ARCHITECTURE.md`.

## Documentation

- **API Reference**: `backend/REST_API_DOCUMENTATION.md`
- **Architecture**: `ARCHITECTURE.md`
- **Backend Setup**: `backend/QUICK_START.md`
- **Frontend**: `README.md`

## Next Steps

1. Explore the UI
2. Try creating/editing records
3. Test API endpoints
4. Review code structure
5. Add custom features

## Support

For issues:
1. Check error messages in browser console
2. Check backend logs (Terminal 2)
3. See `ARCHITECTURE.md` for design decisions
4. Review API docs for endpoint specifications

## Production Deployment

See `ARCHITECTURE.md` → "Deployment Strategy" section.

---

**Happy coding! 🚀**
