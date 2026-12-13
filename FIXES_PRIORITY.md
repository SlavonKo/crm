# 🔧 ПРИОРИТЕТНЫЕ ИСПРАВЛЕНИЯ - БЫСТРЫЙ СТАРТ

Этот документ содержит конкретный код для исправления **критических проблем** в порядке приоритета.

---

## 1️⃣ ПЕРВОЕ: Удалить Hardcoded Пароли

### Файл: `src/app/core/auth/auth.service.ts`

#### ❌ ТЕКУЩИЙ КОД:
```typescript
import CryptoJS from 'crypto-js';

const STATIC_PASSWORD_HASH = CryptoJS.SHA256('CRM_2026!').toString();
const WHITELIST_EMAILS: Record<string, any> = {
  'kozyrewjacheslav@gmail.com': { displayName: 'Вячеслав К.', uid: 'user-uid-1' },
};

export class AuthService {
  login(email: string, password: string): boolean {
    if (!this.isEmailWhitelisted(email)) return false;
    const hashedPassword = CryptoJS.SHA256(password).toString();
    return hashedPassword === STATIC_PASSWORD_HASH;
  }

  private isEmailWhitelisted(email: string): boolean {
    return email in WHITELIST_EMAILS;
  }
}
```

#### ✅ ИСПРАВЛЕННЫЙ КОД:
```typescript
import { inject, injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@injectable({ providedIn: 'root' })
export class AuthService {
  #http = inject(HttpClient);
  #apiUrl = '/api/v1/auth';

  async login(email: string, password: string): Promise<{ token: string }> {
    // Отправить на backend, который знает правильный пароль
    return firstValueFrom(
      this.#http.post<{ token: string }>(`${this.#apiUrl}/login`, {
        email,
        password,
      })
    );
  }

  async logout(): Promise<void> {
    sessionStorage.removeItem('auth_token');
  }

  getCurrentToken(): string | null {
    return sessionStorage.getItem('auth_token');
  }

  isAuthenticated(): boolean {
    return !!this.getCurrentToken();
  }
}
```

#### 📝 Что изменилось:
- ❌ Удален STATIC_PASSWORD_HASH
- ❌ Удален WHITELIST_EMAILS
- ✅ Все проверки пароля на backend
- ✅ Простое хранение token в sessionStorage
- ✅ Контроль доступа только на backend

---

## 2️⃣ ВТОРОЕ: Реализовать Правильную Auth Валидацию

### Файл: `backend/src/middleware/auth.ts`

#### ❌ ТЕКУЩИЙ КОД:
```typescript
export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(' ')[1];

  const mockUsers: Record<string, any> = {
    'admin-token': { uid: 'admin-001', displayName: 'Admin', role: 'admin' },
    'tech-token': { uid: 'tech-001', displayName: 'Tech', role: 'admin' },
  };

  req.user = mockUsers[token] || {
    uid: 'dev-user-' + Date.now(),
    displayName: 'Dev User',
    role: 'admin',
  };

  next();
};
```

#### ✅ ИСПРАВЛЕННЫЙ КОД:
```typescript
import * as admin from 'firebase-admin';
import { z } from 'zod';

// Инициализировать Firebase admin в index.ts один раз:
// admin.initializeApp({ ... });

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'technician' | 'user';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Missing or invalid Authorization header',
      });
    }

    const token = authHeader.substring(7); // Remove "Bearer "

    // 1. Верифицировать Firebase ID token
    let decodedToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(token);
    } catch (error: any) {
      console.error('Token verification failed:', error.message);
      return res.status(401).json({
        error: 'INVALID_TOKEN',
        message: 'Token is invalid or expired',
      });
    }

    // 2. Получить пользователя из Firebase
    let userRecord;
    try {
      userRecord = await admin.auth().getUser(decodedToken.uid);
    } catch (error: any) {
      return res.status(401).json({
        error: 'USER_NOT_FOUND',
        message: 'User no longer exists',
      });
    }

    // 3. Получить role из custom claims или database
    const role = decodedToken.customClaims?.role || 'user';

    if (!['admin', 'technician', 'user'].includes(role)) {
      return res.status(403).json({
        error: 'INVALID_ROLE',
        message: 'User has invalid role',
      });
    }

    // 4. Прикрепить пользователя к request
    req.user = {
      uid: decodedToken.uid,
      email: userRecord.email || '',
      displayName: userRecord.displayName || 'Unknown',
      role: role as AuthUser['role'],
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'Authentication check failed',
    });
  }
};

