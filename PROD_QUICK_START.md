# Production Quick Start (TL;DR)

## 🎯 Что нужно для прода

### ✅ Код
- [x] Frontend builds без ошибок: `npm run build`
- [x] Backend builds без ошибок: `cd backend && npm run build`
- [ ] Все sensitive data в `.env.local` (не в коде)
- [ ] `.gitignore` исключает `.env.local`

### ✅ Security
- [ ] Все environment переменные установлены на сервере
- [ ] HTTPS включен (Let's Encrypt / Cloudflare)
- [ ] CORS правильно настроен (не используешь `*`)
- [ ] JWT токены подписаны с `SERVER_SECRET`
- [ ] Пароли хешированы

### ✅ Database
- [ ] PostgreSQL/MySQL создана и рабочая
- [ ] Миграции запущены: `prisma migrate deploy`
- [ ] Backups настроены (ежедневные)

### ✅ Deployment
Выбери **один** вариант:

**Вариант A: Easiest (5 минут)**
```
Frontend → Vercel
Backend → Railway
Database → Railway PostgreSQL
```

**Вариант B: Docker (15 минут)**
```
Docker Compose на VPS
Все в одном месте
```

**Вариант C: Full Control (1 час)**
```
Nginx + PM2 + PostgreSQL на VPS
Максимальный контроль
```

---

## 🚀 Вариант A: Vercel + Railway (Recommended)

### 1️⃣ Frontend (Vercel) — 3 минуты

```bash
# 1. Push на GitHub
git push origin main

# 2. На vercel.com → Import Project
# Select: Repository
# Framework: Angular
# Build Command: npm run build
# Output: dist/start

# 3. Add Environment Variables:
NG_APP_FIREBASE_API_KEY=...
NG_APP_FIREBASE_AUTH_DOMAIN=...
NG_APP_FIREBASE_PROJECT_ID=...
NG_APP_FIREBASE_STORAGE_BUCKET=...
NG_APP_FIREBASE_MESSAGING_SENDER_ID=...
NG_APP_FIREBASE_APP_ID=...
NG_APP_FIREBASE_MEASUREMENT_ID=...
NG_APP_ENV=production

# 4. Deploy (автоматический)
```

**Результат:** `https://your-project.vercel.app`

---

### 2️⃣ Backend (Railway) — 3 минуты

```bash
# 1. На railway.app → Create New Project

# 2. Connect GitHub
# Select repository
# Select branch: main

# 3. Add PostgreSQL Service
# Railway → Add Service → PostgreSQL

# 4. Environment Variables:
NODE_ENV=production
PORT=3001
DATABASE_URL=<автоматически из PostgreSQL>
SERVER_SECRET=your-super-secret-32-chars
ALLOWED_ORIGINS=https://your-domain.vercel.app
GROQ_API_KEY=...
TELEGRAM_BOT_TOKEN=...

# 5. Configure Root Directory: backend
# Build: npm run build
# Start: npm run start
```

**Результат:** `https://your-project.up.railway.app`

---

### 3️⃣ Connecting Frontend to Backend

Оба развернуты. Они найдут друг друга? ✅ Да, если правильно настроить CORS.

Backend `ALLOWED_ORIGINS`:
```
https://your-project.vercel.app,https://your-project.up.railway.app
```

Frontend поделится своим origin автоматически.

**Готово! Это все.** ✅

---

## 🐳 Вариант B: Docker на VPS

### Шаг 1: Арендовать VPS (DigitalOcean, AWS, Hetzner)
- Ubuntu 22.04
- 2GB RAM минимум
- IP адрес или domain

### Шаг 2: SSH и подготовка

```bash
ssh root@your-vps-ip

# Обновить
apt update && apt upgrade -y

# Установить Docker
apt install -y docker.io docker-compose

# Начать Docker
systemctl start docker
systemctl enable docker

# Возьми код
cd /opt
git clone https://github.com/your/repo.git crm
cd crm
```

### Шаг 3: Env файлы

```bash
# .env.prod
DB_USER=crm
DB_PASSWORD=your-secure-password-here
DB_NAME=motoworkshop
SERVER_SECRET=your-super-secret-32-chars-minimum
ALLOWED_ORIGINS=https://your-domain.com
GROQ_API_KEY=...
TELEGRAM_BOT_TOKEN=...
```

### Шаг 4: Запустить

```bash
docker-compose -f docker-compose.prod.yml up -d

# Мигрировать БД
docker-compose -f docker-compose.prod.yml exec backend npx prisma migrate deploy
docker-compose -f docker-compose.prod.yml exec backend npm run db:seed

# Проверить статус
docker-compose -f docker-compose.prod.yml ps
```

**Готово!** 

- Frontend: `http://your-vps-ip`
- Backend: `http://your-vps-ip:3001/api`

### Добавить HTTPS (Let's Encrypt)

```bash
apt install -y certbot
certbot certonly --standalone -d your-domain.com

# Добавить сертификаты в docker-compose.yml
# volumes:
#   - /etc/letsencrypt:/etc/letsencrypt:ro
```

---

## 🖥️ Вариант C: VPS с Nginx + PM2

### Быстро:

```bash
ssh root@your-vps-ip

# Система
apt update && apt upgrade -y
apt install -y nodejs postgresql nginx

# Node package manager
npm install -g pm2

# PostgreSQL
sudo -u postgres psql -c "CREATE DATABASE motoworkshop;"
sudo -u postgres psql -c "CREATE USER crm_user WITH ENCRYPTED PASSWORD 'your-password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE motoworkshop TO crm_user;"

# Код
cd /var/www
git clone https://github.com/your/repo.git crm
cd crm

# Build
npm ci && npm run build
cd backend && npm ci --omit=dev && npm run build && npx prisma migrate deploy && cd ..

# Start backend с PM2
pm2 start ecosystem.config.js

# Nginx для frontend
# (см. DEPLOYMENT_GUIDE.md)

# SSL
certbot certonly --nginx -d your-domain.com
```

---

## 📋 Before Deployment Checklist

- [ ] `npm run build` без ошибок
- [ ] `cd backend && npm run build` без ошибок
- [ ] Все API endpoints работают локально
- [ ] Мобильная версия работает
- [ ] `.env.local` НЕ в .gitignore — исправить!
- [ ] `ALLOWED_ORIGINS` правильный
- [ ] Database backup готов
- [ ] Мониторинг включен
- [ ] Team уведомлена о деплойменте

---

## 🆘 If Something Goes Wrong

```bash
# Проверить статус
pm2 status
docker ps
systemctl status postgresql

# Логи
pm2 logs
docker logs <container>
journalctl -u nginx -f

# Перезагрузить
pm2 restart all
docker-compose restart
systemctl restart nginx

# Откатиться
git revert HEAD
npm run build
docker-compose restart
```

---

## 📞 Во время/после деплойта

1. **Проверить frontend**: откроется ли сайт?
2. **Проверить backend**: `curl /api/health`
3. **Проверить БД**: есть ли данные?
4. **Проверить функционал**: работает ли логин?
5. **Мониторить** первый час

---

## 🎉 Поздравляем!

Твое приложение теперь в production! 🚀

**Дальше:**
- Настроить мониторинг (Sentry, Datadog)
- Настроить alerts
- Регулярные backups
- Performance optimization

---

**Нужна помощь?** Смотри:
- `DEPLOYMENT_GUIDE.md` — подробные инструкции
- `PRODUCTION_CHECKLIST.md` — полный чек-лист
- `ARCHITECTURE.md` — архитектура приложения
