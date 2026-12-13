import { Component, OnInit, effect, inject, input, computed, signal, DestroyRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { OrdersStore } from '../orders.store';
import { ClientsStore } from '../../clients/clients.store';
import { AiService } from '../../ai-assistant/ai.service';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { OrderStatus } from '../../../data/enums/order-status.enum';
import { getOrderBadgeClass, getOrderStatusLabel, ORDER_STATUS_OPTIONS } from '../order-status.helpers';
import { UahPipe } from '../../../shared/pipes/uah.pipe';
import { TranslocoModule } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatProgressSpinnerModule,
    MatMenuModule,
    MatSnackBarModule,
    UahPipe,
    TranslocoModule,
  ],
  templateUrl: './order-detail.html',
  styleUrl: './order-detail.scss',
})
export class OrderDetail implements OnInit {
  readonly store         = inject(OrdersStore);
  readonly clientsStore  = inject(ClientsStore);
  readonly aiService     = inject(AiService);
  readonly #sanitizer    = inject(DomSanitizer);
  readonly #router       = inject(Router);
  readonly #http         = inject(HttpClient);
  readonly #snackBar     = inject(MatSnackBar);
  readonly #destroyRef   = inject(DestroyRef);

  readonly id = input.required<string>();

  readonly aiAdvice = signal<string | null>(null);
  readonly isSendingTelegram = signal(false);

  readonly safeReceiptHtml = computed<SafeHtml | null>(() => {
    const html = this.store.activeOrder()?.aiGeneratedReceiptHtml;
    return html ? this.#sanitizer.bypassSecurityTrustHtml(html) : null;
  });

  readonly client = computed(() => {
    const o = this.store.activeOrder();
    if (!o) return null;
    return this.clientsStore.clients().find(c => c.id === o.clientId) ?? null;
  });

  readonly motorcycle = computed(() => {
    const o = this.store.activeOrder();
    if (!o) return null;
    return this.clientsStore.motorcycles().find(m => m.id === o.motorcycleId) ?? null;
  });

  // ─── Status helpers (shared, no duplication) ──────────────────────────────
  readonly statusOptions  = ORDER_STATUS_OPTIONS;
  readonly getBadgeClass  = getOrderBadgeClass;
  readonly getStatusLabel = getOrderStatusLabel;

  constructor() {
    effect(() => {
      this.store.loadOne(this.id());
    });
  }

  ngOnInit(): void {
    this.clientsStore.loadAll();
  }

  async onUpdateStatus(status: OrderStatus): Promise<void> {
    await this.store.updateStatus(this.id(), status);
  }

  async generateAiReceipt(): Promise<void> {
    const order  = this.store.activeOrder();
    const client = this.client();
    if (!order || !client) return;
    try {
      const html       = await this.aiService.generateReceiptHtml(order, client);
      const promptUsed = `Receipt HTML request for order: ${order.title}`;
      await this.store.attachAiReceipt(order.id, html, promptUsed);
    } catch (err) {
      console.error('Error generating AI receipt', err);
    }
  }

  async fetchAiAdvice(): Promise<void> {
    const order = this.store.activeOrder();
    if (!order) return;
    try {
      this.aiAdvice.set('Asking AI for advice...');
      const summary = await this.aiService.generateDiagnosticSummary(
        `Problem Description: ${order.description}\n` +
        `Motorcycle Make: ${this.motorcycle()?.make || 'Unknown'}, ` +
        `Model: ${this.motorcycle()?.model || 'Unknown'}, ` +
        `Mileage: ${this.motorcycle()?.currentMileage || 'Unknown'} km.`
      );
      this.aiAdvice.set(summary);
    } catch (err) {
      this.aiAdvice.set('Could not load AI advice at this time.');
      console.error(err);
    }
  }

  // ─── Print receipt ────────────────────────────────────────────────────────

  printReceipt(): void {
    const receiptHtml = this.store.activeOrder()?.aiGeneratedReceiptHtml;
    if (!receiptHtml) {
      this.#snackBar.open('Генеруйте розписку перед друком', 'Закрити', {
        duration: 3000,
        panelClass: 'warning',
      });
      return;
    }

    const printWindow = window.open('', '', 'height=600,width=800');
    if (!printWindow) return;

    // Добавляем стили для печати
    const css = `
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 20px;
          margin: 0;
        }
        @media print {
          body {
            margin: 0;
            padding: 10px;
          }
        }
      </style>
    `;

    printWindow.document.write(css + receiptHtml);
    printWindow.document.close();

    // Даем время на рендеринг перед печатью
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  }

  // ─── Send receipt to Telegram ─────────────────────────────────────────────

  async sendReceiptToTelegram(): Promise<void> {
    const order = this.store.activeOrder();
    if (!order || !order.aiGeneratedReceiptHtml) {
      this.#snackBar.open('Генеруйте розписку перед відправкою', 'Закрити', {
        duration: 3000,
        panelClass: 'warning',
      });
      return;
    }

    try {
      this.isSendingTelegram.set(true);
      await firstValueFrom(
        this.#http.post(`/api/orders/${order.id}/send-receipt-telegram`, {
          receiptHtml: order.aiGeneratedReceiptHtml,
          clientId: order.clientId,
        })
      );

      this.#snackBar.open('Розписка відправлена в Telegram', 'Закрити', {
        duration: 3000,
        panelClass: 'success',
      });
    } catch (err: any) {
      console.error('Error sending to Telegram:', err);
      this.#snackBar.open(
        err.error?.message || 'Помилка при відправці в Telegram',
        'Закрити',
        {
          duration: 3000,
          panelClass: 'error',
        }
      );
    } finally {
      this.isSendingTelegram.set(false);
    }
  }

  // ─── Download receipt as PDF ──────────────────────────────────────────────

  async downloadReceiptPdf(): Promise<void> {
    const order = this.store.activeOrder();
    if (!order || !order.aiGeneratedReceiptHtml) {
      this.#snackBar.open('Генеруйте розписку перед завантаженням', 'Закрити', {
        duration: 3000,
        panelClass: 'warning',
      });
      return;
    }

    try {
      // Динамическое подключение html2pdf
      const html2pdf = (window as any).html2pdf;
      if (!html2pdf) {
        throw new Error('html2pdf library not loaded');
      }

      const element = document.createElement('div');
      element.innerHTML = order.aiGeneratedReceiptHtml;

      const options = {
        margin: 10,
        filename: `receipt-${order.id}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' },
      };

      html2pdf().set(options).from(element).save();

      this.#snackBar.open('Розписка завантажена', 'Закрити', {
        duration: 3000,
        panelClass: 'success',
      });
    } catch (err) {
      console.error('Error downloading PDF:', err);
      this.#snackBar.open(
        'Помилка при завантаженні PDF. Переконайтеся, що html2pdf встановлено',
        'Закрити',
        {
          duration: 4000,
          panelClass: 'error',
        }
      );
    }
  }
}