// НОВАЯ: Middleware для check roles
export const requireRole = (...roles: AuthUser['role'][]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'UNAUTHORIZED' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'FORBIDDEN',
        message: `Required role: ${roles.join(' or ')}`,
      });
    }

    next();
  };
};
```

#### 📝 Как использовать:
```typescript
// backend/src/routes/orders.ts
import { requireRole } from '../middleware/auth';

router.post(
  '/',
  authMiddleware,
  requireRole('admin', 'technician'),
  validateBody(CreateOrderSchema),
  async (req, res) => {
    // Теперь только admin и technician могут создать заказ
  }
);
```

---

## 3️⃣ ТРЕТЬЕ: Добавить Query Parameter Validation

### Файл: `backend/src/middleware/validation.ts` (СОЗДАТЬ НОВЫЙ)

```typescript
import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

export const validateQuery = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Парсировать и валидировать query параметры
      const validated = schema.parse(req.query);
      req.query = validated as any;
      next();
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Invalid query parameters',
          details: error.errors.map(e => ({
            path: e.path.join('.'),
            message: e.message,
          })),
        });
      }
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Failed to validate query parameters',
      });
    }
  };
};

export const validateBody = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = schema.parse(req.body);
      req.body = validated;
      next();
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Invalid request body',
          details: error.errors.map(e => ({
            path: e.path.join('.'),
            message: e.message,
          })),
        });
      }
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Failed to validate request body',
      });
    }
  };
};
```

### Файл: `backend/src/schemas/zod-schemas.ts` (ОБНОВИТЬ)

```typescript
export const OrdersQuerySchema = z.object({
  status: z.enum([
    'all',
    'draft',
    'pending',
    'in_progress',
    'waiting_parts',
    'completed',
    'invoiced',
    'cancelled',
  ]).default('all'),

  clientId: z.string().uuid('Invalid client ID').optional(),

  from: z.string()
    .refine(val => !isNaN(Date.parse(val)), 'Invalid date format')
    .transform(val => new Date(val))
    .optional(),

  to: z.string()
    .refine(val => !isNaN(Date.parse(val)), 'Invalid date format')
    .transform(val => new Date(val))
    .optional(),

  upcoming: z.string()
    .transform(val => val === 'true')
    .optional(),

  page: z.string()
    .transform(val => parseInt(val, 10))
    .refine(val => val > 0, 'Page must be greater than 0')
    .optional()
    .default('1'),

  limit: z.string()
    .transform(val => parseInt(val, 10))
    .refine(val => val > 0 && val <= 100, 'Limit must be between 1 and 100')
    .optional()
    .default('20'),
});

export const ClientsQuerySchema = z.object({
  search: z.string().max(100).optional(),
  page: z.string()
    .transform(val => parseInt(val, 10))
    .default('1'),
  limit: z.string()
    .transform(val => parseInt(val, 10))
    .default('20'),
});
```

### Файл: `backend/src/routes/orders.ts` (ОБНОВИТЬ)

```typescript
import { validateQuery } from '../middleware/validation';
import { OrdersQuerySchema } from '../schemas/zod-schemas';

