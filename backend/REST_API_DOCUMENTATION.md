# MotoWorkshop CRM REST API Documentation

## Overview

REST API для управління мотосервісною CRM-системою. Реалізована на Express.js + Prisma + SQLite.

**Base URL**: `http://localhost:3001/api/v1`

**Version**: v1

## Authentication

Усі захищені маршрути потребують заголовок:
```
Authorization: Bearer <token>
```

Поточно — mock-автентифікація. У продакшені замінити на Firebase Admin SDK.

### Mock Tokens для тестування
- `admin-token` — користувач з ролю `admin`
- `tech-token` — користувач з ролю `technician`

Приклад:
```bash
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/clients
```

---

## Endpoints

### Clients

#### GET /clients
Список всіх клієнтів з мотоциклами та замовленнями.

```bash
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/clients
```

**Response:**
```json
[
  {
    "id": "client-001",
    "firstName": "Іван",
    "lastName": "Іваненко",
    "phone": "+380501234567",
    "email": "ivan@example.com",
    "address": "м. Київ, вул. Хрещатик, 1",
    "notes": "VIP клієнт",
    "createdAt": "2024-01-10T00:00:00.000Z",
    "updatedAt": "2026-12-09T21:08:39.565Z",
    "motorcycles": [...],
    "workOrders": [...]
  }
]
```

#### POST /clients
Створити нового клієнта.

```bash
curl -X POST -H "Authorization: Bearer admin-token" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Петро",
    "lastName": "Петренко",
    "phone": "+380501111111",
    "email": "petro@example.com",
    "address": "м. Київ"
  }' \
  http://localhost:3001/api/v1/clients
```

#### GET /clients/:id
Деталь клієнта.

#### PATCH /clients/:id
Оновити дані клієнта.

#### DELETE /clients/:id
Заборонено — клієнтів видаляти не можна.

---

### Motorcycles

#### POST /clients/:clientId/motorcycles
Додати мотоцикл клієнту.

```bash
curl -X POST -H "Authorization: Bearer admin-token" \
  -H "Content-Type: application/json" \
  -d '{
    "vin": "WBSCK9C51CE012345",
    "make": "BMW",
    "model": "R 1250 GS",
    "year": 2021,
    "type": "adventure",
    "color": "Black",
    "currentMileage": 50000,
    "licensePlate": "AA1234BB"
  }' \
  http://localhost:3001/api/v1/clients/client-001/motorcycles
```

#### GET /motorcycles/:id
Деталь мотоцикла з історією обслуговування.

#### PATCH /motorcycles/:id
Оновити мотоцикл.

#### POST /motorcycles/:id/archive
Архівувати мотоцикл.

---

### Work Orders

#### GET /orders
Список замовлень з фільтрацією.

Query параметри:
- `status` — фільтр по статусу (draft, pending, in_progress, waiting_parts, completed, invoiced, cancelled, all)
- `clientId` — фільтр по клієнту
- `from` — фільтр від дати (ISO)
- `to` — фільтр до дати (ISO)
- `upcoming` — замовлення на найближчі 7 днів (true/false)

```bash
# Всі замовлення
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/orders

# Замовлення у прогресі
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/orders?status=in_progress

# Замовлення конкретного клієнта
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/orders?clientId=client-001
```

#### POST /orders
Створити замовлення.

```bash
curl -X POST -H "Authorization: Bearer admin-token" \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "client-001",
    "motorcycleId": "moto-001",
    "status": "pending",
    "title": "Заміна масла",
    "description": "Планова заміна масла та фільтрів",
    "partsUsed": [
      {
        "inventoryItemId": "inv-001",
        "sku": "OIL-10W40",
        "name": "Масло 10W-40",
        "quantity": 1,
        "unitPrice": 450
      }
    ],
    "laborItems": [
      {
        "description": "Заміна масла",
        "technicianName": "Петро Технік",
        "hours": 1,
        "ratePerHour": 1000
      }
    ],
    "taxRate": 0.20
  }' \
  http://localhost:3001/api/v1/orders
```

**Бізнес-логіка**: Бекенд автоматично перераховує:
- `total` для кожної частини: `quantity × unitPrice`
- `total` для кожної робіти: `hours × ratePerHour`
- `subtotalParts` = сума всіх `PartUsed.total`
- `subtotalLabor` = сума всіх `LaborItem.total`
- `totalCost` = (subtotalParts + subtotalLabor) × (1 + taxRate)

#### GET /orders/:id
Деталь замовлення.

#### PATCH /orders/:id
Оновити замовлення.

#### PATCH /orders/:id/status
Змінити статус замовлення.

```bash
curl -X PATCH -H "Authorization: Bearer admin-token" \
  -H "Content-Type: application/json" \
  -d '{"status": "completed"}' \
  http://localhost:3001/api/v1/orders/order-001/status
```

**Бізнес-логіка**: При статусі `completed` автоматично:
- Встановлюється `completedAt` = текущий час
- Додається запис у `ServiceHistory` мотоцикла

#### PATCH /orders/:id/ai-receipt
Прикріпити AI-квитанцію.

```bash
curl -X PATCH -H "Authorization: Bearer admin-token" \
  -H "Content-Type: application/json" \
  -d '{
    "receiptHtml": "<div>...</div>",
    "promptUsed": "Generate receipt for order"
  }' \
  http://localhost:3001/api/v1/orders/order-001/ai-receipt
```

---

### Inventory

#### GET /inventory
Список запчастин.

