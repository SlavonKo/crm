/**
 * Order calculation utilities
 * Recalculates all totals in a work order
 */

export interface LaborItem {
  id?: string;
  description: string;
  technicianName: string;
  hours: number;
  ratePerHour: number;
  total?: number;
}

export interface PartUsed {
  id?: string;
  inventoryItemId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total?: number;
}

export interface EnhancedLaborItem extends LaborItem {
  total: number;
}

export interface EnhancedPartUsed extends PartUsed {
  total: number;
}

export interface OrderTotals {
  partsUsed: EnhancedPartUsed[];
  laborItems: EnhancedLaborItem[];
  subtotalParts: number;
  subtotalLabor: number;
  totalCost: number;
}

/**
 * Calculate totals for all parts and labor
 */
export function calculateOrderTotals(
  partsUsed: PartUsed[],
  laborItems: LaborItem[],
  taxRate: number
): OrderTotals {
  // Calculate each part total
  const enhancedParts: EnhancedPartUsed[] = partsUsed.map((part) => ({
    ...part,
    total: part.quantity * part.unitPrice,
  }));

  // Calculate each labor total
  const enhancedLabor: EnhancedLaborItem[] = laborItems.map((labor) => ({
    ...labor,
    total: labor.hours * labor.ratePerHour,
  }));

  // Sum subtotals
  const subtotalParts = enhancedParts.reduce((sum, p) => sum + p.total, 0);
  const subtotalLabor = enhancedLabor.reduce((sum, l) => sum + l.total, 0);

  // Calculate total with tax
  const subtotal = subtotalParts + subtotalLabor;
  const totalCost = subtotal * (1 + taxRate);

  return {
    partsUsed: enhancedParts,
    laborItems: enhancedLabor,
    subtotalParts,
    subtotalLabor,
    totalCost: Math.round(totalCost * 100) / 100, // Round to 2 decimals
  };
}
