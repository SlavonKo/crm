import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { validate } from '../middleware/validation.js';
import { notFound } from '../middleware/error-handler.js';
import { CreateCalendarEventSchema, UpdateCalendarEventSchema } from '../schemas/zod-schemas.js';

const router = Router();

/**
 * GET /api/v1/calendar
 * Get calendar events (supports date range filtering)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { from, to, technicianId } = req.query;

    let where: any = {};

    if (from || to) {
      where.start = {};
      if (from) where.start.gte = new Date(String(from));
      if (to) where.start.lte = new Date(String(to));
    }

    if (technicianId) {
      where.technicianId = String(technicianId);
    }

    const events = await db.calendarEvent.findMany({
      where,
      include: {
        workOrder: true,
        client: true,
        motorcycle: true,
        technician: true,
      },
      orderBy: { start: 'asc' },
    });

    res.json(events);
  } catch (err) {
    console.error('Error fetching calendar events:', err);
    res.status(500).json({ error: 'Failed to fetch calendar events' });
  }
});

/**
 * POST /api/v1/calendar
 * Create calendar event
 */
router.post('/', validate(CreateCalendarEventSchema), async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    const event = await db.calendarEvent.create({
      data: {
        orderId: payload.orderId,
        clientId: payload.clientId,
        motorcycleId: payload.motorcycleId,
        technicianId: payload.technicianId,
        title: payload.title,
        start: new Date(payload.start),
        end: new Date(payload.end),
        color: payload.color,
        notes: payload.notes,
      },
      include: {
        workOrder: true,
        client: true,
        motorcycle: true,
        technician: true,
      },
    });

    res.status(201).json(event);
  } catch (err) {
    console.error('Error creating calendar event:', err);
    res.status(500).json({ error: 'Failed to create calendar event' });
  }
});

/**
 * PATCH /api/v1/calendar/:id
 * Update calendar event
 */
router.patch('/:id', validate(UpdateCalendarEventSchema), async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const payload = req.body;

    // Check if event exists
    const event = await db.calendarEvent.findUnique({ where: { id } });
    if (!event) {
      return notFound(res, 'Calendar Event', id);
    }

    const updated = await db.calendarEvent.update({
      where: { id },
      data: {
        orderId: payload.orderId ?? undefined,
        clientId: payload.clientId ?? undefined,
        motorcycleId: payload.motorcycleId ?? undefined,
        technicianId: payload.technicianId ?? undefined,
        title: payload.title ?? undefined,
        start: payload.start ? new Date(payload.start) : undefined,
        end: payload.end ? new Date(payload.end) : undefined,
        color: payload.color ?? undefined,
        notes: payload.notes ?? undefined,
        updatedAt: new Date(),
      },
      include: {
        workOrder: true,
        client: true,
        motorcycle: true,
        technician: true,
      },
    });

    res.json(updated);
  } catch (err) {
    console.error('Error updating calendar event:', err);
    res.status(500).json({ error: 'Failed to update calendar event' });
  }
});

/**
 * DELETE /api/v1/calendar/:id
 * Delete calendar event
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const event = await db.calendarEvent.findUnique({ where: { id } });
    if (!event) {
      return notFound(res, 'Calendar Event', id);
    }

    await db.calendarEvent.delete({ where: { id } });

    res.json({ message: 'Event deleted', id });
  } catch (err) {
    console.error('Error deleting calendar event:', err);
    res.status(500).json({ error: 'Failed to delete calendar event' });
  }
});

export default router;
