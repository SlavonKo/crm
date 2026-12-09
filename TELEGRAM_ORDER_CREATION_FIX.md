# Telegram Bot - Исправление создания заказов + Редактирование

## Проблема №1: Создание заказов
При получении заявки от пользователя, которого нет в списке клиентов, выводилось сообщение "Заказ не найден", вместо создания заказа в режиме "вручную".

## Проблема №2: Редактирование заказов
Не было возможности редактировать заказы после их создания.

## Решение
Реализована новая логика в `TelegramFormsDialogService`, которая:

### 1. **Если клиент найден в БД**
   - Навигирует на страницу `/orders/create` с предзаполненными параметрами
   - Позволяет отредактировать заказ перед сохранением (как было раньше)
   - Режим: `clientMode='select'` и `motoMode='select'` (или `'manual'`)

### 2. **Если клиента НЕ найдено** ✅ НОВОЕ
   - **Автоматически создает заказ** как "вручную" с данными из Telegram-формы
   - Заполняет все доступные поля:
     - `manualClientLabel`: имя пользователя из Telegram
     - `manualMotoLabel`: марка и модель мотоцикла
     - `title`: название услуги
     - `description`: описание услуги
   - Устанавливает статус: `PENDING`
   - Навигирует на страницу просмотра созданного заказа (`/orders/{orderId}`)

## Измененные файлы

### 1. `src/app/features/telegram/telegram-forms-dialog.service.ts`
**Основные изменения:**

#### a) Добавлены новые зависимости:
```typescript
import { OrdersStore } from '../orders/orders.store';
import { OrderStatus } from '../../data/enums/order-status.enum';
import { CreateWorkOrderPayload } from '../../data/models/work-order.model';
```

#### b) Метод `processForm()` теперь async:
```typescript
async processForm(form: TelegramForm): Promise<void> {
  // ...
  if (!client) {
    // Новая логика: создаем заказ автоматически
    await this.createManualOrderFromTelegram(form);
    return;
  }
  // Старая логика: навигация на страницу редактирования
  // ...
}
```

#### c) Новый приватный метод `createManualOrderFromTelegram()`:
```typescript
private async createManualOrderFromTelegram(form: TelegramForm): Promise<void>
```

**Что он делает:**
- Парсит имя пользователя: `firstName` и `lastName`
- Парсит марку/модель мотоцикла (с поддержкой Harley-Davidson и других)
- Создает объект `CreateWorkOrderPayload` с:
  - Пустыми `clientId` и `motorcycleId` (режим "вручную")
  - Установленными `manualClientLabel` и `manualMotoLabel`
  - Всеми необходимыми полями заказа (пустые части и работы, налог 20%)
- Вызывает `OrdersStore.create(payload)`
- Логирует успешное создание в консоль
- Навигирует на страницу просмотра заказа

#### d) Дополненный метод `parseBikeBrand()`:
Парсит строку марки/модели мотоцикла в два компонента:
- Специальный случай для Harley-Davidson
- Поддержка вида "Honda CB650R" → `{ make: "Honda", model: "CB650R" }`
- Поддержка просто марки: "Honda" → `{ make: "Honda", model: "" }`

### 2. `src/app/features/modals/telegram-forms-dialog/telegram-forms-dialog.ts`
**Изменение:**
- Метод `createOrderFromForm()` теперь `async`
- Добавлен `await` при вызове `this.formsService.processForm(form)`

```typescript
async createOrderFromForm(form: TelegramForm): Promise<void> {
  await this.formsService.processForm(form);
  this.dialogRef.close();
}
```

## Примеры использования

### Сценарий 1: Новый клиент (не в БД)
```
Telegram-форма:
- userName: "Иван Петров"
- phone: "+380501234567"
- bikeBrand: "Honda CB650R"
- service: "Техническое обслуживание"
- serviceDetails: "Замена масла и фильтров"

Результат:
✓ Заказ автоматически создается
✓ manualClientLabel = "Иван Петров"
✓ manualMotoLabel = "Honda CB650R"
✓ Пользователь видит созданный заказ на странице /orders/{id}
```

### Сценарий 2: Известный клиент (есть в БД)
```
Telegram-форма:
- phone: "+380501234567" (клиент John Doe есть в БД)
- bikeBrand: "CB650R" (есть мотоцикл Honda CB650R)

Результат:
✓ Навигация на /orders/create?clientId=client-1&motorcycleId=moto-1
✓ Пользователь может отредактировать перед сохранением
```

## Техническая детализация

### Payload структура при автоматическом создании:
```typescript
const payload: CreateWorkOrderPayload = {
  clientId: '',                          // Пусто - режим "вручную"
  motorcycleId: '',                      // Пусто - режим "вручную"
  status: OrderStatus.PENDING,           // Статус: ожидание
  title: sanitizeForTitle(form.service), // Название услуги (макс 120 символов)
  description: form.serviceDetails || '', // Описание работ
  
  // Текстовые метки для отображения (когда реального клиента/мото нет)
  manualClientLabel: "Иван Петров",
  manualMotoLabel: "Honda CB650R",
  
  // Инициализация с нулевыми значениями
  partsUsed: [],                    // Детали пусто
  laborItems: [],                   // Работы пусто
  subtotalParts: 0,                 // Сумма деталей: 0
  subtotalLabor: 0,                 // Сумма работ: 0
  taxRate: 0.20,                    // НДС: 20%
  totalCost: 0,                     // Итого: 0
  scheduledDate: new Date(),        // Дата: сегодня
};
```

