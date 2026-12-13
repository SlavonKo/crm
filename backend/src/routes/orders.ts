import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { validate } from '../middleware/validation.js';
import { notFound } from '../middleware/error-handler.js';
import {
  CreateWorkOrderSchema,
  UpdateWorkOrderSchema,
  UpdateWorkOrderStatusSchema,
  AttachAiReceiptSchema,
} from '../schemas/zod-schemas.js';
import { calculateOrderTotals } from '../services/order-calculator.js';

const router = Router();

/**
 * GET /api/v1/orders
 * List work orders with optional filters
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, clientId, from, to, upcoming } = req.query;

    let where: any = {};

    if (status && status !== 'all') {
      where.status = String(status);
    }

    if (clientId) {
      where.clientId = String(clientId);
    }

    if (from || to) {
      where.scheduledDate = {};
      if (from) where.scheduledDate.gte = new Date(String(from));
      if (to) where.scheduledDate.lte = new Date(String(to));
    }

    let orders = await db.workOrder.findMany({
      where,
      include: {
        client: true,
        motorcycle: true,
        partsUsed: true,
        laborItems: true,
        assignedTechnician: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Filter upcoming if requested
    if (upcoming === 'true') {
      const now = new Date();
      const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      orders = orders.filter((order) => {
        if (
          order.status === 'completed' ||
          order.status === 'invoiced' ||
          order.status === 'cancelled'
        ) {
          return false;
        }

        const dates = [order.scheduledDate, order.estimatedCompletionDate].filter(Boolean) as Date[];
        return dates.some((d) => d >= now && d <= sevenDaysLater);
      });
    }

    res.json(orders);
  } catch (err) {
    console.error('Error fetching orders:', err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

/**
 * POST /api/v1/orders
 * Create work order
 */
router.post('/', validate(CreateWorkOrderSchema), async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    // Calculate totals
    const totals = calculateOrderTotals(payload.partsUsed, payload.laborItems, payload.taxRate);

    // Validate that clientId and motorcycleId are provided
    if (!payload.clientId || payload.clientId.trim() === '') {
      return res.status(400).json({ error: 'clientId is required' });
    }

    if (!payload.motorcycleId || payload.motorcycleId.trim() === '') {
      return res.status(400).json({ error: 'motorcycleId is required' });
    }

    // Create order with parts and labor
    const order = await db.workOrder.create({
      data: {
        clientId: payload.clientId,
        motorcycleId: payload.motorcycleId,
        status: payload.status || 'draft',
        title: payload.title,
        description: payload.description,
        subtotalParts: totals.subtotalParts,
        subtotalLabor: totals.subtotalLabor,
        taxRate: payload.taxRate,
        totalCost: totals.totalCost,
        assignedTechnicianId: payload.assignedTechnicianId,
        manualClientLabel: payload.manualClientLabel,
        manualMotoLabel: payload.manualMotoLabel,
        scheduledDate: payload.scheduledDate,
        startedAt: payload.startedAt,
        estimatedCompletionDate: payload.estimatedCompletionDate,

        // Create related parts
        partsUsed: {
          create: totals.partsUsed.map((part: any) => ({
            inventoryItemId: part.inventoryItemId || undefined,
            sku: part.sku,
            name: part.name,
            quantity: part.quantity,
            unitPrice: part.unitPrice,
            total: part.total,
          })),
        },

        // Create related labor items
        laborItems: {
          create: totals.laborItems.map((labor: any) => ({
            description: labor.description,
            technicianName: labor.technicianName,
            hours: labor.hours,
            ratePerHour: labor.ratePerHour,
            total: labor.total,
          })),
        },
      },
      include: {
        client: true,
        motorcycle: true,
        partsUsed: true,
        laborItems: true,
      },
    });

    console.log(`✓ Order created successfully: ${order.id}`, {
      client: order.client?.firstName,
      moto: order.motorcycle?.make,
      status: order.status,
    });

    res.status(201).json(order);
  } catch (err: any) {
    console.error('Error creating order:', err);
    res.status(500).json({ error: 'Failed to create order', details: err.message });
  }
});

