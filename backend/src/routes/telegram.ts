import { Router, Request, Response } from 'express';
import { db } from '../db.js';

const router = Router();

/**
 * GET /api/v1/telegram/forms
 * Fetch all pending Telegram forms with status 'submitted'
 * Response: { count: number, forms: TelegramForm[], timestamp: string }
 */
router.get('/forms', async (req: Request, res: Response) => {
  try {
    const forms = await db.telegramForm.findMany({
      where: {
        status: 'submitted',
      },
      include: {
        user: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Transform Prisma response to match frontend interface
    const transformedForms = forms.map((form) => ({
      userId: form.userId,
      userName: form.user.userName || `User ${form.userId}`,
      service: form.service,
      serviceDetails: form.serviceDetails,
      bikeBrand: form.bikeBrand,
      phone: form.phone,
      submittedAt: form.createdAt.toISOString(),
    }));

    return res.json({
      count: transformedForms.length,
      forms: transformedForms,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching Telegram forms:', error);
    return res.status(500).json({ error: 'Failed to fetch forms' });
  }
});

/**
 * POST /api/v1/telegram/forms/:id/mark-processed
 * Mark a single form as completed
 */
router.post('/forms/:id/mark-processed', async (req: Request, res: Response) => {
  try {
    const { id } = req.params as { id: string };

    const updatedForm = await db.telegramForm.update({
      where: { id },
      data: { status: 'completed' },
      include: { user: true },
    });

    return res.json(updatedForm);
  } catch (error) {
    console.error('Error marking form as processed:', error);
    return res.status(500).json({ error: 'Failed to mark form as processed' });
  }
});

/**
 * POST /api/v1/telegram/forms/clear
 * Clear all completed forms
 */
router.post('/forms/clear', async (req: Request, res: Response) => {
  try {
    const result = await db.telegramForm.deleteMany({
      where: {
        status: 'completed',
      },
    });

    return res.json({
      deleted: result.count,
      message: `Deleted ${result.count} completed forms`,
    });
  } catch (error) {
    console.error('Error clearing Telegram forms:', error);
    return res.status(500).json({ error: 'Failed to clear forms' });
  }
});

/**
 * DELETE /api/v1/telegram/forms/:id
 * Delete a specific form
 */
router.delete('/forms/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params as { id: string };

    const deletedForm = await db.telegramForm.delete({
      where: { id },
    });

    return res.json({ success: true, deleted: deletedForm });
  } catch (error) {
    console.error('Error deleting Telegram form:', error);
    return res.status(500).json({ error: 'Failed to delete form' });
  }
});

export default router;