Query параметри:
- `search` — пошук по назві/SKU/бренду
- `lowStock` — тільки позиції з низьким залишком (true/false)

#### POST /inventory
Створити запчастину.

#### GET /inventory/:id
Деталь запчастини.

#### PATCH /inventory/:id
Оновити запчастину.

#### DELETE /inventory/:id
Видалити запчастину.

#### PATCH /inventory/:id/adjust
Коригувати кількість.

```bash
curl -X PATCH -H "Authorization: Bearer admin-token" \
  -H "Content-Type: application/json" \
  -d '{"delta": 5}' \
  http://localhost:3001/api/v1/inventory/inv-001/adjust
```

**Бізнес-логіка**:
- Нова кількість = `max(0, currentQuantity + delta)`
- Якщо `delta > 0` → оновити `lastRestockedAt`

---

### Calendar

#### GET /calendar
Список подій.

Query параметри:
- `from` — від дати (ISO) [обов'язково]
- `to` — до дати (ISO) [обов'язково]
- `technicianId` — фільтр по технікові

```bash
curl -H "Authorization: Bearer admin-token" \
  "http://localhost:3001/api/v1/calendar?from=2024-01-01T00:00:00Z&to=2024-12-31T23:59:59Z"
```

#### POST /calendar
Створити подію.

#### PATCH /calendar/:id
Оновити подію.

#### DELETE /calendar/:id
Видалити подію.

---

### AI (Groq Proxy)

#### POST /api/ai/work-order-draft
Генерація чернетки замовлення з натурального тексту.

```bash
curl -X POST -H "Authorization: Bearer admin-token" \
  -H "Content-Type: application/json" \
  -d '{
    "userPrompt": "Заміна масла та повітряного фільтра, 2 години роботи",
    "context": {
      "clientId": "client-001",
      "motorcycleId": "moto-001"
    }
  }' \
  http://localhost:3001/api/ai/work-order-draft
```

**Response:**
```json
{
  "data": {
    "title": "Заміна масла та повітряного фільтра",
    "description": "Планова заміна масла...",
    "laborItems": [...],
    "partsUsed": [...]
  },
  "rawText": "...",
  "tokensUsed": 450,
  "modelUsed": "llama-3.3-70b-versatile"
}
```

#### POST /api/ai/receipt-html
Генерація HTML-квитанції.

#### POST /api/ai/diagnostic-summary
Діагностичне резюме по симптомах.

---

## Error Responses

Усі помилки повертаються у форматі:

```json
{
  "error": "Error message"
}
```

### Common Status Codes
- `200` — OK
- `201` — Created
- `400` — Bad Request (валідація)
- `401` — Unauthorized (немає токена)
- `403` — Forbidden (недостатньо прав)
- `404` — Not Found
- `409` — Conflict (дублювання унікального поля)
- `500` — Internal Server Error

---

## Data Types

### Client
```typescript
{
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  motorcycles: Motorcycle[];
  workOrders: WorkOrder[];
}
```

### Motorcycle
```typescript
{
  id: string;
  clientId: string;
  vin: string;              // 17 символів
  make: string;
  model: string;
  year: number;
  type: 'sport' | 'naked' | 'cruiser' | 'touring' | 'adventure' | 'enduro' | 'motocross' | 'scooter' | 'custom' | 'other';
  color?: string;
  currentMileage: number;
  licensePlate?: string;
  isArchived: boolean;
  archivedAt?: Date;
  serviceHistory: ServiceHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}
```

### WorkOrder
```typescript
{
  id: string;
  clientId: string;
  motorcycleId: string;
  status: 'draft' | 'pending' | 'in_progress' | 'waiting_parts' | 'completed' | 'invoiced' | 'cancelled';
  title: string;
  description: string;
  partsUsed: PartUsed[];
  laborItems: LaborItem[];
  subtotalParts: number;
  subtotalLabor: number;
  taxRate: number;
  totalCost: number;
  aiGeneratedReceiptHtml?: string;
  aiPromptUsed?: string;
  assignedTechnicianId?: string;
  scheduledDate?: Date;
  startedAt?: Date;
  estimatedCompletionDate?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

---

## Development

### Запуск локально

```bash
# Backend
cd backend
npm install
npm run db:push
npm run db:seed
npm run dev

# Frontend (у новому терміналі)
npm run dev:frontend

# Доступ
Backend:  http://localhost:3001
Frontend: http://localhost:4200
```

### Environment Variables

**Backend** (`.env.local`):
```
DATABASE_URL="file:./prisma/dev.db"
PORT=3001
ALLOWED_ORIGINS=http://localhost:4200,http://localhost:3000
GROQ_API_KEY=<your-key>
GROQ_MODEL=llama-3.3-70b-versatile
TELEGRAM_BOT_TOKEN=<your-token>
```

**Frontend** (`.env.local`):
```
NG_APP_ENV=development
```

---

## Production Deployment

1. Build backend: `npm run build`
2. Build frontend: `npm run build`
3. Deploy обидві папки на сервер
4. Налаштувати reverse proxy (nginx/Apache)
5. Налаштувати CORS для production домену
6. Замінити mock-auth на Firebase Admin SDK

---

## Testing

```bash
# Backend tests
npm run test

# Frontend tests
npm run test

# API manual testing
curl -H "Authorization: Bearer admin-token" http://localhost:3001/api/v1/clients
```

---

## Support

Для питань або проблем див. README.md у кореневій папці.
