# MotoWorkshop CRM — Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   Angular Frontend (4200)                    │
│  ├─ Standalone Components (Signal-based)                    │
│  ├─ Stores (ClientsStore, OrdersStore, etc.)               │
│  ├─ Material UI + Tailwind CSS                             │
│  └─ Zod Validation Schemas                                 │
└──────────────────────┬──────────────────────────────────────┘
                       │
                   HTTP + Proxy
                       │
        ┌──────────────▼──────────────┐
        │  Angular Proxy (port 4200)  │
        │  → localhost:3001           │
        └──────────────┬──────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│          Express.js Backend (port 3001)                     │
│  ├─ REST API /api/v1/*                                     │
│  ├─ Routes (clients, motorcycles, orders, etc.)            │
│  ├─ Middleware (auth, validation, error handling)          │
│  ├─ Services (business logic, calculations)                │
│  ├─ Zod Validation Schemas                                 │
│  └─ Telegram Bot Integration (polling)                     │
└──────────────────────┬──────────────────────────────────────┘
                       │
        ┌──────────────▼──────────────┐
        │   Prisma ORM Layer          │
        └──────────────┬──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │    SQLite Database          │
        │  (./prisma/dev.db)          │
        │  10 tables + relations      │
        └─────────────────────────────┘

External APIs:
├─ Groq API (LLM for AI features)
└─ Telegram Bot API (notifications)
```

---

## Technology Stack

### Frontend
- **Framework**: Angular 22 (Standalone)
- **State Management**: Angular Signals
- **UI Components**: Angular Material
- **Styling**: Tailwind CSS
- **HTTP**: Angular HttpClient
- **Validation**: Zod
- **Build**: Vite (via Angular CLI)

### Backend
- **Runtime**: Node.js 20+ (LTS)
- **Framework**: Express 5
- **Database**: SQLite (Prisma)
- **ORM**: Prisma 5.20
- **Validation**: Zod
- **API Format**: REST JSON
- **Authentication**: Mock (Firebase ready)
- **External**: Groq LLM, Telegram Bot API

### Database
- **Type**: SQLite
- **Location**: `backend/prisma/dev.db`
- **Tables**: 10 (Users, Clients, Motorcycles, Orders, etc.)
- **Migrations**: Prisma migrations

---

## Project Structure

```
crm/
├── frontend/
│   ├── src/app/
│   │   ├── core/
│   │   │   ├── auth/           # Authentication service
│   │   │   └── config.service  # API config
│   │   ├── data/
│   │   │   ├── models/         # TypeScript interfaces
│   │   │   ├── enums/          # Enumerations
│   │   │   ├── schemas/        # Zod validation
│   │   │   └── mock/           # Mock data (deprecated)
│   │   ├── features/
│   │   │   ├── clients/        # Clients module + Store
│   │   │   ├── orders/         # Orders module + Store
│   │   │   ├── inventory/      # Inventory module + Store
│   │   │   ├── calendar/       # Calendar module + Store
│   │   │   ├── ai-assistant/   # AI integration
│   │   │   └── auth/           # Auth pages
│   │   └── shared/             # Shared components
│   ├── angular.json
│   ├── proxy.conf.json         # Dev proxy config
│   └── tsconfig.json
│
├── backend/
│   ├── src/
│   │   ├── index.ts            # Main entry point
│   │   ├── db.ts               # Prisma client
│   │   ├── middleware/
│   │   │   ├── auth.ts         # Auth middleware
│   │   │   ├── validation.ts   # Zod validation middleware
│   │   │   └── error-handler.ts
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── clients.ts
│   │   │   ├── motorcycles.ts
│   │   │   ├── orders.ts
│   │   │   ├── inventory.ts
│   │   │   ├── calendar.ts
│   │   │   └── ai.ts
│   │   ├── services/
│   │   │   └── order-calculator.ts  # Business logic
│   │   ├── schemas/
│   │   │   └── zod-schemas.ts   # Validation schemas
│   │   └── telegram-bot.ts       # Telegram integration
│   │
│   ├── prisma/
│   │   ├── schema.prisma        # DB schema
│   │   ├── seed.ts              # Seed script
│   │   └── dev.db               # SQLite file
│   │
│   ├── package.json
│   ├── tsconfig.json
│   └── REST_API_DOCUMENTATION.md
│
├── package.json (root)
├── proxy.conf.json
├── ARCHITECTURE.md
└── README.md
```

---

## Data Flow

### 1. Reading Clients

```
User views Clients page
    ↓
ClientsStore.loadAll() called
    ↓
HttpClient.get('/api/v1/clients')
    ↓
Proxy forwards to http://localhost:3001/api/v1/clients
    ↓
Backend router.get('/')
    ↓
db.client.findMany() with relations
    ↓
Prisma queries SQLite
    ↓
Returns array of clients with motorcycles & orders
    ↓
Frontend maps dates (ISO → Date objects)
    ↓
Signals updated, UI re-renders
```

### 2. Creating Work Order

```
User submits order form
    ↓
OrdersStore.create(payload)
    ↓
HttpClient.post('/api/v1/orders', payload)
    ↓
Backend validation (Zod schema)
    ↓
calculateOrderTotals() calculates:
  - Each partUsed.total = quantity × unitPrice
  - Each laborItem.total = hours × ratePerHour
  - subtotalParts, subtotalLabor, totalCost
    ↓
db.workOrder.create() with nested parts & labor
    ↓
Returns created order with all calculated fields
    ↓
Frontend adds to orders signal
```

### 3. Status Change to Completed

```
User changes status to 'completed'
    ↓
OrdersStore.updateStatus(id, 'completed')
    ↓
Backend PATCH /orders/:id/status
    ↓
Zod validates status enum
    ↓
db.workOrder.update() sets:
  - status = 'completed'
  - completedAt = now()
    ↓
db.serviceHistoryEntry.create() adds entry to motorcycle
    ↓
Returns updated order
    ↓
Frontend updates stores & calendar
```

---

## API Response Contract

Всі дати передаються як ISO 8601 рядки:
```json
{
  "createdAt": "2024-01-10T00:00:00.000Z",
  "updatedAt": "2026-12-09T21:08:39.565Z"
}
```

Frontend автоматично конвертує через Zod `z.coerce.date()`:
```typescript
// Backend sends string
"createdAt": "2024-01-10T00:00:00.000Z"

// Frontend receives Date object
const order = {
  createdAt: new Date("2024-01-10T00:00:00.000Z")
}
```

---

## Authentication Flow (Current)

**Current**: Mock authentication
```
Frontend sends token in header
  ↓
Backend auth middleware checks token against whitelist
  ↓
Allows request if token is known
```

**Future**: Firebase Authentication
```
Frontend: User logs in with phone
  ↓
Firebase returns ID token
  ↓
Frontend stores token in sessionStorage
  ↓
Frontend includes token in all API requests
  ↓
Backend verifies with admin.auth().verifyIdToken()
  ↓
Backend fetches user data from Firestore
```

---

## Business Logic

### Order Calculations
Located in `backend/src/services/order-calculator.ts`:
```typescript
calculateOrderTotals(partsUsed, laborItems, taxRate)
  → Enrich each item with .total field
  → Sum subtotals
  → Apply tax rate
  → Return all calculated values
```

### Status Transitions
When `WorkOrder.status` → `'completed'`:
1. Set `completedAt` = current time
2. Add entry to `Motorcycle.serviceHistory`
3. Optionally trigger notification

### Motorcycle Archival
When archiving a motorcycle:
1. Set `isArchived = true`
2. Set `archivedAt = current time`
3. Keep service history intact
4. Remove from active fleet views

---

## Deployment Strategy

### Development
```bash
npm run dev:full
# Starts:
#   - Frontend on :4200
#   - Backend on :3001
#   - Proxy forwards /api → :3001
```

### Production
```
1. Build frontend: npm run build → dist/
2. Build backend: npm run build → dist/
3. Deploy both to same server behind reverse proxy
4. Nginx/Apache forwards:
   /api/* → localhost:3001
   /* → frontend static files
```

**Example Nginx Config:**
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # Frontend
    location / {
        root /var/www/crm/dist/start;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api/ {
        proxy_pass http://localhost:3001/api/;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## Scaling Considerations

### Current Limitations
- SQLite suitable for single-instance
- For multi-instance: migrate to PostgreSQL
- Mock auth: replace with Firebase

### Future Improvements
1. **Database**: PostgreSQL + connection pooling
2. **Caching**: Redis for frequently accessed data
3. **Queue**: Background jobs for large operations
4. **Search**: Elasticsearch for client/order search
5. **WebSocket**: Real-time updates instead of polling
6. **CDN**: Serve static assets globally
7. **Monitoring**: New Relic / DataDog for APM

---

## Security

### Current Implementation
- CORS enabled for localhost
- Mock token-based auth
- Zod input validation

### Production Checklist
- [ ] Enable HTTPS
- [ ] Implement Firebase Auth
- [ ] Add rate limiting
- [ ] Add request logging
- [ ] Sanitize inputs (XSS prevention)
- [ ] Add SQL injection prevention (using Prisma)
- [ ] Environment variables in secrets manager
- [ ] API key rotation
- [ ] Regular security audits

---

## Development Workflow

1. **Design**: Create models in Prisma schema
2. **Backend**:
   - Add routes in `src/routes/`
   - Add validation in `src/schemas/`
   - Implement business logic in services
3. **Frontend**:
   - Update Store to call new endpoints
   - Add UI components
   - Test with mock data first
4. **Integration**: Point Store to backend API
5. **Test**: Manual + automated tests
6. **Deploy**: Build both apps, deploy

---

## Monitoring & Logging

**Backend logging:**
```
[2026-12-09T21:21:48.726Z] GET /api/v1/clients
[2026-12-09T21:21:50.414Z] POST /api/v1/orders
Error fetching clients: ...
```

**Future**: Structured logging (Winston, Pino)
- Request/response logging
- Error tracking
- Performance metrics
- Audit trails

---

## Performance

### Frontend Signals
- Lazy evaluation with `computed()`
- Automatic dependency tracking
- Minimal re-renders

### Backend Optimization
- Prisma select/include for query optimization
- Database indexes on foreign keys
- Pagination support (future)
- Request caching (future)

---

## References

- [Prisma Docs](https://www.prisma.io/docs/)
- [Express.js Guide](https://expressjs.com/)
- [Angular 22 Signals](https://angular.dev/guide/signals)
- [Zod Validation](https://zod.dev/)
