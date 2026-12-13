import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ClientsStore } from '../clients/clients.store';
import { OrdersStore } from '../orders/orders.store';
import { TelegramForm } from './telegram.store';
import { Client } from '../../data/models/client.model';
import { Motorcycle } from '../../data/models/motorcycle.model';
import { OrderStatus } from '../../data/enums/order-status.enum';
import { CreateWorkOrderPayload } from '../../data/models/work-order.model';
import { AddClientDialogComponent } from '../modals/add-client-dialog/add-client-dialog';

/**
 * Сервіс для обробки заявок з Telegram-бота.
 * Пропонує користувачеві вибрати або створити клієнта перед створенням замовлення.
 */
@Injectable({ providedIn: 'root' })
export class TelegramFormsDialogService {
  private readonly router = inject(Router);
  private readonly clientsStore = inject(ClientsStore);
  private readonly ordersStore = inject(OrdersStore);
  private readonly dialog = inject(MatDialog);

  /**
   * Обробляє заявку з Telegram.
   * 1. Шукає клієнта за номером телефону
   * 2. Пропонує користувачеві:
   *    - Вибрати знайденого клієнта (якщо знайдений)
   *    - Вибрати інших клієнтів зі списку
   *    - Створити нового клієнта
   * 3. Навігує на редагування замовлення з передзаповленими даними
   */
  async processForm(form: TelegramForm): Promise<void> {
    // Крок 1: Пошук клієнта за телефоном
    const suggestedClient = this.findClientByPhone(form.phone);

    // Крок 2: Пропонуємо вибрати або створити клієнта
    const selectedClient = await this.showClientSelectionDialog(form, suggestedClient);

    if (!selectedClient) {
      // User cancelled
      throw new Error('Client selection cancelled');
    }

    // Крок 3: Пошук мотоцикла за маркою (якщо клієнт знайдений)
    let motorcycle: Motorcycle | undefined;
    if (selectedClient && form.bikeBrand) {
      motorcycle = this.findMotorcycleByBrand(form.bikeBrand, selectedClient.id);
    }

    // Крок 4: Навігуємо на редагування з передзаповленими даними
    const queryParams: Record<string, string> = {};
    
    queryParams['clientId'] = selectedClient.id;
    queryParams['clientMode'] = 'select';

    if (motorcycle) {
      queryParams['motorcycleId'] = motorcycle.id;
      queryParams['motoMode'] = 'select';
    } else if (form.bikeBrand) {
      queryParams['motoMode'] = 'manual';
      queryParams['bikeBrand'] = form.bikeBrand;
    }

    if (form.service) {
      queryParams['title'] = this.sanitizeForTitle(form.service);
    }

    if (form.serviceDetails) {
      queryParams['description'] = form.serviceDetails;
    }

    this.router.navigate(['/orders/create'], { queryParams });
  }

  /**
   * Показує діалог вибору клієнта:
   * 1. Якщо знайдений клієнт за телефоном - запитує користувача чи це він
   * 2. Дозволяє створити нового клієнта
   */
  private async showClientSelectionDialog(form: TelegramForm, suggestedClient?: Client): Promise<Client | null> {
    return new Promise((resolve) => {
      // If we found a matching client, ask user to confirm
      if (suggestedClient) {
        const confirmed = confirm(
          `Знайдено клієнта: ${suggestedClient.firstName} ${suggestedClient.lastName}\n` +
          `Телефон: ${suggestedClient.phone}\n\n` +
          `Використовувати цього клієнта?`
        );
        
        if (confirmed) {
          resolve(suggestedClient);
          return;
        }
      }

      // Show dialog to create client
      const dialogRef = this.dialog.open(AddClientDialogComponent, {
        width: '520px',
        maxWidth: '95vw',
        autoFocus: 'first-tab',
        data: {
          // Pre-fill with data from Telegram form
          firstName: form.userName?.split(' ')[0] || '',
          phone: form.phone || '',
        },
      });

      dialogRef.afterClosed().subscribe((result) => {
        resolve(result || null);
      });
    });
  }

  /**
   * Шукає клієнта за номером телефону.
   * Нормалізує обидва номери для порівняння (видаляє пробіли, спеціальні символи).
   */
  private findClientByPhone(phone: string | null): Client | undefined {
    if (!phone) return undefined;

    const normalizedSearchPhone = this.normalizePhone(phone);
    if (!normalizedSearchPhone) return undefined;

    return this.clientsStore.clients().find(client => {
      const normalizedClientPhone = this.normalizePhone(client.phone);
      return normalizedClientPhone === normalizedSearchPhone;
    });
  }

