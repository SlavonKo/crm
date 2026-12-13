/**
 * Zod validation schemas for all domain models.
 * Mirrors the frontend schemas for consistency and type safety.
 */
import { z } from 'zod';

// ═══════════════════════════════════════════════════════════════════════════════
// AUTHENTICATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Step 1: Email + Password login request
 */
export const LoginRequestSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Invalid email address')
    .transform(val => val.trim().toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

/**
 * Step 2a: First-time TOTP setup confirmation
 */
export const ConfirmTotpSetupSchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
});

export type ConfirmTotpSetup = z.infer<typeof ConfirmTotpSetupSchema>;

/**
 * Step 2b: Regular TOTP verification
 */
export const VerifyTotpSchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
});

export type VerifyTotp = z.infer<typeof VerifyTotpSchema>;

/**
 * Login response - sent to frontend after credentials validation
 * Frontend will display QR code if setupRequired=true, or ask for TOTP code if setupRequired=false
 */
export const LoginResponseSchema = z.object({
  step: z.enum(['totp', 'setup-totp']),
  email: z.string().email(),
  totpConfigured: z.boolean(),
  qrCode: z.string().optional(), // Data URL for QR code (only if setupRequired=true)
});

export type LoginResponse = z.infer<typeof LoginResponseSchema>;

/**
 * TOTP verification response - sent when user confirms code
 */
export const TotpVerificationResponseSchema = z.object({
  success: z.boolean(),
  token: z.string().optional(), // JWT or session token
  user: z.object({
    uid: z.string(),
    email: z.string().email(),
    displayName: z.string(),
    role: z.string(),
  }).optional(),
});

export type TotpVerificationResponse = z.infer<typeof TotpVerificationResponseSchema>;

// ═══════════════════════════════════════════════════════════════════════════════
// ENUMS
// ═══════════════════════════════════════════════════════════════════════════════

export const OrderStatusEnum = z.enum([
  'draft',
  'pending',
  'in_progress',
  'waiting_parts',
  'completed',
  'invoiced',
  'cancelled',
]);

export const MotorcycleTypeEnum = z.enum([
  'sport',
  'naked',
  'cruiser',
  'touring',
  'adventure',
  'enduro',
  'motocross',
  'scooter',
  'custom',
  'other',
]);

export const UserRoleEnum = z.enum(['admin', 'technician']);

// ═══════════════════════════════════════════════════════════════════════════════
// LABOR & PARTS
// ═══════════════════════════════════════════════════════════════════════════════

export const LaborItemSchema = z.object({
  id: z.string().optional(),
  description: z.string().min(1, 'Description is required'),
  technicianName: z.string().min(1, 'Technician name is required'),
  hours: z.number().positive('Hours must be greater than 0'),
  ratePerHour: z.number().nonnegative('Rate per hour cannot be negative'),
  total: z.number().nonnegative().optional(), // Backend calculates
});

export const PartUsedSchema = z.object({
  id: z.string().optional(),
  inventoryItemId: z.string().min(1),
  sku: z.string().min(1),
  name: z.string().min(1),
  quantity: z.number().int().positive('Quantity must be greater than 0'),
  unitPrice: z.number().nonnegative('Unit price cannot be negative'),
  total: z.number().nonnegative().optional(), // Backend calculates
});

// ═══════════════════════════════════════════════════════════════════════════════
// SERVICE HISTORY
// ═══════════════════════════════════════════════════════════════════════════════

export const ServiceHistoryEntrySchema = z.object({
  id: z.string().optional(),
  orderId: z.string().min(1),
  date: z.coerce.date(),
  mileageAtService: z.number().nonnegative(),
  description: z.string().min(1),
});

// ═══════════════════════════════════════════════════════════════════════════════
// USERS
// ═══════════════════════════════════════════════════════════════════════════════

export const CrmUserSchema = z.object({
  id: z.string(),
  uid: z.string(),
  displayName: z.string().min(1),
  phoneNumber: z.string().min(7),
  email: z.string().email().optional(),
  role: UserRoleEnum,
  avatarUrl: z.string().optional(),
  totpConfigured: z.boolean().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  lastLoginAt: z.coerce.date(),
});

// ═══════════════════════════════════════════════════════════════════════════════
// CLIENTS
// ═══════════════════════════════════════════════════════════════════════════════

