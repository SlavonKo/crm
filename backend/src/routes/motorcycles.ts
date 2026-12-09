import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { validate } from '../middleware/validation.js';
import { notFound } from '../middleware/error-handler.js';
import { CreateMotorcycleSchema, UpdateMotorcycleSchema } from '../schemas/zod-schemas.js';

const router = Router();

/**
 * POST /api/v1/clients/:clientId/motorcycles
 * Add motorcycle to client
 */
router.post('/', validate(CreateMotorcycleSchema), async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    // Verify client exists
    const client = await db.client.findUnique({
      where: { id: payload.clientId },
    });

    if (!client) {
      return notFound(res, 'Client', payload.clientId);
    }

    // Check if VIN is unique
    const existingMoto = await db.motorcycle.findUnique({
      where: { vin: payload.vin },
    });

    if (existingMoto) {
      return res.status(409).json({ error: 'Motorcycle with this VIN already exists' });
    }

    const motorcycle = await db.motorcycle.create({
      data: {
        clientId: payload.clientId,
        vin: payload.vin,
        make: payload.make,
        model: payload.model,
        year: payload.year,
        type: payload.type,
        color: payload.color,
        currentMileage: payload.currentMileage,
        licensePlate: payload.licensePlate,
      },
    });

    res.status(201).json(motorcycle);
  } catch (err: any) {
    console.error('Error creating motorcycle:', err);
    res.status(500).json({ error: 'Failed to create motorcycle' });
  }
});

/**
 * GET /api/v1/motorcycles/:id
 * Get single motorcycle with service history
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const motorcycle = await db.motorcycle.findUnique({
      where: { id },
      include: {
        serviceHistory: true,
        workOrders: true,
      },
    });

    if (!motorcycle) {
      return notFound(res, 'Motorcycle', id);
    }

    res.json(motorcycle);
  } catch (err) {
    console.error('Error fetching motorcycle:', err);
    res.status(500).json({ error: 'Failed to fetch motorcycle' });
  }
});

/**
 * PATCH /api/v1/motorcycles/:id
 * Update motorcycle
 */
router.patch('/:id', validate(UpdateMotorcycleSchema), async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const payload = req.body;

    // Check if motorcycle exists
    const motorcycle = await db.motorcycle.findUnique({ where: { id } });
    if (!motorcycle) {
      return notFound(res, 'Motorcycle', id);
    }

    // Check VIN uniqueness if changed
    if (payload.vin && payload.vin !== motorcycle.vin) {
      const existing = await db.motorcycle.findUnique({ where: { vin: payload.vin } });
      if (existing) {
        return res.status(409).json({ error: 'VIN already in use' });
      }
    }

    const updated = await db.motorcycle.update({
      where: { id },
      data: {
        vin: payload.vin ?? undefined,
        make: payload.make ?? undefined,
        model: payload.model ?? undefined,
        year: payload.year ?? undefined,
        type: payload.type ?? undefined,
        color: payload.color ?? undefined,
        currentMileage: payload.currentMileage ?? undefined,
        licensePlate: payload.licensePlate ?? undefined,
        updatedAt: new Date(),
      },
      include: {
        serviceHistory: true,
      },
    });

    res.json(updated);
  } catch (err) {
    console.error('Error updating motorcycle:', err);
    res.status(500).json({ error: 'Failed to update motorcycle' });
  }
});

/**
 * POST /api/v1/motorcycles/:id/archive
 * Archive motorcycle
 */
router.post('/:id/archive', async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    // Check if motorcycle exists
    const motorcycle = await db.motorcycle.findUnique({ where: { id } });
    if (!motorcycle) {
      return notFound(res, 'Motorcycle', id);
    }

    const archived = await db.motorcycle.update({
      where: { id },
      data: {
        isArchived: true,
        archivedAt: new Date(),
        updatedAt: new Date(),
      },
    });

    res.json(archived);
  } catch (err) {
    console.error('Error archiving motorcycle:', err);
    res.status(500).json({ error: 'Failed to archive motorcycle' });
  }
});

export default router;
