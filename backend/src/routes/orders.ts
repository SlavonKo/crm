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

    res.status(201).json(order);
  } catch (err: any) {
    console.error('Error creating order:', err);
    res.status(500).json({ error: 'Failed to create order' });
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
      );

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

export default router;