export const ClientSchema = z.object({
  id: z.string(),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phone: z.string().min(7, 'Phone must be at least 7 characters'),
  email: z.string().email().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateClientSchema = ClientSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const UpdateClientSchema = CreateClientSchema.partial();

// ═══════════════════════════════════════════════════════════════════════════════
// MOTORCYCLES
// ═══════════════════════════════════════════════════════════════════════════════

export const MotorcycleSchema = z.object({
  id: z.string(),
  clientId: z.string(),
  vin: z.string().length(17, 'VIN must be exactly 17 characters'),
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.number().int().min(1900).max(new Date().getFullYear() + 1),
  type: MotorcycleTypeEnum,
  color: z.string().optional(),
  currentMileage: z.number().nonnegative(),
  licensePlate: z.string().optional(),
  isArchived: z.boolean().default(false),
  archivedAt: z.coerce.date().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateMotorcycleSchema = MotorcycleSchema.omit({
  id: true,
  isArchived: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
});

export const UpdateMotorcycleSchema = CreateMotorcycleSchema.partial();

// ═══════════════════════════════════════════════════════════════════════════════
// INVENTORY
// ═══════════════════════════════════════════════════════════════════════════════

export const InventoryItemSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Name is required'),
  sku: z.string().min(1, 'SKU is required'),
  category: z.string().min(1, 'Category is required'),
  brand: z.string().optional(),
  quantity: z.number().int().nonnegative('Quantity cannot be negative'),
  minThreshold: z.number().int().nonnegative(),
  unitPrice: z.number().nonnegative('Unit price cannot be negative'),
  location: z.string().optional(),
  supplierName: z.string().optional(),
  supplierContact: z.string().optional(),
  lastRestockedAt: z.coerce.date().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateInventoryItemSchema = InventoryItemSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const UpdateInventoryItemSchema = CreateInventoryItemSchema.partial();

export const AdjustInventorySchema = z.object({
  delta: z.number().int('Delta must be an integer'),
});

// ═══════════════════════════════════════════════════════════════════════════════
// WORK ORDERS
// ═══════════════════════════════════════════════════════════════════════════════

export const WorkOrderSchema = z.object({
  id: z.string(),
  clientId: z.string(),
  motorcycleId: z.string(),
  status: OrderStatusEnum,
  title: z.string().min(1, 'Title is required'),
  description: z.string(),
  partsUsed: z.array(PartUsedSchema),
  laborItems: z.array(LaborItemSchema),
  subtotalParts: z.number().nonnegative(),
  subtotalLabor: z.number().nonnegative(),
  taxRate: z.number().min(0).max(1),
  totalCost: z.number().nonnegative(),
  aiGeneratedReceiptHtml: z.string().optional(),
  aiPromptUsed: z.string().optional(),
  assignedTechnicianId: z.string().optional(),
  manualClientLabel: z.string().optional(),
  manualMotoLabel: z.string().optional(),
  scheduledDate: z.coerce.date().optional(),
  startedAt: z.coerce.date().optional(),
  estimatedCompletionDate: z.coerce.date().optional(),
  completedAt: z.coerce.date().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateWorkOrderSchema = WorkOrderSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  subtotalParts: true,
  subtotalLabor: true,
  totalCost: true,
});

export const UpdateWorkOrderSchema = CreateWorkOrderSchema.partial();

export const UpdateWorkOrderStatusSchema = z.object({
  status: OrderStatusEnum,
});

export const AttachAiReceiptSchema = z.object({
  receiptHtml: z.string(),
  promptUsed: z.string(),
});

// ═══════════════════════════════════════════════════════════════════════════════
// CALENDAR EVENTS
// ═══════════════════════════════════════════════════════════════════════════════

export const CalendarEventSchema = z.object({
  id: z.string(),
  orderId: z.string().optional(),
  clientId: z.string().optional(),
  motorcycleId: z.string().optional(),
  technicianId: z.string().optional(),
  title: z.string().min(1, 'Title is required'),
  start: z.coerce.date(),
  end: z.coerce.date(),
  color: z.string().optional(),
  notes: z.string().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateCalendarEventSchema = CalendarEventSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const UpdateCalendarEventSchema = CreateCalendarEventSchema.partial();

// ═══════════════════════════════════════════════════════════════════════════════
// AI
// ═══════════════════════════════════════════════════════════════════════════════

export const AiRequestSchema = z.object({
  schema: z.enum(['work-order-draft', 'receipt-html', 'diagnostic-summary'] as const),
  userPrompt: z.string().min(1, 'User prompt is required'),
  context: z.record(z.string(), z.unknown()).optional(),
});

export const AiWorkOrderDraftSchema = z.object({
  title: z.string().min(1),
  description: z.string(),
  laborItems: z.array(
    z.object({
      description: z.string(),
      technicianName: z.string().default('TBD'),
      hours: z.number().positive(),
      ratePerHour: z.number().nonnegative(),
    })
  ),
  partsUsed: z.array(
    z.object({
      sku: z.string(),
      name: z.string(),
      quantity: z.number().int().positive(),
      unitPrice: z.number().nonnegative(),
    })
  ),
  notes: z.string().optional(),
});

// ═══════════════════════════════════════════════════════════════════════════════
// TYPE EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

export type CrmUser = z.infer<typeof CrmUserSchema>;
export type Client = z.infer<typeof ClientSchema>;
export type CreateClient = z.infer<typeof CreateClientSchema>;
export type UpdateClient = z.infer<typeof UpdateClientSchema>;
export type Motorcycle = z.infer<typeof MotorcycleSchema>;
export type CreateMotorcycle = z.infer<typeof CreateMotorcycleSchema>;
export type InventoryItem = z.infer<typeof InventoryItemSchema>;
export type WorkOrder = z.infer<typeof WorkOrderSchema>;
export type CreateWorkOrder = z.infer<typeof CreateWorkOrderSchema>;
export type AiWorkOrderDraft = z.infer<typeof AiWorkOrderDraftSchema>;
