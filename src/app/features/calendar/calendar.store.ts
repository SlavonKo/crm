import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { MOCK_CALENDAR_EVENTS } from '../../data/mock';
import { CalendarEvent, CalendarViewMode } from '../../data/models/calendar-event.model';
import { ConfigService } from '../../core/config.service';

export type { CalendarEvent, CalendarViewMode };

/**
 * CalendarStore — Signal-based state store for the Calendar/Scheduling feature.
 * Backed by REST API (http://localhost:3001/api/v1).
 */
@Injectable({ providedIn: 'root' })
export class CalendarStore {
  readonly #http = inject(HttpClient);
  readonly #config = inject(ConfigService);
  readonly #apiUrl = `${this.#config.apiBaseUrl}/calendar`;

  // ─── Writable state ────────────────────────────────────────────────────────

  readonly events     = signal<CalendarEvent[]>([...MOCK_CALENDAR_EVENTS]);
  readonly activeDate = signal<Date>(new Date());
  readonly viewMode   = signal<CalendarViewMode>('week');
  readonly isLoading  = signal(false);
  readonly error      = signal<string | null>(null);

  // ─── Derived (computed) state ─────────────────────────────────────────────

  readonly eventsForActiveDate = computed(() => {
    const date = this.activeDate();
    return this.events().filter(e => {
      const d = new Date(e.start);
      return (
        d.getFullYear() === date.getFullYear() &&
        d.getMonth()    === date.getMonth() &&
        d.getDate()     === date.getDate()
      );
    });
  });

  readonly eventsForActiveWeek = computed(() => {
    const date  = this.activeDate();
    const start = this.#startOfWeek(date);
    const end   = new Date(start);
    end.setDate(end.getDate() + 7);
    return this.events().filter(e => e.start >= start && e.start < end);
  });

  readonly upcomingEvents = computed(() => {
    const now = new Date();
    return this.events()
      .filter(e => e.start >= now)
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .slice(0, 10);
  });

  // ─── Actions ──────────────────────────────────────────────────────────────

  async loadRange(from: Date, to: Date): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.get<any[]>(
          `${this.#apiUrl}?from=${from.toISOString()}&to=${to.toISOString()}`
        )
      );
      this.events.set(response.map(e => ({
        ...e,
        start: new Date(e.start),
        end: new Date(e.end),
      })));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to load events');
      console.error('Error loading calendar events:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  async createEvent(payload: Omit<CalendarEvent, 'id'>): Promise<string> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.post<any>(this.#apiUrl, {
          ...payload,
          start: payload.start.toISOString(),
          end: payload.end.toISOString(),
        })
      );
      const event = {
        ...response,
        start: new Date(response.start),
        end: new Date(response.end),
      };
      this.events.update(list => [...list, event]);
      return event.id;
    } catch (err: any) {
      this.error.set(err.message || 'Failed to create event');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async updateEvent(id: string, patch: Partial<CalendarEvent>): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const response = await firstValueFrom(
        this.#http.patch<any>(`${this.#apiUrl}/${id}`, {
          ...patch,
          start: patch.start?.toISOString(),
          end: patch.end?.toISOString(),
        })
      );
      const event = {
        ...response,
        start: new Date(response.start),
        end: new Date(response.end),
      };
      this.events.update(list =>
        list.map(e => e.id === id ? event : e)
      );
    } catch (err: any) {
      this.error.set(err.message || 'Failed to update event');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  async deleteEvent(id: string): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      await firstValueFrom(
        this.#http.delete(`${this.#apiUrl}/${id}`)
      );
      this.events.update(list => list.filter(e => e.id !== id));
    } catch (err: any) {
      this.error.set(err.message || 'Failed to delete event');
      throw err;
    } finally {
      this.isLoading.set(false);
    }
  }

  setActiveDate(date: Date): void {
    this.activeDate.set(date);
  }

  setViewMode(mode: CalendarViewMode): void {
    this.viewMode.set(mode);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  #startOfWeek(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    d.setDate(d.getDate() - ((day + 6) % 7));
    d.setHours(0, 0, 0, 0);
    return d;
  }
}
