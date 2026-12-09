import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Client } from '../../data/models/client.model';
import { Motorcycle } from '../../data/models/motorcycle.model';
import { ConfigService } from '../../core/config.service';

/**
 * ClientsStore — Signal-based state store for the Clients feature.
 * Backed by REST API (http://localhost:3001/api/v1).
 */
@Injectable({ providedIn: 'root' })
export class ClientsStore {
  readonly #http = inject(HttpClient);
  readonly #config = inject(ConfigService);
  readonly #apiUrl = `${this.#config.apiBaseUrl}/clients`;

  // ─── Writable state ────────────────────────────────────────────────────────

  readonly clients      = signal<Client[]>([]);
  readonly motorcycles  = signal<Motorcycle[]>([]);
  readonly selectedId   = signal<string | null>(null);
  readonly isLoading    = signal(false);
  readonly error        = signal<string | null>(null);
  readonly searchQuery  = signal('');
  readonly showArchived = signal(false);

  // ─── Derived (computed) state ─────────────────────────────────────────────

  readonly selectedClient = computed(() =>
    this.clients().find(c => c.id === this.selectedId()) ?? null
  );

  readonly totalClients = computed(() => this.clients().length);

  readonly filteredClients = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (!q) return this.clients();
    return this.clients().filter(c =>
      `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      (c.email?.toLowerCase().includes(q) ?? false)
    );
  });

  readonly activeFleet = computed(() =>
    this.clients().filter(c => c.motorcycleIds.length > 0)
  );

  readonly currentFleet = computed(() => {
    const id = this.selectedId();
    if (!id) return [];
    const fleet = this.motorcycles().filter(m => m.clientId === id);
    return this.showArchived() ? fleet : fleet.filter(m => !m.isArchived);
  });

  // ─── Actions ──────────────────────────────────────────────────────────────

  async loadAll(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.get<any[]>(this.#apiUrl)
      );
      this.clients.set(response.map(c => ({
        ...c,
        createdAt: new Date(c.createdAt),
        updatedAt: new Date(c.updatedAt),
      })));
      
      // Extract all motorcycles from clients
      const allMotos = response.flatMap(c => c.motorcycles || []);
      this.motorcycles.set(allMotos.map(m => ({
        ...m,
        createdAt: new Date(m.createdAt),
        updatedAt: new Date(m.updatedAt),
        archivedAt: m.archivedAt ? new Date(m.archivedAt) : undefined,
      })));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to load clients');
      console.error('Error loading clients:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  async loadOne(_id: string): Promise<void> {
    // Data is already in memory from loadAll
  }

  async create(payload: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.post<Client>(this.#apiUrl, payload)
      );
      this.clients.update(list => [...list, {
        ...response,
        createdAt: new Date(response.createdAt),
        updatedAt: new Date(response.updatedAt),
      }]);
      return response.id;
    } catch (err: any) {
      this.error.set(err.message || 'Failed to create client');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async update(id: string, patch: Partial<Client>): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.patch<Client>(`${this.#apiUrl}/${id}`, patch)
      );
      this.clients.update(list =>
        list.map(c => c.id === id ? {
          ...response,
          createdAt: new Date(response.createdAt),
          updatedAt: new Date(response.updatedAt),
        } : c)
      );
    } catch (err: any) {
      this.error.set(err.message || 'Failed to update client');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async addMotorcycle(
    payload: Omit<Motorcycle, 'id' | 'createdAt' | 'updatedAt' | 'serviceHistory' | 'isArchived'>
  ): Promise<string> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.post<Motorcycle>(
          `${this.#apiUrl}/${payload.clientId}/motorcycles`,
          payload
        )
      );
      this.motorcycles.update(list => [...list, {
        ...response,
        createdAt: new Date(response.createdAt),
        updatedAt: new Date(response.updatedAt),
        isArchived: false,
        serviceHistory: [],
      }]);
      return response.id;
    } catch (err: any) {
      this.error.set(err.message || 'Failed to add motorcycle');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async updateMotorcycle(id: string, patch: Partial<Motorcycle>): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.patch<Motorcycle>(`/api/v1/motorcycles/${id}`, patch)
      );
      this.motorcycles.update(list =>
        list.map(m => m.id === id ? {
          ...response,
          createdAt: new Date(response.createdAt),
          updatedAt: new Date(response.updatedAt),
          archivedAt: response.archivedAt ? new Date(response.archivedAt) : undefined,
        } : m)
      );
    } catch (err: any) {
      this.error.set(err.message || 'Failed to update motorcycle');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async archiveMotorcycle(id: string): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.post<Motorcycle>(`/api/v1/motorcycles/${id}/archive`, {})
      );
      this.motorcycles.update(list =>
        list.map(m => m.id === id ? {
          ...response,
          archivedAt: new Date(response.archivedAt || new Date()),
        } : m)
      );
    } catch (err: any) {
      this.error.set(err.message || 'Failed to archive motorcycle');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async softDelete(_id: string): Promise<void> {
    throw new Error('Clients cannot be deleted — archive their motorcycles instead.');
  }

  select(id: string | null): void {
    this.selectedId.set(id);
  }

  setSearch(query: string): void {
    this.searchQuery.set(query);
  }

  toggleShowArchived(): void {
    this.showArchived.update(v => !v);
  }
}
