import { Component, inject, signal } from '@angular/core';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { CommonModule } from '@angular/common';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-telegram-qr-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './telegram-qr-dialog.html',
  styleUrl: './telegram-qr-dialog.scss',
})
export class TelegramQrDialogComponent {
  readonly dialogRef = inject(MatDialogRef<TelegramQrDialogComponent>);
  readonly #snackBar = inject(MatSnackBar);
  readonly #http = inject(HttpClient);

  /** Signal to track download state */
  readonly isDownloading = signal(false);

  /**
   * Downloads QR code from backend with error handling.
   * Uses the backend endpoint that serves the QR code with proper headers.
   */
  downloadQr(): void {
    this.isDownloading.set(true);

    this.#http.get('/api/telegram/qr/download', { responseType: 'blob' }).subscribe({
      next: (blob) => {
        try {
          // Create blob URL and trigger download with proper error handling
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `telegram-bot-qr-${new Date().toISOString().split('T')[0]}.png`;
          link.click();
          window.URL.revokeObjectURL(url);

          this.#snackBar.open('QR код завантажено успішно', 'Закрити', {
            duration: 3000,
            panelClass: 'success',
          });
        } catch (error) {
          console.error('Failed to download QR code:', error);
          this.#snackBar.open('Помилка при завантаженні QR коду', 'Закрити', {
            duration: 3000,
            panelClass: 'error',
          });
        } finally {
          this.isDownloading.set(false);
        }
      },
      error: (error) => {
        console.error('API error when downloading QR code:', error);
        this.#snackBar.open('Не вдалося завантажити QR код. Спробуйте пізніше', 'Закрити', {
          duration: 4000,
          panelClass: 'error',
        });
        this.isDownloading.set(false);
      },
    });
  }

  close(): void {
    this.dialogRef.close();
  }
}