router.get(
  '/',
  authMiddleware,
  validateQuery(OrdersQuerySchema),
  async (req: Request, res: Response) => {
    try {
      const { status, clientId, from, to, upcoming, page, limit } = req.query as any;

      const where: any = {};

      if (status !== 'all') {
        where.status = status; // ✅ Гарантированно валидный enum
      }

      if (clientId) {
        where.clientId = clientId; // ✅ Гарантированно UUID
      }

      if (from) {
        where.scheduledDate = { gte: from, ...(to && { lte: to }) };
      }

      const skip = (page - 1) * limit;

      const [orders, total] = await Promise.all([
        db.workOrder.findMany({
          where,
          include: {
            client: { select: { id: true, name: true } },
            motorcycles: { select: { id: true, model: true } },
          },
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        db.workOrder.count({ where }),
      ]);

      res.json({
        data: orders,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      });
    } catch (error: any) {
      console.error('Error fetching orders:', error);
      res.status(500).json({
        error: 'INTERNAL_ERROR',
        message: 'Failed to fetch orders',
      });
    }
  }
);
```

---

## 4️⃣ ЧЕТВЕРТОЕ: Добавить Transactions для Критичных Операций

### Файл: `backend/src/routes/orders.ts` (ОБНОВИТЬ STATUS UPDATE)

#### ❌ НЕПРАВИЛЬНО (Race condition):
```typescript
router.patch('/:id/status', async (req, res) => {
  const order = await db.workOrder.findUnique({ where: { id: req.params.id } });
  
  // ❌ Между findUnique и update, данные могут измениться!
  
  const updated = await db.workOrder.update({
    where: { id: req.params.id },
    data: { status: req.body.status },
  });

  if (updated.status === 'completed' && order.motorcycleId) {
    await db.serviceHistoryEntry.create({
      data: { motorcycleId: order.motorcycleId },
    });
  }
});
```

#### ✅ ИСПРАВЛЕННО (Transaction):
```typescript
router.patch(
  '/:id/status',
  authMiddleware,
  requireRole('admin', 'technician'),
  validateBody(UpdateStatusSchema),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      // ✅ Вся операция в transaction — атомарно!
      const result = await db.$transaction(async tx => {
        // 1. Получить заказ и проверить мотоцикл существует
        const order = await tx.workOrder.findUnique({
          where: { id },
          include: { motorcycle: true },
        });

        if (!order) {
          throw new Error('ORDER_NOT_FOUND');
        }

        // 2. Update статуса
        const updated = await tx.workOrder.update({
          where: { id },
          data: {
            status,
            completedAt: status === 'completed' ? new Date() : null,
            updatedAt: new Date(),
          },
          include: { client: { select: { id: true, name: true } } },
        });

        // 3. Если completed, создать историю (внутри transaction)
        if (status === 'completed' && order.motorcycle) {
          await tx.serviceHistoryEntry.create({
            data: {
              motorcycleId: order.motorcycle.id,
              workOrderId: id,
              completedDate: new Date(),
              description: `Order #${id} completed`,
              servicedHours: order.laborItems?.reduce((sum, item) => sum + item.hours, 0) || 0,
            },
          });
        }

        return updated;
      });

      res.json(result);
    } catch (error: any) {
      console.error('Error updating order status:', error);

      if (error.message === 'ORDER_NOT_FOUND') {
        return res.status(404).json({ error: 'ORDER_NOT_FOUND' });
      }

      res.status(500).json({ error: 'FAILED_TO_UPDATE_STATUS' });
    }
  }
);
```

---

## 5️⃣ ПЯТОЕ: Добавить Soft Delete для Важных Сущностей

### Файл: `backend/prisma/schema.prisma` (ОБНОВИТЬ)

#### ❌ НЕПРАВИЛЬНО:
```prisma
model Client {
  id        String @id @default(cuid())
  name      String
  // ❌ Когда удаляется - данные теряются навсегда
}
```

#### ✅ ИСПРАВЛЕННО:
```prisma
model Client {
  id          String    @id @default(cuid())
  name        String
  phone       String    @unique
  email       String    @unique
  
  // ✅ Soft delete fields
  isDeleted   Boolean   @default(false)
  deletedAt   DateTime?
  deletedBy   String?   // uid пользователя который удалил
  
  motorcycles Motorcycle[]
  workOrders  WorkOrder[] @relation("ClientOrder")
  
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([isDeleted])
}

model Motorcycle {
  id          String    @id @default(cuid())
  clientId    String
  client      Client    @relation(fields: [clientId], references: [id])
  
  model       String
  year        Int
  
  // ✅ Soft delete
  isArchived  Boolean   @default(false)
  archivedAt  DateTime?
  archivedBy  String?
  
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([clientId])
  @@index([isArchived])
}
```

### Создать миграцию:
```bash
cd backend
npx prisma migrate dev --name add_soft_delete_fields
```

### Файл: `backend/src/routes/clients.ts` (ОБНОВИТЬ)

```typescript
// Получить только активных клиентов
router.get('/', authMiddleware, validateQuery(ClientsQuerySchema), async (req, res) => {
  const clients = await db.client.findMany({
    where: { isDeleted: false }, // ✅ Фильтр
    select: { id: true, name: true, phone: true, email: true },
  });
  res.json(clients);
});

// Мягко удалить клиента
router.delete('/:id', authMiddleware, requireRole('admin'), async (req, res) => {
  try {
    const client = await db.client.update({
      where: { id: req.params.id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: req.user!.uid,
      },
    });

    res.json({ message: 'Client archived', client });
  } catch (error: any) {
    res.status(500).json({ error: 'FAILED_TO_DELETE' });
  }
});

