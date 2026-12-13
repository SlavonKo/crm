# Production Deployment Guide

## Архитектура

```
┌─────────────────────────────────────────────────────────┐
│                     Production                          │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─────────────────────┐         ┌──────────────────┐  │
│  │  Frontend (Nginx)   │         │  Backend (Node)  │  │
│  │  Angular Build      │◄────────┤   Express API    │  │
│  │  dist/start/        │  API    │   Port 3001      │  │
│  │  Port 80/443        │         │                  │  │
│  └─────────────────────┘         └────────┬─────────┘  │
│          ▲                                 │            │
│          │ Static                          │ SQL        │
│          │ (gzip, cache)                   ▼            │
│          │                         ┌──────────────────┐ │
│          │                         │   PostgreSQL     │ │
│          │                         │   Production DB  │ │
│          │                         └──────────────────┘ │
│          │                                              │
│    HTTP/HTTPS                                           │
│    Domain: example.com                                  │
│    SSL: Let's Encrypt / Cloudflare                      │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Вариант 1: Vercel (Frontend) + Railway/Render (Backend)

### Frontend на Vercel ✅ Самый простой вариант

1. **Залить репо на GitHub**
   ```bash
   git push origin main
   ```

2. **Vercel Dashboard**
   - Импортировать проект из GitHub
   - Framework: `Angular`
   - Root Directory: `.` (default)
   - Build Command: `npm run build`
   - Output Directory: `dist/start`

3. **Переменные окружения в Vercel**
   ```
   NG_APP_FIREBASE_API_KEY=...
   NG_APP_FIREBASE_AUTH_DOMAIN=...
   NG_APP_FIREBASE_PROJECT_ID=...
   NG_APP_FIREBASE_STORAGE_BUCKET=...
   NG_APP_FIREBASE_MESSAGING_SENDER_ID=...
   NG_APP_FIREBASE_APP_ID=...
   NG_APP_FIREBASE_MEASUREMENT_ID=...
   NG_APP_ENV=production
   ```

4. **Deploy** — автоматический при push на main

---

### Backend на Railway

1. **Создать проект на railway.app**

2. **Подключить GitHub репо**
   - Connect GitHub account
   - Select repository
   - Authorize

3. **Переменные окружения**
   ```
   NODE_ENV=production
   PORT=3001
   DATABASE_URL=postgresql://user:pass@host:port/dbname
   SERVER_SECRET=your-super-secret-32-char-minimum
   ALLOWED_ORIGINS=https://your-domain.com,https://www.your-domain.com
   GROQ_API_KEY=...
   TELEGRAM_BOT_TOKEN=...
   ```

4. **Настроить start команду**
   - Root Directory: `backend`
   - Build Command: `npm run build`
   - Start Command: `npm run start`

5. **Database**
   - Railway → Add Service → PostgreSQL
   - Connection string автоматически в `DATABASE_URL`

---

## Вариант 2: Docker на VPS (DigitalOcean/AWS/etc)

### Шаг 1: Создать Dockerfile для фронтенда

```dockerfile
# frontend.Dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist/start /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### Шаг 2: Создать Dockerfile для бэкенда

```dockerfile
# backend.Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/dist ./dist
COPY backend/prisma ./prisma
ENV NODE_ENV=production
EXPOSE 3001
CMD ["npm", "run", "start"]
```

### Шаг 3: Docker Compose

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: ${DB_NAME}
    volumes:
      - db_data:/var/lib/postgresql/data
    networks:
      - crm-network

  backend:
    build:
      context: .
      dockerfile: backend.Dockerfile
    ports:
      - "3001:3001"
    environment:
      NODE_ENV: production
      PORT: 3001
      DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@postgres:5432/${DB_NAME}
      SERVER_SECRET: ${SERVER_SECRET}
      ALLOWED_ORIGINS: ${ALLOWED_ORIGINS}
    depends_on:
      - postgres
    networks:
      - crm-network

  frontend:
    build:
      context: .
      dockerfile: frontend.Dockerfile
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /etc/letsencrypt:/etc/letsencrypt:ro  # SSL сертификаты
    networks:
      - crm-network

volumes:
  db_data:

networks:
  crm-network:
    driver: bridge
```

### Шаг 4: Deploy на VPS

```bash
# На сервере
git clone https://github.com/your/repo.git
cd repo

# Создать .env.prod
cat > .env.prod << EOF
DB_USER=crm
DB_PASSWORD=your-secure-password
DB_NAME=motoworkshop
SERVER_SECRET=your-super-secret-32-char-minimum
ALLOWED_ORIGINS=https://your-domain.com
GROQ_API_KEY=...
TELEGRAM_BOT_TOKEN=...
EOF

# Запустить
docker-compose -f docker-compose.prod.yml up -d

# Создать/мигрировать БД
docker-compose exec backend npx prisma migrate deploy
docker-compose exec backend npx prisma db seed
```

---

## Вариант 3: Полный контроль (Nginx + PM2 + PostgreSQL)

### Шаг 1: Подготовить сервер

```bash
# SSH на сервер
ssh root@your-server-ip

# Обновить систему
apt update && apt upgrade -y

# Установить Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
apt install -y nodejs

# Установить PostgreSQL
apt install -y postgresql postgresql-contrib

# Установить Nginx
apt install -y nginx

# Установить PM2
npm install -g pm2
```

### Шаг 2: Настроить базу данных

```bash
# Подключиться к PostgreSQL
sudo -u postgres psql

