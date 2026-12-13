/**
 * Telegram Bot Handler with Menu System & Forms
 * 
 * Features:
 * - Main menu with service categories
 * - Multi-step forms for collecting user information
 * - Session management for user state tracking
 * - Admin notifications when forms are submitted
 * - Navigation between menu and forms
 */

import TelegramBot from 'node-telegram-bot-api';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as db from './db-service.js';

// ─── Types ────────────────────────────────────────────────────────────────

type DialogState = 
  | 'main_menu'
  | 'service_selected'
  | 'asking_service_details'
  | 'asking_bike_brand'
  | 'asking_phone'
  | 'form_complete';

interface UserSession {
  userId: number;
  chatId: number;
  userName: string;
  state: DialogState;
  selectedService: string | null;
  serviceDetails: string | null;
  bikeBrand: string | null;
  phone: string | null;
  createdAt: Date;
}

interface ServiceCategory {
  id: string;
  name: string;
  icon: string;
  requiresDetails: boolean;
}

// ─── Config ───────────────────────────────────────────────────────────────

const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    id: 'maintenance',
    name: '🔧 Техническое обслуживание',
    icon: '🔧',
    requiresDetails: true,
  },
  {
    id: 'repair',
    name: '🔩 Ремонт мотоциклов',
    icon: '🔩',
    requiresDetails: true,
  },
  {
    id: 'painting',
    name: '🎨 Кузовные работы',
    icon: '🎨',
    requiresDetails: true,
  },
  {
    id: 'equipment',
    name: '📡 Установка/доработка оборудования',
    icon: '📡',
    requiresDetails: true,
  },
  {
    id: 'preparation',
    name: '⚙️ Подготовка к сезону',
    icon: '⚙️',
    requiresDetails: false,
  },
  {
    id: 'wheel_repair',
    name: '🛞 Ремонт дисков',
    icon: '🛞',
    requiresDetails: false,
  },
  {
    id: 'fuel_system',
    name: '⛽ Ремонт/настройка топливной',
    icon: '⛽',
    requiresDetails: false,
  },
];

// ─── Global State ─────────────────────────────────────────────────────────

let bot: TelegramBot | null = null;
let botInitializing = false;
// Keep in-memory session cache for fast access during active conversations
const userSessionsCache = new Map<number, { state: string; selectedService: string | null; serviceDetails: string | null; bikeBrand: string | null; phone: string | null; }>();

// ─── Logging ──────────────────────────────────────────────────────────────

const logsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const logFile = path.join(logsDir, `telegram-${new Date().toISOString().split('T')[0]}.log`);

function logMessage(message: string): void {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] ${message}\n`;
  
  console.log(`[telegram-bot] ${message}`);
  
  try {
    fs.appendFileSync(logFile, logEntry, 'utf8');
  } catch (err) {
    console.error('[telegram-bot] Error writing to log file:', err);
  }
}

// ─── Session Management ───────────────────────────────────────────────────

async function createOrGetSession(userId: number, chatId: number, userName: string) {
  // Check cache first
  if (userSessionsCache.has(userId)) {
    return userSessionsCache.get(userId)!;
  }

  // Load from database
  await db.createOrGetTelegramUser(userId, chatId, userName);
  let session = await db.getTelegramSession(userId);

  if (!session) {
    session = await db.createTelegramSession(userId, 'main_menu');
  }

  // Cache in memory
  const cachedSession = {
    state: session.state,
    selectedService: session.selectedService,
    serviceDetails: session.serviceDetails,
    bikeBrand: session.bikeBrand,
    phone: session.phone,
  };
  userSessionsCache.set(userId, cachedSession);

  return cachedSession;
}

async function updateCachedSession(userId: number, data: any) {
  const cached = userSessionsCache.get(userId);
  if (cached) {
    Object.assign(cached, data);
  }
  // Persist to database
  await db.updateTelegramSession(userId, data);
}

async function clearTelegramSession(userId: number): Promise<void> {
  userSessionsCache.delete(userId);
  await db.clearTelegramSession(userId);
}

// ─── Menu Building ────────────────────────────────────────────────────────

function buildMainMenuKeyboard(): TelegramBot.SendMessageOptions {
  const buttons = SERVICE_CATEGORIES.map(cat => [{ text: cat.name }]);
  
  return {
    reply_markup: {
      keyboard: buttons,
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  } as TelegramBot.SendMessageOptions;
}

function buildNavigationKeyboard(): TelegramBot.SendMessageOptions {
  return {
    reply_markup: {
      keyboard: [[{ text: '📋 Главное меню' }]],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  } as TelegramBot.SendMessageOptions;
}

// ─── Message Handlers ─────────────────────────────────────────────────────

async function handleMainMenu(chatId: number, session: any): Promise<void> {
  if (!bot) return;

  const message = `
