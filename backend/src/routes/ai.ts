import { Router, Request, Response } from 'express';
import axios from 'axios';
import { validate } from '../middleware/validation.js';
import { AiRequestSchema } from '../schemas/zod-schemas.js';

const router = Router();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// System prompts
const SYSTEM_PROMPTS: Record<string, string> = {
  'work-order-draft': `
You are an expert moto-workshop assistant. The user will describe repair work in natural language.
Your task is to return a valid JSON object that matches this TypeScript interface exactly:

interface AiWorkOrderDraft {
  title: string;            // short, max 80 chars
  description: string;      // detailed description of all work
  laborItems: Array<{
    description: string;
    technicianName: string; // use "TBD" if not mentioned
    hours: number;          // positive float
    ratePerHour: number;    // positive float, estimate if unknown
  }>;
  partsUsed: Array<{
    sku: string;            // empty string if unknown
    name: string;
    quantity: number;       // positive integer
    unitPrice: number;      // estimate if unknown
  }>;
  notes?: string;
}

Return ONLY the JSON object, no markdown, no explanation.`,

  'receipt-html': `
You are a professional billing assistant for a moto workshop.
Generate a clean, print-ready HTML receipt based on the order data provided.
Return only the HTML fragment (not a full page), starting with a <div>.
Include: client name, motorcycle info, parts used, labor items, subtotals, tax, and total cost.`,

  'diagnostic-summary': `
You are a moto-workshop diagnostic assistant.
The user will describe symptoms or issues. Summarize possible causes and recommended actions
in plain text (max 200 words). Return only the summary text.`,
};

/**
 * Helper: Call Groq API
 */
async function callGroq(
  schema: string,
  userPrompt: string,
  context?: Record<string, unknown>
): Promise<{ data: unknown; rawText: string; tokensUsed: number; modelUsed: string }> {
  if (!GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY not configured');
  }

  const systemPrompt = SYSTEM_PROMPTS[schema];
  if (!systemPrompt) {
    throw new Error(`Unknown AI schema: ${schema}`);
  }

  const contextBlock = context ? `\n\nContext:\n${JSON.stringify(context, null, 2)}` : '';

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt + contextBlock },
  ];

  const groqBody: Record<string, unknown> = {
    model: GROQ_MODEL,
    temperature: 0.3,
    messages,
    ...(schema === 'work-order-draft' ? { response_format: { type: 'json_object' } } : {}),
  };

  const response = await axios.post(GROQ_URL, groqBody, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
  });

  const rawText: string = response.data.choices[0].message.content.trim();
  const data: unknown =
    schema === 'work-order-draft' ? JSON.parse(rawText) : rawText;

  return {
    data,
    rawText,
    tokensUsed: response.data.usage.total_tokens,
    modelUsed: response.data.model,
  };
}

/**
 * POST /api/v1/ai/work-order-draft
 * Generate work order draft from natural language
 */
router.post('/work-order-draft', async (req: Request, res: Response) => {
  try {
    const { userPrompt, context } = req.body;

    if (!userPrompt || typeof userPrompt !== 'string') {
      return res.status(400).json({ error: 'userPrompt is required' });
    }

    const result = await callGroq('work-order-draft', userPrompt, context);

    res.json(result);
  } catch (err: any) {
    console.error('AI work-order-draft error:', err.message);
    const statusCode = err.response?.status || 502;
    const message = err.response?.data?.error?.message || err.message;
    res.status(statusCode).json({ error: message });
  }
});

/**
 * POST /api/v1/ai/receipt-html
 * Generate HTML receipt
 */
router.post('/receipt-html', async (req: Request, res: Response) => {
  try {
    const { userPrompt, context } = req.body;

    if (!userPrompt || typeof userPrompt !== 'string') {
      return res.status(400).json({ error: 'userPrompt is required' });
    }

    const result = await callGroq('receipt-html', userPrompt, context);

    res.json(result);
  } catch (err: any) {
    console.error('AI receipt-html error:', err.message);
    const statusCode = err.response?.status || 502;
    const message = err.response?.data?.error?.message || err.message;
    res.status(statusCode).json({ error: message });
  }
});

/**
 * POST /api/v1/ai/diagnostic-summary
 * Generate diagnostic summary
 */
router.post('/diagnostic-summary', async (req: Request, res: Response) => {
  try {
    const { userPrompt, context } = req.body;

    if (!userPrompt || typeof userPrompt !== 'string') {
      return res.status(400).json({ error: 'userPrompt is required' });
    }

    const result = await callGroq('diagnostic-summary', userPrompt, context);

    res.json(result);
  } catch (err: any) {
    console.error('AI diagnostic-summary error:', err.message);
    const statusCode = err.response?.status || 502;
    const message = err.response?.data?.error?.message || err.message;
    res.status(statusCode).json({ error: message });
  }
});

export default router;