### Логирование:
```typescript
console.log(`✓ Telegram order created: order-123`, {
  client: "Иван Петров",
  phone: "+380501234567",
  moto: "Honda CB650R",
  service: "Техническое обслуживание",
});
```

## Обработка ошибок

Если при создании заказа произойдет ошибка:
1. Ошибка логируется в консоль: `console.error(...)`
2. Пользователь навигируется на страницу `/orders/create` (fallback)
3. Пользователь может создать заказ вручную через UI

## Компиляция

Проект успешно компилируется:
```
✔ Building...
Application bundle generation complete. [7.937 seconds]
```

## Изменения для редактирования

### 1. Маршрут `:id/edit`
**Файл: `src/app/features/orders/orders.routes.ts`**
```typescript
export const ordersRoutes: Routes = [
  // ...
  {
    path: ':id/edit',  // ← НОВЫЙ МАРШРУТ
    loadComponent: () => import('./order-edit/order-edit').then(m => m.OrderEdit),
  },
  {
    path: ':id',
    loadComponent: () => import('./order-detail/order-detail').then(m => m.OrderDetail),
  },
];
```

### 2. Кнопка редактирования на странице заказа
**Файл: `src/app/features/orders/order-detail/order-detail.html`**
```html
<button mat-stroked-button [routerLink]="['/orders', order.id, 'edit']" class="!rounded-xl gap-2">
  <mat-icon>edit</mat-icon>
  {{ 'orders.edit' | transloco }}
</button>
```

### 3. Логика загрузки и редактирования в компоненте
**Файл: `src/app/features/orders/order-edit/order-edit.ts`**

#### a) Загрузка существующего заказа:
```typescript
ngOnInit(): void {
  const orderId = this.#route.snapshot.paramMap.get('id');
  
  // Если orderId существует - загружаем заказ для редактирования
  if (orderId) {
    const order = this.store.orders().find(o => o.id === orderId);
    if (order) {
      // Заполняем форму данными заказа
      this.form.patchValue({
        clientId, motorcycleId, title, description, ...
      });
      
      // Определяем режимы (select/manual)
      // Восстанавливаем ручные формы (manualClientForm, manualMotoForm)
      return;
    }
  }
  
  // В противном случае - создание нового заказа (существующая логика)
}
```

#### b) Новый метод `parseMotoLabel()`:
Парсит текстовую метку мотоцикла в формате "Honda CB650R 2021 · АА1234ВВ"
- Извлекает марку, модель и год
- Поддерживает Harley-Davidson
- Игнорирует госномер (всё после ·)

#### c) Обновленный метод `onSave()`:
```typescript
async onSave(): Promise<void> {
  const orderId = this.#route.snapshot.paramMap.get('id');
  
  // Если orderId существует - обновляем заказ
  if (orderId) {
    await this.store.update(orderId, payload);
    this.#router.navigate(['/orders', orderId]);
  } else {
    // В противном случае - создаём новый
    await this.store.create(payload);
    this.#router.navigate(['/orders']);
  }
}
```

## Примеры использования

### Поток редактирования заказа:
```
1. Пользователь видит страницу заказа (/orders/order-101)
2. Нажимает кнопку "Редактировать" (Edit)
3. Переходит на /orders/order-101/edit
4. Компонент загружает заказ в форму
5. Пользователь редактирует данные
6. Нажимает кнопку сохранения
7. Заказ обновляется через store.update()
8. Пользователь возвращается на страницу заказа (/orders/order-101)
```

### Поток создания из Telegram (также с редактированием):
```
1. Telegram-бот отправляет форму с неизвестным клиентом
2. Заказ автоматически создается в режиме "вручную"
3. Пользователь видит страницу созданного заказа
4. Может нажать "Редактировать" и доделать его
5. Сохранить изменения
```

## Дальнейшие улучшения (опционально)

1. **Уведомление администратора**: Отправить нотификацию при создании заказа от неизвестного клиента
2. **SMS-подтверждение**: Отправить SMS клиенту с номером заказа и статусом
3. **UI/UX**: Показать toast-сообщение при успешном создании заказа
4. **Аудит**: Отметить заказ флагом "создан из Telegram" для последующего анализа
5. **Объединение клиентов**: Попросить администратора позже связать заказ с существующим клиентом

## Тестирование

Для проверки логики:
1. Откройте диалог Telegram-форм в приложении
2. Отправьте форму с телефоном, которого нет в списке клиентов
3. Ожидается: автоматическое создание заказа и навигация на его страницу
4. В консоли браузера должно быть логирование: `✓ Telegram order created: order-XXX`