// Восстановить клиента
router.post('/:id/restore', authMiddleware, requireRole('admin'), async (req, res) => {
  const client = await db.client.update({
    where: { id: req.params.id },
    data: {
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
    },
  });

  res.json(client);
});
```

---

## 6️⃣ ШЕСТОЕ: Защитить Telegram Routes

### Файл: `backend/src/routes/telegram.ts` (ОБНОВИТЬ)

#### ❌ НЕПРАВИЛЬНО:
```typescript
router.post('/forms/clear', async (req, res) => {
  // 🔴 Любой может удалить все формы!
  const result = await db.telegramForm.deleteMany({
    where: { status: 'completed' },
  });
  res.json({ deleted: result.count });
});
```

#### ✅ ИСПРАВЛЕННО:
```typescript
import { requireRole } from '../middleware/auth';

// Просмотр pending deletion
router.get(
  '/forms/pending-deletion',
  authMiddleware,
  requireRole('admin'),
  async (req: Request, res: Response) => {
    try {
      const forms = await db.telegramForm.findMany({
        where: { isDeleted: false, status: 'completed' },
        select: {
          id: true,
          status: true,
          createdAt: true,
          _count: { select: { data: true } },
        },
        take: 50,
      });

      res.json({ count: forms.length, forms });
    } catch (error) {
      res.status(500).json({ error: 'FAILED_TO_FETCH' });
    }
  }
);

// Soft delete форм
router.post(
  '/forms/delete',
  authMiddleware,
  requireRole('admin'),
  validateBody(DeleteFormsSchema),
  async (req: Request, res: Response) => {
    try {
      const { formIds } = req.body;

      const result = await db.telegramForm.updateMany({
        where: { id: { in: formIds } },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: req.user!.uid,
        },
      });

      // Логировать для audit
      console.log(
        `[AUDIT] Admin ${req.user!.uid} deleted ${result.count} Telegram forms`
      );

      res.json({ message: 'Forms deleted', count: result.count });
    } catch (error: any) {
      console.error('Error deleting forms:', error);
      res.status(500).json({ error: 'FAILED_TO_DELETE' });
    }
  }
);

// Удалить все старые completed формы (admin only)
router.post(
  '/forms/clear-old',
  authMiddleware,
  requireRole('admin'),
  async (req: Request, res: Response) => {
    try {
      // Удалить только completed формы старше 30 дней
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const result = await db.telegramForm.updateMany({
        where: {
          status: 'completed',
          createdAt: { lte: thirtyDaysAgo },
          isDeleted: false,
        },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: req.user!.uid,
        },
      });

      console.log(
        `[AUDIT] Admin ${req.user!.uid} cleared ${result.count} old Telegram forms`
      );

      res.json({ message: 'Old forms cleared', count: result.count });
    } catch (error: any) {
      res.status(500).json({ error: 'FAILED_TO_CLEAR' });
    }
  }
);

// Новый Zod schema
const DeleteFormsSchema = z.object({
  formIds: z.array(z.string().cuid(), {
    errorMap: () => ({ message: 'Invalid form IDs' }),
  }).min(1, 'At least one form ID required'),
});
```

---

## 🚀 КАК ПРИМЕНИТЬ ИСПРАВЛЕНИЯ

### Шаг 1: Создать branch
```bash
git checkout -b fix/security-critical
```

### Шаг 2: Применить исправления по порядку
1. Удалить hardcoded пароли
2. Реализовать auth middleware
3. Добавить query validation
4. Добавить transactions
5. Добавить soft delete
6. Защитить Telegram routes

### Шаг 3: Тестировать каждое исправление
```bash
npm run test
npm run lint
```

### Шаг 4: Создать PR с подробным описанием
```
Title: 🔒 Fix critical security issues

Description:
- Remove hardcoded passwords and email whitelist
- Implement Firebase auth validation
- Add query parameter validation
- Add transaction protection for critical operations
- Implement soft delete for important data
- Add role-based access control

Fixes: #all security issues
```

---

## 📊 ПРОГРЕСС

```
[ ] 1. Удалить hardcoded пароли (src/app/core/auth/auth.service.ts)
[ ] 2. Реализовать auth middleware (backend/src/middleware/auth.ts)
[ ] 3. Добавить query validation (backend/src/middleware/validation.ts)
[ ] 4. Добавить transactions (backend/src/routes/orders.ts)
[ ] 5. Добавить soft delete (backend/prisma/schema.prisma)
[ ] 6. Защитить Telegram routes (backend/src/routes/telegram.ts)
[ ] 7. Запустить тесты
[ ] 8. Создать PR
```

После этих 6 исправлений приложение будет **значительно более безопасным** и готовым к следующему этапу (Phase 2).