👋 Привет!

Выберите вид услуги:
`.trim();

  try {
    await bot.sendMessage(chatId, message, buildMainMenuKeyboard());
    session.state = 'main_menu';
  } catch (err) {
    logMessage(`✗ Error sending main menu: ${err}`);
  }
}

async function handleServiceSelected(
  chatId: number,
  userId: number,
  session: any,
  selectedText: string
): Promise<void> {
  if (!bot) return;

  const service = SERVICE_CATEGORIES.find(s => s.name === selectedText);
  if (!service) {
    logMessage(`✗ Service not found for text: ${selectedText}`);
    return;
  }

  session.selectedService = service.name;
  session.state = 'service_selected';
  await updateCachedSession(userId, { selectedService: service.name, state: 'service_selected' });

  if (service.requiresDetails) {
    session.state = 'asking_service_details';
    await updateCachedSession(userId, { state: 'asking_service_details' });
    
    const message = `
Вы выбрали: ${service.name}

Пожалуйста, опишите подробнее, что нужно сделать:
    `.trim();

    try {
      await bot.sendMessage(chatId, message, buildNavigationKeyboard());
    } catch (err) {
      logMessage(`✗ Error asking service details: ${err}`);
    }
  } else {
    // Skip details, go directly to bike brand
    session.state = 'asking_bike_brand';
    await updateCachedSession(userId, { state: 'asking_bike_brand' });
    
    const message = `
Вы выбрали: ${service.name}

Укажите марку и модель вашего мотоцикла:
    `.trim();

    try {
      await bot.sendMessage(chatId, message, buildNavigationKeyboard());
    } catch (err) {
      logMessage(`✗ Error asking bike brand: ${err}`);
    }
  }
}

async function handleServiceDetails(
  chatId: number,
  userId: number,
  session: any,
  details: string
): Promise<void> {
  if (!bot) return;

  session.serviceDetails = details;
  session.state = 'asking_bike_brand';
  await updateCachedSession(userId, { serviceDetails: details, state: 'asking_bike_brand' });

  const message = `
✓ Спасибо!

Теперь укажите марку и модель вашего мотоцикла:
  `.trim();

  try {
    await bot.sendMessage(chatId, message, buildNavigationKeyboard());
  } catch (err) {
    logMessage(`✗ Error asking bike brand: ${err}`);
  }
}

async function handleBikeBrand(
  chatId: number,
  userId: number,
  session: any,
  brand: string
): Promise<void> {
  if (!bot) return;

  session.bikeBrand = brand;
  session.state = 'asking_phone';
  await updateCachedSession(userId, { bikeBrand: brand, state: 'asking_phone' });

  const message = `
✓ Спасибо!

Поделитесь своим номером телефона:
  `.trim();

  try {
    await bot.sendMessage(chatId, message, buildNavigationKeyboard());
  } catch (err) {
    logMessage(`✗ Error asking phone: ${err}`);
  }
}

async function handlePhoneSubmitted(
  chatId: number,
  userId: number,
  session: any,
  phone: string
): Promise<void> {
  if (!bot) return;

  session.phone = phone;
  session.state = 'form_complete';

  // Save form to database
  try {
    await db.submitTelegramForm(userId, {
      service: session.selectedService || '',
      serviceDetails: session.serviceDetails,
      bikeBrand: session.bikeBrand,
      phone: phone,
    });

    logMessage(`✓ Form submitted by user ${userId}: ${JSON.stringify({
      service: session.selectedService,
      details: session.serviceDetails,
      bike: session.bikeBrand,
      phone: phone,
    })}`);
  } catch (err) {
    logMessage(`✗ Error saving form to database: ${err}`);
  }

  const message = `
✓ Спасибо за обращение!

Ваша заявка отправлена.
Свяжемся с Вами в ближайшее время.