/**
 * GET /api/v1/orders/:id
 * Get single order
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const order = await db.workOrder.findUnique({
      where: { id },
      include: {
        client: true,
        motorcycle: true,
        partsUsed: {
          include: {
            inventoryItem: true,
          },
        },
        laborItems: true,
        assignedTechnician: true,
      },
    });

    if (!order) {
      return notFound(res, 'Work Order', id);
    }

    res.json(order);
  } catch (err) {
    console.error('Error fetching order:', err);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

/**
 * PATCH /api/v1/orders/:id
 * Update work order
 */
router.patch('/:id', validate(UpdateWorkOrderSchema), async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const payload = req.body;

    // Check if order exists
    const order = await db.workOrder.findUnique({
      where: { id },
      include: {
        partsUsed: true,
        laborItems: true,
      },
    });

    if (!order) {
      return notFound(res, 'Work Order', id);
    }

    // If parts or labor are provided, recalculate totals
    let totals = {
      partsUsed: order.partsUsed,
      laborItems: order.laborItems,
      subtotalParts: order.subtotalParts,
      subtotalLabor: order.subtotalLabor,
      totalCost: order.totalCost,
    };

    if (payload.partsUsed || payload.laborItems) {
      totals = calculateOrderTotals(
        payload.partsUsed || order.partsUsed,
        payload.laborItems || order.laborItems,
        payload.taxRate || order.taxRate
      ) as any;

      // Delete existing parts and labor
      await db.partUsed.deleteMany({ where: { workOrderId: id } });
      await db.laborItem.deleteMany({ where: { workOrderId: id } });

      // Create new ones
      await Promise.all([
        ...totals.partsUsed.map((part) =>
          db.partUsed.create({
            data: {
              workOrderId: id,
              inventoryItemId: part.inventoryItemId || undefined,
              sku: part.sku,
              name: part.name,
              quantity: part.quantity,
              unitPrice: part.unitPrice,
              total: part.total,
            },
          })
        ),
        ...totals.laborItems.map((labor) =>
          db.laborItem.create({
            data: {
              workOrderId: id,
              description: labor.description,
              technicianName: labor.technicianName,
              hours: labor.hours,
              ratePerHour: labor.ratePerHour,
              total: labor.total,
            },
          })
        ),
      ]);
    }

    const updated = await db.workOrder.update({
      where: { id },
      data: {
        status: payload.status ?? undefined,
        title: payload.title ?? undefined,
        description: payload.description ?? undefined,
        taxRate: payload.taxRate ?? undefined,
        subtotalParts: totals.subtotalParts,
        subtotalLabor: totals.subtotalLabor,
        totalCost: totals.totalCost,
        assignedTechnicianId: payload.assignedTechnicianId ?? undefined,
        manualClientLabel: payload.manualClientLabel ?? undefined,
        manualMotoLabel: payload.manualMotoLabel ?? undefined,
        scheduledDate: payload.scheduledDate ?? undefined,
        startedAt: payload.startedAt ?? undefined,
        estimatedCompletionDate: payload.estimatedCompletionDate ?? undefined,
        updatedAt: new Date(),
      },
      include: {
        client: true,
        motorcycle: true,
        partsUsed: true,
        laborItems: true,
      },
    });

    res.json(updated);
  } catch (err) {
    console.error('Error updating order:', err);
    res.status(500).json({ error: 'Failed to update order' });
  }
});

/**
 * PATCH /api/v1/orders/:id/status
 * Update order status (with business logic)
 */
router.patch('/:id/status', validate(UpdateWorkOrderStatusSchema), async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { status } = req.body;

    // Check if order exists
    const order = await db.workOrder.findUnique({
      where: { id },
      include: {
        motorcycle: true,
      },
    });

    if (!order) {
      return notFound(res, 'Work Order', id);
    }

    // Update order status
    const updated = await db.workOrder.update({
      where: { id },
      data: {
        status,
        completedAt: status === 'completed' ? new Date() : undefined,
        updatedAt: new Date(),
      },
      include: {
        client: true,
        motorcycle: true,
        partsUsed: true,
        laborItems: true,
      },
    });

    // If status is completed, add to service history
    if (status === 'completed' && order.motorcycle) {
      await db.serviceHistoryEntry.create({
        data: {
          motorcycleId: order.motorcycleId,
          orderId: id,
          date: new Date(),
          mileageAtService: order.motorcycle.currentMileage,
          description: order.title,
        },
      });
    }

    res.json(updated);
  } catch (err) {
    console.error('Error updating order status:', err);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

/**
 * PATCH /api/v1/orders/:id/ai-receipt
 * Attach AI-generated receipt
 */
router.patch('/:id/ai-receipt', validate(AttachAiReceiptSchema), async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { receiptHtml, promptUsed } = req.body;

    const order = await db.workOrder.findUnique({ where: { id } });
    if (!order) {
      return notFound(res, 'Work Order', id);
    }

    const updated = await db.workOrder.update({
      where: { id },
      data: {
        aiGeneratedReceiptHtml: receiptHtml,
        aiPromptUsed: promptUsed,
        updatedAt: new Date(),
      },
    });

    res.json(updated);
  } catch (err) {
    console.error('Error attaching receipt:', err);
    res.status(500).json({ error: 'Failed to attach receipt' });
  }
});

