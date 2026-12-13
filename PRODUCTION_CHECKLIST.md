# Production Deployment Checklist

## 🔐 Безопасность

### Environment Variables
- [ ] Все секреты (ключи API, БД, JWT) переведены в переменные окружения
- [ ] `.env.local` и `.env.local.example` НЕ коммитятся (проверить `.gitignore`)
- [ ] На production сервере установлены переменные:
  - Frontend (NG_APP_*):
    - `NG_APP_FIREBASE_API_KEY`
    - `NG_APP_FIREBASE_AUTH_DOMAIN`
    - `NG_APP_FIREBASE_PROJECT_ID`
    - `NG_APP_FIREBASE_STORAGE_BUCKET`
    - `NG_APP_FIREBASE_MESSAGING_SENDER_ID`
    - `NG_APP_FIREBASE_APP_ID`
    - `NG_APP_FIREBASE_MEASUREMENT_ID`
    - `NG_APP_ENV=production`
  - Backend:
    - `DATABASE_URL` (PostgreSQL/MySQL connection string)
    - `PORT` (default 3001)
    - `NODE_ENV=production`
    - `SERVER_SECRET` (для JWT, минимум 32 символа)
    - `ALLOWED_ORIGINS` (домены клиентов, разделены запятой)
    - `GROQ_API_KEY` (если используется)
    - `TELEGRAM_BOT_TOKEN` (если используется)