Детали заявки:
• Услуга: ${session.selectedService}
${session.serviceDetails ? `• Детали: ${session.serviceDetails}` : ''}
• Мотоцикл: ${session.bikeBrand}
• Телефон: ${phone}
  `.trim();

  try {
    await bot.sendMessage(chatId, message, buildMainMenuKeyboard());

    // Reset session state
    session.state = 'main_menu';
    session.selectedService = null;
    session.serviceDetails = null;
    session.bikeBrand = null;
    session.phone = null;
    await updateCachedSession(userId, session);
  } catch (err) {
    logMessage(`✗ Error sending form completion message: ${err}`);
  }
}

async function handleBackToMenu(chatId: number, userId: number, session: any): Promise<void> {
  // Reset session state
  session.state = 'main_menu';
  session.selectedService = null;
  session.serviceDetails = null;
  session.bikeBrand = null;
  session.phone = null;
  await updateCachedSession(userId, session);

  await handleMainMenu(chatId, session);
}


// ─── Public API ───────────────────────────────────────────────────────────

export async function initTelegramBot(token: string): Promise<TelegramBot | null> {
  if (botInitializing) {
    logMessage('⚠ Bot initialization already in progress, waiting...');
    // Use Promise.race to avoid indefinite waiting with a timeout
    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    const checkInterval = async () => {
      for (let i = 0; i < 50; i++) {  // Max 5 seconds (50 * 100ms)
        if (!botInitializing) break;
        await sleep(100);
      }
    };
    await checkInterval();
    
    if (bot) {
      return bot;
    }
    logMessage('⚠ Bot initialization timeout, returning null');
    return null;
  }

  if (bot) {
    logMessage('⚠ Bot already initialized, returning existing instance');
    return bot;
  }

  botInitializing = true;

  try {
    bot = new TelegramBot(token, { polling: true });
    logMessage('Telegram bot instance created with polling enabled');

    // Handle /start command
    bot.onText(/\/start/, async (msg: TelegramBot.Message) => {
      const chatId = msg.chat.id;
      const userId = msg.from?.id;
      const userName = msg.from?.first_name || 'User';

      if (!userId) return;

      logMessage(`/start command received from user ${userId} (${userName})`);

      const session = await createOrGetSession(userId, chatId, userName);
      await handleMainMenu(chatId, session);
    });

    // Handle any message
    bot.on('message', async (msg: TelegramBot.Message) => {
      const chatId = msg.chat.id;
      const userId = msg.from?.id;
      const text = msg.text || '';

      if (!userId || !text || text.startsWith('/')) {
        return;
      }

      logMessage(`📨 Message from user ${userId}: "${text}"`);

      const session = await createOrGetSession(userId, chatId, msg.from?.first_name || 'User');

      // Handle "Главное меню" (Back to Main Menu)
      if (text === '📋 Главное меню') {
        await handleBackToMenu(chatId, userId, session);
        return;
      }

      // Route based on current state
      switch (session.state) {
        case 'main_menu':
          const service = SERVICE_CATEGORIES.find(s => s.name === text);
          if (service) {
            await handleServiceSelected(chatId, userId, session, text);
          } else {
            logMessage(`⚠ Unknown service selection: ${text}`);
          }
          break;

        case 'asking_service_details':
          await handleServiceDetails(chatId, userId, session, text);
          break;

        case 'asking_bike_brand':
          await handleBikeBrand(chatId, userId, session, text);
          break;

        case 'asking_phone':
          await handlePhoneSubmitted(chatId, userId, session, text);
          break;

        default:
          logMessage(`⚠ Unexpected state for user ${userId}: ${session.state}`);
      }
    });

    // Handle errors
    bot.on('polling_error', (error: Error) => {
      logMessage(`✗ Polling error: ${error.message}`);
      
      if (error.message.includes('404')) {
        logMessage('⚠ 404 Not Found - Invalid bot token or token blocked by Telegram');
        logMessage('→ Check TELEGRAM_BOT_TOKEN in environment variables');
        logMessage('→ Set SKIP_TELEGRAM_INIT=true to disable Telegram bot');
        // Stop polling to prevent spam
        if (bot) {
          bot.stopPolling().catch(() => {
            // Ignore errors during stop
          });
        }
        return;
      }
      
      if (error.message.includes('409') || error.message.includes('terminated by other getUpdates')) {
        logMessage('⚠ Detected multiple polling instances. This may happen during development.');
        logMessage('→ Status endpoint: GET /api/telegram/status');
        logMessage('→ Check bot status via frontend before restarting.');
        logMessage('→ If problem persists, restart the server with: npm run dev');
        // Stop polling to prevent further 409 errors
        if (bot) {
          bot.stopPolling().catch(() => {
            // Ignore errors during stop
          });
        }
      }
    });

    logMessage('✓ Telegram bot initialized successfully');

    return bot;
  } catch (err) {
    logMessage(`✗ Failed to initialize Telegram bot: ${err}`);
    botInitializing = false;
    return null;
  } finally {
    if (bot) {
      botInitializing = false;
    }
  }
}

export function getTelegramBot(): TelegramBot | null {
  return bot;
}

export async function stopTelegramBot(): Promise<void> {
  if (bot) {
    try {
      logMessage('Stopping bot polling...');
      await bot.stopPolling();
      logMessage('✓ Bot stopped');
      bot = null;
      botInitializing = false;
    } catch (err: unknown) {
      logMessage(`✗ Error stopping bot: ${err}`);
      bot = null;
      botInitializing = false;
    }
  }
}

// ─── Getters for Admin Dashboard ──────────────────────────────────────────

export async function getSubmittedForms() {
  return db.getAllTelegramForms();
}

export async function getTelegramFormsByStatus(status: string) {
  return db.getTelegramFormsByStatus(status);
}