/**
 * POST /api/v1/orders/:id/send-receipt-telegram
 * Send AI-generated receipt to client via Telegram bot
 */
router.post('/:id/send-receipt-telegram', async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { receiptHtml, clientId } = req.body;

    // Find order
    const order = await db.workOrder.findUnique({
      where: { id },
      include: {
        client: true,
      },
    });

    if (!order) {
      return notFound(res, 'Work Order', id);
    }

    // Find client and get Telegram ID
    const client = await db.client.findUnique({
      where: { id: clientId || order.clientId },
    });

    if (!client) {
      return res.status(400).json({
        error: 'Client not found',
      });
    }

    // Get telegram session by phone number (we don't have direct relation)
    const telegramSession = await db.telegramSession.findFirst({
      where: { phone: client.phone },
      orderBy: { createdAt: 'desc' },
      take: 1,
    });

    if (!telegramSession?.phone) {
      return res.status(400).json({
        error: 'Client Telegram contact not found. Please ensure client has interacted with the bot.',
      });
    }

    // Get the TelegramUser to get the actual telegram chat ID
    const telegramUser = await db.telegramUser.findUnique({
      where: { id: telegramSession.userId },
    });

    if (!telegramUser?.chatId) {
      return res.status(400).json({
        error: 'Client Telegram chat ID not found.',
      });
    }

    const telegramUserId = telegramUser.chatId;

    // Try to send receipt via Telegram bot
    try {
      const TelegramBot = (await import('node-telegram-bot-api')).default;
      const botToken = process.env.TELEGRAM_BOT_TOKEN;

      if (!botToken) {
        throw new Error('TELEGRAM_BOT_TOKEN not configured');
      }

      const bot = new TelegramBot(botToken, { polling: false });

      // Convert HTML receipt to plain text message
      // In production, could also send as HTML or convert to image/PDF
      const textMessage = `📋 Розписка для замовлення #${order.id}\n\n` +
        `Послуга: ${order.title}\n` +
        `Вартість: ${order.totalCost} UAH\n\n` +
        `Дякуємо! 😊`;

      // Send message to Telegram
      await bot.sendMessage(telegramUserId, textMessage, { parse_mode: 'HTML' });

      // Also send the HTML as a file document if possible
      if (receiptHtml) {
        const receiptFile = Buffer.from(receiptHtml, 'utf-8');
        await bot.sendDocument(telegramUserId, receiptFile, {
          caption: `HTML розписка для замовлення #${order.id}`,
        } as any);
      }

      // Update order with receipt send info
      await db.workOrder.update({
        where: { id },
        data: {
          receiptSentAt: new Date(),
          receiptSentVia: 'telegram',
          updatedAt: new Date(),
        },
      });

      res.json({
        success: true,
        message: 'Receipt sent to Telegram successfully',
        telegramUserId,
      });
    } catch (botErr: any) {
      console.error('Error sending via Telegram bot:', botErr);
      
      // If bot fails, still mark it as attempted
      await db.workOrder.update({
        where: { id },
        data: {
          receiptSentAt: new Date(),
          receiptSentVia: 'telegram_failed',
          updatedAt: new Date(),
        },
      });

      res.status(500).json({
        error: 'Failed to send receipt via Telegram bot',
        details: botErr.message,
      });
    }
  } catch (err: any) {
    console.error('Error in send-receipt-telegram:', err);
    res.status(500).json({
      error: 'Failed to send receipt to Telegram',
      details: err.message,
    });
  }
});

export default router;
