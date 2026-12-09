import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { InventoryItem, CreateInventoryItemPayload } from '../../data/models/inventory-item.model';
import { ConfigService } from '../../core/config.service';

/**
 * InventoryStore — Signal-based state store for the Inventory feature.
 * Backed by REST API (http://localhost:3001/api/v1).
 */
@Injectable({ providedIn: 'root' })
export class InventoryStore {
  readonly #http = inject(HttpClient);
  readonly #config = inject(ConfigService);
  readonly #apiUrl = `${this.#config.apiBaseUrl}/inventory`;

  // ─── Writable state ────────────────────────────────────────────────────────

  readonly items       = signal<InventoryItem[]>([]);
  readonly isLoading   = signal(false);
  readonly error       = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly selectedId  = signal<string | null>(null);

  // ─── Derived (computed) state ─────────────────────────────────────────────

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (!q) return this.items();
    return this.items().filter(i =>
      i.name.toLowerCase().includes(q) ||
      i.sku.toLowerCase().includes(q) ||
      (i.brand?.toLowerCase().includes(q) ?? false)
    );
  });

  readonly lowStockItems = computed(() =>
    this.items().filter(i => i.quantity <= i.minThreshold)
  );

  readonly totalStockValue = computed(() =>
    this.items().reduce((sum, i) => sum + i.quantity * i.unitPrice, 0)
  );

  readonly selectedItem = computed(() =>
    this.items().find(i => i.id === this.selectedId()) ?? null
  );

  // ─── Actions ──────────────────────────────────────────────────────────────

  async loadAll(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.get<any[]>(this.#apiUrl)
      );
      this.items.set(response.map(i => ({
        ...i,
        createdAt: new Date(i.createdAt),
        updatedAt: new Date(i.updatedAt),
        lastRestockedAt: i.lastRestockedAt ? new Date(i.lastRestockedAt) : undefined,
      })));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to load inventory');
      console.error('Error loading inventory:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  async create(payload: CreateInventoryItemPayload): Promise<string> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.post<any>(this.#apiUrl, payload)
      );
      const item = {
        ...response,
        createdAt: new Date(response.createdAt),
        updatedAt: new Date(response.updatedAt),
        lastRestockedAt: response.lastRestockedAt ? new Date(response.lastRestockedAt) : undefined,
      };
      this.items.update(list => [...list, item]);
      return item.id;
    } catch (err: any) {
      this.error.set(err.message || 'Failed to create item');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async update(id: string, patch: Partial<InventoryItem>): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.patch<any>(`${this.#apiUrl}/${id}`, patch)
      );
      const item = {
        ...response,
        createdAt: new Date(response.createdAt),
        updatedAt: new Date(response.updatedAt),
        lastRestockedAt: response.lastRestockedAt ? new Date(response.lastRestockedAt) : undefined,
      };
      this.items.update(list =>
        list.map(i => i.id === id ? item : i)
      );
    } catch (err: any) {
      this.error.set(err.message || 'Failed to update item');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async adjustQuantity(id: string, delta: number): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.patch<any>(`${this.#apiUrl}/${id}/adjust`, { delta })
      );
      const item = {
        ...response,
        createdAt: new Date(response.createdAt),
        updatedAt: new Date(response.updatedAt),
        lastRestockedAt: response.lastRestockedAt ? new Date(response.lastRestockedAt) : undefined,
      };
      this.items.update(list =>
        list.map(i => i.id === id ? item : i)
      );
    } catch (err: any) {
      this.error.set(err.message || 'Failed to adjust quantity');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async delete(id: string): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.#http.delete(`${this.#apiUrl}/${id}`)
      );
      this.items.update(list => list.filter(i => i.id !== id));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to delete item');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  setSearch(query: string): void {
    this.searchQuery.set(query);
  }

  select(id: string | null): void {
    this.selectedId.set(id);
  }
}
