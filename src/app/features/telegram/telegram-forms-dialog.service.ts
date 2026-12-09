import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ClientsStore } from '../clients/clients.store';
import { OrdersStore } from '../orders/orders.store';
import { TelegramForm } from './telegram.store';
import { Client } from '../../data/models/client.model';
import { Motorcycle } from '../../data/models/motorcycle.model';
import { OrderStatus } from '../../data/enums/order-status.enum';
import { CreateWorkOrderPayload } from '../../data/models/work-order.model';

/**
 * Сервіс для обробки заявок з Telegram-бота.
 * Відповідає за пошук клієнта за телефоном та мотоцикла за маркою,
 * з подальшим автоматичним створенням замовлення як "вручну" або
 * навігацією на сторінку редагування з передзаповненими даними.
 */
@Injectable({ providedIn: 'root' })
export class TelegramFormsDialogService {
  private readonly router = inject(Router);
  private readonly clientsStore = inject(ClientsStore);
  private readonly ordersStore = inject(OrdersStore);

  /**
   * Обробляє заявку з Telegram.
   * 1. Шукає клієнта за номером телефону
   * 2. Шукає мотоцикл за маркою (з підтримкою кількох мов)
   * 3. Автоматично створює замовлення як "вручну" (якщо клієнта немає)
   *    або навігує на сторінку редагування з передзаповненими даними
   */
  async processForm(form: TelegramForm): Promise<void> {
    // Крок 1: Пошук клієнта за телефоном
    const client = this.findClientByPhone(form.phone);

    // Крок 2: Пошук мотоцикла за маркою (якщо клієнт знайдений)
    let motorcycle: Motorcycle | undefined;
    if (client && form.bikeBrand) {
      motorcycle = this.findMotorcycleByBrand(form.bikeBrand, client.id);
    }

    // Крок 3: Якщо клієнта НЕМАЄ - створюємо замовлення як "вручну"
    if (!client) {
      await this.createManualOrderFromTelegram(form);
      return;
    }

    // Крок 4: Якщо клієнт знайдений - навігуємо на редагування з передзаповненими даними
    const queryParams: Record<string, string> = {};
    
    queryParams['clientId'] = client.id;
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
   * Створює замовлення автоматично як "вручну" з даних Telegram-форми.
   * Заповнює всі можливі поля на основі інформації з форми.
   */
  private async createManualOrderFromTelegram(form: TelegramForm): Promise<void> {
    try {
      // Парсимо дані клієнта з телефону та імені
      const clientName = form.userName || 'Unknown';
      const [firstName, ...lastNameParts] = clientName.split(' ');
      const lastName = lastNameParts.join(' ');

      // Парсимо дані мотоцикла
      const { make, model } = this.parseBikeBrand(form.bikeBrand);

      // Формуємо payload для створення замовлення
      const payload: CreateWorkOrderPayload = {
        clientId: '',
        motorcycleId: '',
        status: OrderStatus.PENDING,
        title: this.sanitizeForTitle(form.service || ''),
        description: form.serviceDetails || '',
        
        // Дані про клієнта як текст (режим "вручну")
        manualClientLabel: [firstName, lastName].filter(Boolean).join(' '),
        
        // Дані про мотоцикл як текст (режим "вручну")
        manualMotoLabel: `${make} ${model}`.trim(),
        
        // Фіксовані значення
        partsUsed: [],
        laborItems: [],
        subtotalParts: 0,
        subtotalLabor: 0,
        taxRate: 0.20,
        totalCost: 0,
        scheduledDate: new Date(),
      };

      // Створюємо замовлення через store
      const orderId = await this.ordersStore.create(payload as any);
      
      console.log(`✓ Telegram order created: ${orderId}`, {
        client: payload.manualClientLabel,
        phone: form.phone,
        moto: payload.manualMotoLabel,
        service: payload.title,
      });

      // Навігуємо на переглад створеного замовлення
      this.router.navigate(['/orders', orderId]);
    } catch (err) {
      console.error('Error creating manual order from Telegram form:', err);
      // В разі помилки, навігуємо на сторінку створення замовлення
      this.router.navigate(['/orders/create']);
    }
  }

  /**
   * Парсить строку марки мотоцикла і виділяє марку та модель.
   * Приклади:
   * - "Honda CB650R" → { make: "Honda", model: "CB650R" }
   * - "Harley-Davidson" → { make: "Harley-Davidson", model: "" }
   * - "Honda" → { make: "Honda", model: "" }
   */
  private parseBikeBrand(bikeBrand: string | null): { make: string; model: string } {
    if (!bikeBrand) return { make: '', model: '' };

    const trimmed = bikeBrand.trim();
    if (!trimmed) return { make: '', model: '' };

    const parts = trimmed.split(/\s+/);

    // Спеціальний випадок для Harley-Davidson
    if (trimmed.toLowerCase().includes('harley')) {
      const restIndex = trimmed.toLowerCase().indexOf('harley');
      const rest = trimmed.substring(restIndex);
      const tokens = rest.split(/\s+/);
      
      let make = tokens[0];
      if (tokens[1] && (tokens[1].toLowerCase() === 'davidson' || tokens[1].toLowerCase() === '-davidson')) {
        make = tokens.slice(0, 2).join(' ').replace(' -', '-');
        tokens.splice(0, 2);
      } else {
        tokens.splice(0, 1);
      }

      const model = tokens.join(' ').trim();
      return { make, model };
    }

    // Загальний випадок: перше слово — марка, решта — модель
    const make = parts[0];
    const model = parts.slice(1).join(' ').trim();

    return { make, model };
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
   *
   * Приклади:
   * - "хонда" → "Honda"
   * - "Honda CB650R" → "Honda CB650R"
   * - "harley" → "Harley-Davidson CVO Road Glide"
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
   * Обробляє українські та російські букви.
   *
   * Приклади:
   * - "хонда" → "khonda"
   * - "ямаха" → "yamakha"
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
   * Повертає мотоцикл з найменшою дистанцією до запиту.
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

      // Мінімальна дистанція серед усіх варіантів
      const distance = Math.min(makeDistance, modelDistance, fullDistance);

      return { moto, distance };
    });

    // Сортуємо за дистанцією (менше — краще)
    scored.sort((a, b) => a.distance - b.distance);

    // Якщо дистанція розумна (< 50% довжини запиту), повертаємо найкращий матч
    const best = scored[0];
    if (best && best.distance <= Math.max(3, query.length * 0.4)) {
      return best.moto;
    }

    return undefined;
  }

  /**
   * Редакційна дистанція Левенштейна.
   * Вимірює кількість операцій редагування (вставка, видалення, заміна),
   * необхідних для трансформації однієї строки в іншу.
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
            matrix[i - 1][j - 1] + 1, // заміна
            matrix[i][j - 1] + 1,     // вставка
            matrix[i - 1][j] + 1      // видалення
          );
        }
      }
    }

    return matrix[b.length][a.length];
  }

  /**
   * Очищує та нормалізує строку для використання як заголовок замовлення.
   * Максимум 120 символів (обмеження валідатора в формі).
   */
  private sanitizeForTitle(text: string): string {
    return text
      .trim()
      .replace(/\s+/g, ' ')
      .substring(0, 120);
  }
}
