import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { WorkOrder, CreateWorkOrderPayload } from '../../data/models/work-order.model';
import { OrderStatus } from '../../data/enums/order-status.enum';
import { ConfigService } from '../../core/config.service';

/**
 * OrdersStore — Signal-based state store for the Work Orders feature.
 * Backed by REST API (http://localhost:3001/api/v1).
 */
@Injectable({ providedIn: 'root' })
export class OrdersStore {
  readonly #http = inject(HttpClient);
  readonly #config = inject(ConfigService);
  readonly #apiUrl = `${this.#config.apiBaseUrl}/orders`;

  // ─── Writable state ────────────────────────────────────────────────────────

  readonly orders      = signal<WorkOrder[]>([]);
  readonly activeOrder = signal<WorkOrder | null>(null);
  readonly isLoading   = signal(false);
  readonly error       = signal<string | null>(null);
  readonly filter      = signal<OrderStatus | 'all'>('all');

  // ─── Derived (computed) state ─────────────────────────────────────────────

  readonly filteredOrders = computed(() => {
    const f = this.filter();
    return f === 'all'
      ? this.orders()
      : this.orders().filter(o => o.status === f);
  });

  readonly openOrdersCount = computed(() =>
    this.orders().filter(o =>
      o.status === OrderStatus.PENDING ||
      o.status === OrderStatus.IN_PROGRESS ||
      o.status === OrderStatus.WAITING_PARTS
    ).length
  );

  readonly totalRevenue = computed(() =>
    this.orders()
      .filter(o => o.status === OrderStatus.INVOICED || o.status === OrderStatus.COMPLETED)
      .reduce((sum, o) => sum + o.totalCost, 0)
  );

  readonly ordersByStatus = computed(() => {
    const result = {} as Record<OrderStatus, number>;
    for (const status of Object.values(OrderStatus)) {
      result[status] = this.orders().filter(o => o.status === status).length;
    }
    return result;
  });

  /**
   * Заказы, у которых scheduledDate або estimatedCompletionDate
   * попадають на сьогодні або найближчі 7 днів (і заказ ще не завершений/скасований).
   * Використовується в тулбарі для іконки будильника.
   */
  readonly upcomingOrders = computed(() => {
    const now   = new Date();
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    const end   = new Date(start); end.setDate(end.getDate() + 7);

    const activeStatuses = new Set<OrderStatus>([
      OrderStatus.PENDING,
      OrderStatus.IN_PROGRESS,
      OrderStatus.WAITING_PARTS,
      OrderStatus.INVOICED,
    ]);

    return this.orders()
      .filter(o => {
        if (!activeStatuses.has(o.status)) return false;
        const dates = [o.scheduledDate, o.estimatedCompletionDate].filter(Boolean) as Date[];
        return dates.some(d => {
          const t = new Date(d).getTime();
          return t >= start.getTime() && t < end.getTime();
        });
      })
      .sort((a, b) => {
        const aDate = a.scheduledDate ?? a.estimatedCompletionDate!;
        const bDate = b.scheduledDate ?? b.estimatedCompletionDate!;
        return new Date(aDate).getTime() - new Date(bDate).getTime();
      });
  });

  // ─── Actions ──────────────────────────────────────────────────────────────

  async loadAll(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.get<any[]>(this.#apiUrl)
      );
      this.orders.set(response.map(o => this.#mapOrder(o)));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to load orders');
      console.error('Error loading orders:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  async loadByClient(clientId: string): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.get<any[]>(`${this.#apiUrl}?clientId=${clientId}`)
      );
      this.orders.set(response.map(o => this.#mapOrder(o)));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to load orders');
      console.error('Error loading orders:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  async loadOne(id: string): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.get<any>(`${this.#apiUrl}/${id}`)
      );
      this.activeOrder.set(this.#mapOrder(response));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to load order');
      console.error('Error loading order:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  async create(payload: CreateWorkOrderPayload): Promise<string> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.post<any>(this.#apiUrl, payload)
      );
      const order = this.#mapOrder(response);
      this.orders.update(list => [...list, order]);
      return order.id;
    } catch (err: any) {
      this.error.set(err.message || 'Failed to create order');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async updateStatus(id: string, status: OrderStatus): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.patch<any>(`${this.#apiUrl}/${id}/status`, { status })
      );
      this.update(id, this.#mapOrder(response));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to update order status');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async update(id: string, patch: Partial<WorkOrder>): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.patch<any>(`${this.#apiUrl}/${id}`, patch)
      );
      const updated = this.#mapOrder(response);
      this.orders.update(list =>
        list.map(o => o.id === id ? updated : o)
      );
      if (this.activeOrder()?.id === id) {
        this.activeOrder.set(updated);
      }
    } catch (err: any) {
      this.error.set(err.message || 'Failed to update order');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async attachAiReceipt(id: string, receiptHtml: string, promptUsed: string): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.#http.patch<any>(`${this.#apiUrl}/${id}/ai-receipt`, {
          receiptHtml,
          promptUsed,
        })
      );
      this.update(id, { aiGeneratedReceiptHtml: receiptHtml, aiPromptUsed: promptUsed });
    } catch (err: any) {
      this.error.set(err.message || 'Failed to attach receipt');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  #mapOrder(data: any): WorkOrder {
    return {
      ...data,
      createdAt: new Date(data.createdAt),
      updatedAt: new Date(data.updatedAt),
      scheduledDate: data.scheduledDate ? new Date(data.scheduledDate) : undefined,
      startedAt: data.startedAt ? new Date(data.startedAt) : undefined,
      estimatedCompletionDate: data.estimatedCompletionDate ? new Date(data.estimatedCompletionDate) : undefined,
      completedAt: data.completedAt ? new Date(data.completedAt) : undefined,
    };
  }

  setFilter(status: OrderStatus | 'all'): void {
    this.filter.set(status);
  }

  setActiveOrder(order: WorkOrder | null): void {
    this.activeOrder.set(order);
  }
}
