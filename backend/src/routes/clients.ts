import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { validate } from '../middleware/validation.js';
import { notFound, validationError } from '../middleware/error-handler.js';
import { CreateClientSchema, UpdateClientSchema, CreateMotorcycleSchema } from '../schemas/zod-schemas.js';

const router = Router();

/**
 * GET /api/v1/clients
 * List all clients
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const clients = await db.client.findMany({
      include: {
        motorcycles: true,
        workOrders: true,
      },
    });

    res.json(clients);
  } catch (err) {
    console.error('Error fetching clients:', err);
    res.status(500).json({ error: 'Failed to fetch clients' });
  }
});

/**
 * GET /api/v1/clients/:id
 * Get single client
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const client = await db.client.findUnique({
      where: { id },
      include: {
        motorcycles: true,
        workOrders: true,
      },
    });

    if (!client) {
      return notFound(res, 'Client', id);
    }

    res.json(client);
  } catch (err) {
    console.error('Error fetching client:', err);
    res.status(500).json({ error: 'Failed to fetch client' });
  }
});

/**
 * POST /api/v1/clients
 * Create new client
 */
router.post('/', validate(CreateClientSchema), async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    const client = await db.client.create({
      data: {
        firstName: payload.firstName,
        lastName: payload.lastName,
        phone: payload.phone,
        email: payload.email,
        address: payload.address,
        notes: payload.notes,
      },
    });

    res.status(201).json(client);
  } catch (err: any) {
    console.error('Error creating client:', err);
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Client with this phone already exists' });
    }
    res.status(500).json({ error: 'Failed to create client' });
  }
});

/**
 * PATCH /api/v1/clients/:id
 * Update client
 */
router.patch('/:id', validate(UpdateClientSchema), async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const payload = req.body;

    // Check if client exists
    const client = await db.client.findUnique({ where: { id } });
    if (!client) {
      return notFound(res, 'Client', id);
    }

    const updated = await db.client.update({
      where: { id },
      data: {
        firstName: payload.firstName ?? undefined,
        lastName: payload.lastName ?? undefined,
        phone: payload.phone ?? undefined,
        email: payload.email ?? undefined,
        address: payload.address ?? undefined,
        notes: payload.notes ?? undefined,
        updatedAt: new Date(),
      },
      include: {
        motorcycles: true,
      },
    });

    res.json(updated);
  } catch (err: any) {
    console.error('Error updating client:', err);
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Phone number already in use' });
    }
    res.status(500).json({ error: 'Failed to update client' });
  }
});

/**
 * DELETE /api/v1/clients/:id
 * Soft delete - clients cannot be deleted, only archived via motorcycles
 */
router.delete('/:id', (req: Request, res: Response) => {
  res.status(405).json({
    error: 'Clients cannot be deleted. Archive their motorcycles instead.',
  });
});

/**
 * POST /api/v1/clients/:clientId/motorcycles
 * Add motorcycle to client
 */
router.post('/:clientId/motorcycles', async (req: Request, res: Response) => {
  try {
    const clientId = Array.isArray(req.params.clientId) ? req.params.clientId[0] : req.params.clientId;
    const payload = req.body;

    // Add clientId to payload
    const fullPayload = { ...payload, clientId };

    // Validate with Zod
    try {
      CreateMotorcycleSchema.parse(fullPayload);
    } catch (err: any) {
      return res.status(400).json({
        error: 'Validation failed',
        details: err.errors,
      });
    }

    // Verify client exists
    const client = await db.client.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      return notFound(res, 'Client', clientId);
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
        clientId,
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
    console.error('Error adding motorcycle:', err);
    res.status(500).json({ error: 'Failed to add motorcycle' });
  }
});

export default router;
