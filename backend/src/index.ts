/**
 * MotoWorkshop CRM Backend
 * Express.js REST API + Telegram Bot Integration
 */

import express from 'express';
import cors from 'cors';
import TelegramBot from 'node-telegram-bot-api';
import QRCode from 'qrcode';
import { db } from './db.js';
import { errorHandler } from './middleware/error-handler.js';
import { authMiddleware, optionalAuth } from './middleware/auth.js';

// Import routes
import clientsRouter from './routes/clients.js';
import motorcyclesRouter from './routes/motorcycles.js';
import ordersRouter from './routes/orders.js';
import inventoryRouter from './routes/inventory.js';
import calendarRouter from './routes/calendar.js';
import aiRouter from './routes/ai.js';
import authRouter from './routes/auth.js';
import telegramRouter from './routes/telegram.js';

const PORT = process.env.PORT || 3001;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:4200,http://localhost:3000').split(',');
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const SKIP_TELEGRAM_INIT = process.env.SKIP_TELEGRAM_INIT === 'true';

// ═══════════════════════════════════════════════════════════════════════════════
// EXPRESS APP SETUP
// ═══════════════════════════════════════════════════════════════════════════════

const app = express();

// Middleware
app.use(express.json());
app.use(
  cors({
    origin: ALLOWED_ORIGINS,
    credentials: true,
  })
);

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ═══════════════════════════════════════════════════════════════════════════════
// ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

// Public routes
app.use('/api/v1/auth', authRouter);

// Protected routes
app.use('/api/v1/clients', authMiddleware, clientsRouter);
app.use('/api/v1/motorcycles', authMiddleware, motorcyclesRouter);
app.use('/api/v1/orders', authMiddleware, ordersRouter);
app.use('/api/v1/inventory', authMiddleware, inventoryRouter);
app.use('/api/v1/calendar', authMiddleware, calendarRouter);
app.use('/api/v1/ai', authMiddleware, aiRouter);
app.use('/api/v1/telegram', authMiddleware, telegramRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling
app.use(errorHandler);

// ═══════════════════════════════════════════════════════════════════════════════
// TELEGRAM BOT
// ═══════════════════════════════════════════════════════════════════════════════

async function startTelegramBot() {
  if (!TOKEN) {
    console.warn('⚠️  Telegram bot token not provided. Bot disabled.');
    return;
  }

  try {
    const bot = new TelegramBot(TOKEN, { polling: true });

    bot.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id;

      try {
        const qrText = `https://t.me/${(await bot.getMe()).username}`;
        const qrCode = await QRCode.toString(qrText, {
          type: 'terminal',
          width: 20,
        });

        bot.sendMessage(
          chatId,
          `Welcome to MotoWorkshop CRM Bot!\n\n${qrCode}\n\nScan to interact with the bot.`
        );
      } catch (err) {
        console.error('Error generating QR:', err);
        bot.sendMessage(chatId, 'Welcome to MotoWorkshop CRM Bot!');
      }
    });

    console.log('✅ Telegram bot started');
  } catch (err) {
    console.error('❌ Telegram bot failed to start:', err);
    console.warn('⚠️  Continuing without Telegram bot');
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════════

(async () => {
  try {
    console.log('🔧 Initializing backend...');

    // Start server FIRST
    app.listen(PORT, () => {
      console.log(`✅ Backend server running on http://localhost:${PORT}`);
      console.log(`📡 CORS allowed origins: ${ALLOWED_ORIGINS.join(', ')}`);
      console.log(`📚 API Base: http://localhost:${PORT}/api/v1`);
      console.log(`🏥 Health check: http://localhost:${PORT}/api/health`);
    });

    // Then try to start Telegram bot (non-blocking)
    if (!SKIP_TELEGRAM_INIT) {
      startTelegramBot().catch(err => {
        console.error('❌ Telegram bot initialization failed (non-blocking):', err);
      });
    } else {
      console.log('⏭️  Skipping Telegram initialization');
    }
  } catch (err) {
    console.error('❌ Failed to start backend:', err);
    process.exit(1);
  }
})();