### CORS & Headers
- [ ] `ALLOWED_ORIGINS` на бэкенде настроен на реальные домены (не `*`)
- [ ] HTTPS включен на production
- [ ] Установлены security headers:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY` (или `SAMEORIGIN`)
  - `X-XSS-Protection: 1; mode=block`
  - `Strict-Transport-Security: max-age=31536000`

### Authentication
- [ ] JWT токены подписаны с `SERVER_SECRET`
- [ ] Токены имеют TTL (time-to-live)
- [ ] Refresh tokens реализованы (если нужны)
- [ ] Пароли хешированы (bcrypt или аналог)
- [ ] 2FA/TOTP включен (если используется)

### API Security
- [ ] Rate limiting настроен (например, 100 запросов/мин на IP)
- [ ] Input validation используется Zod на фронте и бэке
- [ ] SQL injection защита (Prisma защищает автоматически)
- [ ] CSRF tokens для POST/PUT/DELETE (если нужны)

---

## 🏗️ Build & Deployment

### Frontend Build
- [ ] `npm run build` успешно выполняется без ошибок
- [ ] Build размер приемлем (~1-2 MB gzipped)
- [ ] Все assets скопированы в `dist/start/`
- [ ] Source maps исключены из production build (проверить `angular.json`)
- [ ] Environment переменные подставлены в build

### Backend Build
- [ ] `cd backend && npm run build` успешно выполняется
- [ ] Выход в `backend/dist/`
- [ ] TypeScript ошибок нет

### Docker (если используется)
- [ ] Dockerfile для фронтенда (nginx + Angular build)
- [ ] Dockerfile для бэкенда (Node.js)
- [ ] `.dockerignore` исключает `node_modules`, `.git` и т.д.
- [ ] Docker Compose для локального тестирования prod-конфига

### Hosting Options
**Frontend:**
- Vercel, Netlify, AWS S3 + CloudFront, GCS
- Nginx/Apache на выделенном сервере

**Backend:**
- Heroku, Railway, Render, AWS EC2/ECS, DigitalOcean
- Выделенный сервер (VPS)

---

## 🗄️ Database

### Setup
- [ ] Database (PostgreSQL/MySQL) создана и настроена
- [ ] `DATABASE_URL` указывает на production БД
- [ ] Backups настроены (ежедневные или по требованию)
- [ ] SSL connection для БД включена

### Migrations
- [ ] Все `prisma/migrations/*` залиты в git
- [ ] Миграции запущены: `prisma migrate deploy`
- [ ] Schema актуальна: `npx prisma db verify`

### Performance
- [ ] Индексы созданы на часто запрашиваемых полях
- [ ] Query time логируется и монitorится
- [ ] Connection pooling настроен (если нужно)

---

## 📡 Deployment Architecture

### Frontend Serving
- [ ] Настроены правильные MIME types (`.js` → `application/javascript`)
- [ ] Gzip compression включен
- [ ] Cache headers правильно установлены:
  - HTML: `Cache-Control: no-cache, must-revalidate`
  - JS/CSS: `Cache-Control: public, max-age=31536000` (с hash в имени)
  - Assets: зависит от типа

### Backend API
- [ ] Запускается через process manager (PM2, systemd, Docker)
- [ ] Мониторится и перезапускается при сбое
- [ ] Логируется (stdout → файл или централизованный логер)
- [ ] Health check endpoint работает: `GET /api/health`

### Load Balancing (если нужно)
- [ ] Несколько инстансов бэкенда за load balancer (nginx, HAProxy)
- [ ] Session/token persistent (не зависит от инстанса)

---

## 🔍 Monitoring & Logging

### Logging
- [ ] Backend логирует все ошибки и важные события
- [ ] Логи хранятся в файле или централизованном логере (ELK, Datadog)
- [ ] Уровни логирования: ERROR, WARN, INFO, DEBUG

### Monitoring
- [ ] Uptime мониторится (Uptimerobot, Pingdom)
- [ ] Error rate отслеживается
- [ ] Database performance отслеживается
- [ ] API latency отслеживается
- [ ] Alerts настроены для критических ошибок

### Analytics (Optional)
- [ ] Firebase Analytics включен (если используется)
- [ ] Error tracking: Sentry, LogRocket
- [ ] Performance monitoring: Google Analytics, Datadog

---

## 🧪 Testing Before Deployment

### Manual Testing
- [ ] Все основные workflows протестированы:
  - Логин/логаут
  - Создание заказа
  - Редактирование заказа
  - Добавление клиента
  - Работа с инвентарем
  - Календарь
- [ ] Мобильная версия работает (Responsive Design)
- [ ] AI-features работают (если используются)
- [ ] Telegram бот работает (если используется)

### API Testing
- [ ] Все endpoints возвращают правильные status codes
- [ ] Error responses имеют правильный формат
- [ ] Пагинация работает
- [ ] Фильтры работают
- [ ] Сортировка работает

### Cross-browser Testing
- [ ] Chrome/Edge
- [ ] Firefox
- [ ] Safari
- [ ] Mobile browsers (iOS Safari, Chrome Android)

### Performance Testing
- [ ] Lighthouse score > 80
- [ ] Page load time < 3s
- [ ] API response time < 200ms (средний случай)
- [ ] Database queries оптимизированы

---

## 📋 Configuration Files to Review

### Frontend
- [ ] `angular.json` — правильные paths и конфигурация
- [ ] `tsconfig.json` — правильные компилер настройки
- [ ] `tailwind.config.js` — production settings
- [ ] `.env.local` — реальные production переменные

### Backend
- [ ] `tsconfig.json` — правильные компилер настройки
- [ ] `src/index.ts` — правильный PORT и конфигурация
- [ ] `prisma/schema.prisma` — правильно настроена для production DB
- [ ] `.env.local` — реальные production переменные

### DevOps
- [ ] `docker-compose.yml` (если используется)
- [ ] `.dockerignore`
- [ ] `nginx.conf` (если используется)
- [ ] `systemd` unit file (если используется)
- [ ] `.github/workflows/` (если используется CI/CD)

---

## 🚀 Deployment Steps

### 1. Pre-deployment
```bash
# Проверить все переменные окружения
# Убедиться, что все чувствительные данные в .env.local (не в коде)
# Запустить локальный build и тесты

npm run build  # Frontend
cd backend && npm run build && cd ..  # Backend
```

### 2. Database Migration
```bash
cd backend
DATABASE_URL="<production_db_url>" npx prisma migrate deploy
cd ..
```

### 3. Deploy Frontend
```bash
# Залить `dist/start/` на статик хостинг (Vercel, Netlify, S3, etc.)
# Или залить на nginx сервер
```

### 4. Deploy Backend
```bash
# Залить код на сервер
# Установить зависимости: npm install --omit=dev
# Запустить: npm run start (или через PM2/Docker)
```

### 5. Post-deployment
```bash
# Проверить health endpoint: GET /api/health
# Проверить логирование
# Проверить мониторинг
# Проверить основные workflows
```

---

## 🔄 CI/CD Pipeline (GitHub Actions Example)

```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node
        uses: actions/setup-node@v3
        with:
          node-version: '20'
      
      - name: Install & Build Frontend
        run: npm install && npm run build
      
      - name: Install & Build Backend
        run: cd backend && npm install && npm run build && cd ..
      
      - name: Deploy Frontend
        run: # Deploy to Vercel/Netlify/etc
        env:
          DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}
      
      - name: Deploy Backend
        run: # Deploy to Heroku/Railway/etc
        env:
          DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}
```

---

## 📞 Rollback Plan

- [ ] Способ быстро откатиться на предыдущую версию
- [ ] Database backup перед миграцией
- [ ] Feature flags для постепенного rollout новых фич
- [ ] Разработанный процесс у команды (документировано)

---

## ✅ Final Checklist

- [ ] Все пункты выше завершены
- [ ] Тестирование на staging окончено
- [ ] Backups созданы
- [ ] Мониторинг включен
- [ ] Команда проинформирована о деплойменте
- [ ] Запланировано время для быстрой помощи в случае проблем
- [ ] Post-deployment check-in запланирован через 24 часа

---

## 📚 Дополнительные ресурсы

- [Angular Production Build Guide](https://angular.io/guide/deployment)
- [Node.js Production Best Practices](https://nodejs.org/en/docs/guides/nodejs-web-app-hosting/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Firebase Production Setup](https://firebase.google.com/docs/hosting/how-it-works)
- [Prisma Production Guide](https://www.prisma.io/docs/guides/deployment)
