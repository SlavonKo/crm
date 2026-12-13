import { Component, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TelegramStore } from '../../telegram/telegram.store';
import { TelegramFormsDialogService } from '../../telegram/telegram-forms-dialog.service';
import { TelegramForm } from '../../telegram/telegram.store';

@Component({
  selector: 'app-telegram-forms-dialog',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './telegram-forms-dialog.html',
  styleUrl: './telegram-forms-dialog.scss',
})
export class TelegramFormsDialogComponent {
  readonly dialogRef = inject(MatDialogRef<TelegramFormsDialogComponent>);
  readonly telegramStore = inject(TelegramStore);
  readonly formsService = inject(TelegramFormsDialogService);
  readonly #snackBar = inject(MatSnackBar);

  /** Tracks which form is being processed */
  readonly processingFormId = signal<string | null>(null);

  /** Tracks if clearing all forms is in progress */
  readonly isClearing = signal(false);

  close(): void {
    this.dialogRef.close();
  }

  /**
   * Checks if a specific form is being processed
   * @param formId The form ID to check
   */
  isProcessingForm(formId: string): boolean {
    return this.processingFormId() === formId;
  }

  /**
   * Обробляє вибрану заявку:
   * 1. Показує діалог вибору/створення клієнта
   * 2. Якщо клієнт вибран - переходить на редагування замовлення з передзаповленими даними
   * 3. Якщо клієнт новий - створює його та переходить на редагування
   */
  async createOrderFromForm(form: TelegramForm): Promise<void> {
    // Prevent multiple simultaneous operations
    if (this.processingFormId() !== null) {
      return;
    }

    const formId = `${form.userId}-${form.submittedAt}`;
    this.processingFormId.set(formId);

    try {
      // Show client selection/creation dialog
      await this.formsService.processForm(form);
      // Close this dialog after successful navigation
      this.dialogRef.close();
    } catch (error) {
      console.error('Error processing form:', error);
      this.#snackBar.open(
        'Не вдалося обробити заявку. Спробуйте ще раз',
        'Закрити',
        {
          duration: 4000,
          panelClass: 'error',
        }
      );
    } finally {
      this.processingFormId.set(null);
    }
  }

  /**
   * Очищає всі оброблені заявки на сервері та закриває діалог.
   */
  clearAll(): void {
    if (this.isClearing()) {
      return; // Prevent multiple simultaneous clears
    }

    this.isClearing.set(true);

    try {
      this.telegramStore.clearProcessed();

      this.#snackBar.open('Оброблені заявки видалено', 'Закрити', {
        duration: 2000,
        panelClass: 'success',
      });

      // Close dialog after a brief delay to show the success message
      setTimeout(() => {
        this.dialogRef.close();
      }, 300);
    } catch (error) {
      console.error('Error clearing processed forms:', error);
      this.#snackBar.open(
        'Не вдалося очистити заявки. Спробуйте ще раз',
        'Закрити',
        {
          duration: 4000,
          panelClass: 'error',
        }
      );
    } finally {
      this.isClearing.set(false);
    }
  }
}
