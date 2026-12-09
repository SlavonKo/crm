import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { validate } from '../middleware/validation.js';
import { notFound } from '../middleware/error-handler.js';
import {
  CreateInventoryItemSchema,
  UpdateInventoryItemSchema,
  AdjustInventorySchema,
} from '../schemas/zod-schemas.js';

const router = Router();

/**
 * GET /api/v1/inventory
 * List inventory items with optional filters
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { search, lowStock } = req.query;

    let where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: String(search), mode: 'insensitive' } },
        { sku: { contains: String(search), mode: 'insensitive' } },
        { brand: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    if (lowStock === 'true') {
      // This is a computed filter - we'll do it in-memory
    }

    const items = await db.inventoryItem.findMany({ where });

    // Filter low stock if requested
    const result =
      lowStock === 'true'
        ? items.filter((item) => item.quantity <= item.minThreshold)
        : items;

    res.json(result);
  } catch (err) {
    console.error('Error fetching inventory:', err);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

/**
 * GET /api/v1/inventory/:id
 * Get single inventory item
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const item = await db.inventoryItem.findUnique({
      where: { id },
      include: { partsUsed: true },
    });

    if (!item) {
      return notFound(res, 'Inventory Item', id);
    }

    res.json(item);
  } catch (err) {
    console.error('Error fetching inventory item:', err);
    res.status(500).json({ error: 'Failed to fetch inventory item' });
  }
});

/**
 * POST /api/v1/inventory
 * Create inventory item
 */
router.post('/', validate(CreateInventoryItemSchema), async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    // Check SKU uniqueness
    const existing = await db.inventoryItem.findUnique({
      where: { sku: payload.sku },
    });

    if (existing) {
      return res.status(409).json({ error: 'SKU already exists' });
    }

    const item = await db.inventoryItem.create({
      data: {
        name: payload.name,
        sku: payload.sku,
        category: payload.category,
        brand: payload.brand,
        quantity: payload.quantity,
        minThreshold: payload.minThreshold,
        unitPrice: payload.unitPrice,
        location: payload.location,
        supplierName: payload.supplierName,
        supplierContact: payload.supplierContact,
      },
    });

    res.status(201).json(item);
  } catch (err) {
    console.error('Error creating inventory item:', err);
    res.status(500).json({ error: 'Failed to create inventory item' });
  }
});

/**
 * PATCH /api/v1/inventory/:id
 * Update inventory item
 */
router.patch('/:id', validate(UpdateInventoryItemSchema), async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const payload = req.body;

    // Check if item exists
    const item = await db.inventoryItem.findUnique({ where: { id } });
    if (!item) {
      return notFound(res, 'Inventory Item', id);
    }

    // Check SKU uniqueness if changed
    if (payload.sku && payload.sku !== item.sku) {
      const existing = await db.inventoryItem.findUnique({
        where: { sku: payload.sku },
      });
      if (existing) {
        return res.status(409).json({ error: 'SKU already in use' });
      }
    }

    const updated = await db.inventoryItem.update({
      where: { id },
      data: {
        name: payload.name ?? undefined,
        sku: payload.sku ?? undefined,
        category: payload.category ?? undefined,
        brand: payload.brand ?? undefined,
        quantity: payload.quantity ?? undefined,
        minThreshold: payload.minThreshold ?? undefined,
        unitPrice: payload.unitPrice ?? undefined,
        location: payload.location ?? undefined,
        supplierName: payload.supplierName ?? undefined,
        supplierContact: payload.supplierContact ?? undefined,
        updatedAt: new Date(),
      },
    });

    res.json(updated);
  } catch (err) {
    console.error('Error updating inventory item:', err);
    res.status(500).json({ error: 'Failed to update inventory item' });
  }
});

/**
 * DELETE /api/v1/inventory/:id
 * Delete inventory item
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const item = await db.inventoryItem.findUnique({ where: { id } });
    if (!item) {
      return notFound(res, 'Inventory Item', id);
    }

    await db.inventoryItem.delete({ where: { id } });

    res.json({ message: 'Item deleted', id });
  } catch (err: any) {
    console.error('Error deleting inventory item:', err);
    if (err.code === 'P2003') {
      return res.status(409).json({ error: 'Cannot delete item in use by work orders' });
    }
    res.status(500).json({ error: 'Failed to delete inventory item' });
  }
});

/**
 * PATCH /api/v1/inventory/:id/adjust
 * Adjust quantity
 */
router.patch('/:id/adjust', validate(AdjustInventorySchema), async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { delta } = req.body;

    const item = await db.inventoryItem.findUnique({ where: { id } });
    if (!item) {
      return notFound(res, 'Inventory Item', id);
    }

    const newQuantity = Math.max(0, item.quantity + delta);

    const updated = await db.inventoryItem.update({
      where: { id },
      data: {
        quantity: newQuantity,
        lastRestockedAt: delta > 0 ? new Date() : item.lastRestockedAt,
        updatedAt: new Date(),
      },
    });

    res.json(updated);
  } catch (err) {
    console.error('Error adjusting inventory:', err);
    res.status(500).json({ error: 'Failed to adjust inventory' });
  }
});

export default router;