# В psql:
CREATE DATABASE motoworkshop;
CREATE USER crm_user WITH ENCRYPTED PASSWORD 'your-secure-password';
GRANT ALL PRIVILEGES ON DATABASE motoworkshop TO crm_user;
\q
```

### Шаг 3: Залить код

```bash
# На сервере
cd /var/www
git clone https://github.com/your/repo.git crm
cd crm

# Frontend
npm ci
npm run build

# Backend
cd backend
npm ci --omit=dev
npm run build
npx prisma migrate deploy  # Запустить миграции
npx prisma db seed          # Заполнить данные
cd ..
```

### Шаг 4: Настроить PM2 для Backend

```bash
# Создать ecosystem.config.js в /var/www/crm
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'crm-backend',
    cwd: './backend',
    script: './dist/index.js',
    instances: 2,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3001,
      DATABASE_URL: 'postgresql://crm_user:your-password@localhost:5432/motoworkshop',
      SERVER_SECRET: 'your-super-secret-32-char-minimum',
      ALLOWED_ORIGINS: 'https://your-domain.com',
    },
    error_file: '/var/log/pm2/backend-error.log',
    out_file: '/var/log/pm2/backend-out.log',
  }],
};
EOF

# Запустить
pm2 start ecosystem.config.js

# Автозагрузка при перезагрузке сервера
pm2 startup
pm2 save
```

### Шаг 5: Настроить Nginx для Frontend

```bash
# Создать конфиг Nginx
cat > /etc/nginx/sites-available/crm << 'EOF'
upstream backend {
  server localhost:3001;
}

server {
  listen 80;
  server_name your-domain.com www.your-domain.com;

  # Перенаправить на HTTPS
  return 301 https://$server_name$request_uri;
}

server {
  listen 443 ssl http2;
  server_name your-domain.com www.your-domain.com;

  # SSL сертификаты (Let's Encrypt)
  ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

  # Security headers
  add_header X-Frame-Options "DENY" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header X-XSS-Protection "1; mode=block" always;
  add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

  # Frontend (Angular)
  location / {
    root /var/www/crm/dist/start;
    try_files $uri $uri/ /index.html;
    
    # Cache assets
    location ~* \.(js|css)$ {
      expires 1y;
      add_header Cache-Control "public, immutable";
    }
    
    # HTML без кэша
    location ~* \.html$ {
      expires 0;
      add_header Cache-Control "no-cache, no-store, must-revalidate";
    }
  }

  # API Proxy
  location /api/ {
    proxy_pass http://backend;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
  }

  # Gzip compression
  gzip on;
  gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;
}
EOF

# Активировать сайт
ln -s /etc/nginx/sites-available/crm /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default  # Удалить default

# Проверить конфиг
nginx -t

# Перезагрузить Nginx
systemctl restart nginx
```

### Шаг 6: SSL сертификат (Let's Encrypt)

```bash
# Установить Certbot
apt install -y certbot python3-certbot-nginx

# Получить сертификат
certbot certonly --nginx -d your-domain.com -d www.your-domain.com

# Auto-renewal
systemctl enable certbot.timer
systemctl start certbot.timer
```

---

## Шаг-за-шагом: Database Backup

```bash
# На сервере
# Ежедневный backup в 2 AM
(crontab -l 2>/dev/null; echo "0 2 * * * pg_dump -U crm_user motoworkshop | gzip > /var/backups/db-backup-\$(date +\\%Y\\%m\\%d).sql.gz") | crontab -

# Мониторить размер backups
du -sh /var/backups/*

# Загружать на S3 (опционально)
# apt install awscli
# aws s3 sync /var/backups s3://your-bucket/backups/
```

---

## Мониторинг

### PM2 Plus (платное, но удобно)
```bash
pm2 plus
pm2 install pm2-auto-pull
```

### Бесплатные альтернативы
```bash
# Мониторинг Uptimerobot (https://uptimerobot.com)
# Pingdom (https://www.pingdom.com)
# Datadog (https://www.datadoghq.com)
# Sentry для ошибок (https://sentry.io)
```

---

## Health Checks

```bash
# Проверить frontend
curl https://your-domain.com

# Проверить backend
curl https://your-domain.com/api/health

# Проверить базу
docker exec <container> psql -U crm_user -d motoworkshop -c "SELECT 1;"

# Проверить logs
pm2 logs
docker-compose logs -f backend
```

---

## Troubleshooting

### "502 Bad Gateway"
```bash
# Проверить backend запущен
pm2 status

# Проверить logs
pm2 logs crm-backend

# Проверить port 3001 открыт
netstat -tlnp | grep 3001
```

### "Database connection refused"
```bash
# Проверить PostgreSQL запущен
systemctl status postgresql

# Проверить connection string
psql postgresql://crm_user:password@localhost:5432/motoworkshop
```

### "CORS errors"
```bash
# Проверить ALLOWED_ORIGINS в .env
# Проверить Access-Control-Allow-Origin headers
curl -I -H "Origin: https://your-domain.com" https://your-domain.com/api/health
```

---

## Скорость оптимизация

1. **Frontend (Vercel CDN автоматически)**
   - Lazy loading компонентов
   - Code splitting (уже настроено)
   - Image optimization

2. **Backend (Node.js)**
   - Database индексы
   - Кэширование (Redis опционально)
   - API rate limiting

3. **Database**
   - Индексы на часто запрашиваемых полях
   - Connection pooling (pgBouncer)
   - Регулярные VACUUM/ANALYZE

---

## Следующие шаги

1. Выбрать вариант деплойта (Vercel+Railway / Docker / VPS)
2. Следовать инструкциям выше
3. Запустить PRODUCTION_CHECKLIST.md
4. Настроить мониторинг
5. Настроить backups
6. Провести финальное тестирование

---

**Удачи с деплойментом! 🚀**