  /**
   * Нормалізує телефонний номер: видаляє пробіли, тире, дужки, знаки +
   * Залишає тільки цифри.
   */
  private normalizePhone(phone: string): string {
    return phone.replace(/[\s\-()++]/g, '');
  }

  /**
   * Шукає мотоцикл за маркою в межах клієнта.
   * Підтримує пошук на різних мовах через transliteration + fuzzy matching.
   */
  private findMotorcycleByBrand(bikeBrand: string, clientId: string): Motorcycle | undefined {
    if (!bikeBrand || !bikeBrand.trim()) return undefined;

    const clientMotorcycles = this.clientsStore
      .motorcycles()
      .filter(m => m.clientId === clientId && !m.isArchived);

    if (clientMotorcycles.length === 0) return undefined;

    const searchQuery = bikeBrand.toLowerCase().trim();

    // Спроба 1: Точний пошук за маркою + моделлю
    let match = clientMotorcycles.find(m => {
      const fullName = `${m.make} ${m.model}`.toLowerCase();
      return fullName.includes(searchQuery) || searchQuery.includes(fullName);
    });

    if (match) return match;

    // Спроба 2: Транслітерація + пошук за маркою
    const transliteratedQuery = this.transliterateFromCyrillic(searchQuery);
    match = clientMotorcycles.find(m => {
      const make = m.make.toLowerCase();
      const model = m.model.toLowerCase();
      return (
        make.includes(transliteratedQuery) ||
        transliteratedQuery.includes(make) ||
        model.includes(transliteratedQuery)
      );
    });

    if (match) return match;

    // Спроба 3: Fuzzy matching за маркою (редакційна дистанція Левенштейна)
    const bestMatch = this.findByFuzzyMatch(searchQuery, clientMotorcycles);
    return bestMatch;
  }

  /**
   * Трансліторує кириличні символи на латину.
   */
  private transliterateFromCyrillic(text: string): string {
    const cyrillic: Record<string, string> = {
      // Великі літери
      А: 'A', Б: 'B', В: 'V', Г: 'H', Ґ: 'G', Д: 'D',
      Е: 'E', Є: 'Ye', Ж: 'Zh', З: 'Z', И: 'Y', І: 'I',
      Ї: 'Yi', Й: 'Y', К: 'K', Л: 'L', М: 'M', Н: 'N',
      О: 'O', П: 'P', Р: 'R', С: 'S', Т: 'T', У: 'U',
      Ф: 'F', Х: 'H', Ц: 'Ts', Ч: 'Ch', Ш: 'Sh', Щ: 'Shch',
      Ь: '', Ю: 'Yu', Я: 'Ya',
      // Малі літери
      а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd',
      е: 'e', є: 'ye', ж: 'zh', з: 'z', и: 'y', і: 'i',
      ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n',
      о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
      ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
      ь: '', ю: 'yu', я: 'ya',
    };

    return text
      .split('')
      .map(char => cyrillic[char] || char)
      .join('');
  }

  /**
   * Пошук за fuzzy matching (редакційна дистанція Левенштейна).
   */
  private findByFuzzyMatch(
    query: string,
    motorcycles: Motorcycle[]
  ): Motorcycle | undefined {
    if (motorcycles.length === 0) return undefined;

    const scored = motorcycles.map(moto => {
      const make = moto.make.toLowerCase();
      const model = moto.model.toLowerCase();
      const fullName = `${make} ${model}`;

      const makeDistance = this.levenshteinDistance(query, make);
      const modelDistance = this.levenshteinDistance(query, model);
      const fullDistance = this.levenshteinDistance(query, fullName);

      const distance = Math.min(makeDistance, modelDistance, fullDistance);

      return { moto, distance };
    });

    scored.sort((a, b) => a.distance - b.distance);

    const best = scored[0];
    if (best && best.distance <= Math.max(3, query.length * 0.4)) {
      return best.moto;
    }

    return undefined;
  }

  /**
   * Редакційна дистанція Левенштейна.
   */
  private levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[b.length][a.length];
  }

  /**
   * Очищує та нормалізує строку для використання як заголовок замовлення.
   */
  private sanitizeForTitle(text: string): string {
    return text
      .trim()
      .replace(/\s+/g, ' ')
      .substring(0, 120);
  }
}
