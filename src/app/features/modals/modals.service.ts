import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { ClientsStore } from '../clients/clients.store';
import { Motorcycle } from '../../data/models/motorcycle.model';
import { UpcomingDatesDialogComponent } from './upcoming-dates-dialog/upcoming-dates-dialog';
import { AddClientDialogComponent } from './add-client-dialog/add-client-dialog';
import { AddMotorcycleDialogComponent } from './add-motorcycle-dialog/add-motorcycle-dialog';
import { EditMotorcycleDialogComponent } from './edit-motorcycle-dialog/edit-motorcycle-dialog';
import { EditClientDialogComponent } from './edit-client-dialog/edit-client-dialog';
import { AddInventoryItemDialogComponent } from './add-inventory-item-dialog/add-inventory-item-dialog';
import { AddEventDialogComponent } from './add-event-dialog/add-event-dialog';
import { TelegramQrDialogComponent } from './telegram-qr-dialog/telegram-qr-dialog';
import { TelegramFormsDialogComponent } from './telegram-forms-dialog/telegram-forms-dialog';

@Injectable({
  providedIn: 'root',
})
export class ModalsService {
  readonly #dialog = inject(MatDialog);
  readonly #snackBar = inject(MatSnackBar);
  readonly #router = inject(Router);
  readonly #clientsStore = inject(ClientsStore);

  /**
   * Opens the upcoming dates dialog
   */
  openUpcomingDates(): void {
    this.#safeOpen(UpcomingDatesDialogComponent, {
      width: '560px',
      maxWidth: '95vw',
      autoFocus: false,
      disableClose: false,
    });
  }

  /**
   * Opens the add client dialog
   * @returns Promise that resolves with the dialog result
   */
  openAddClient(): Promise<any> {
    return new Promise((resolve) => {
      const dialogRef = this.#dialog.open(AddClientDialogComponent, {
        width: '500px',
        autoFocus: 'first-tab',
        disableClose: false,
      });

      dialogRef.afterClosed().subscribe((result) => {
        resolve(result);
      });
    });
  }

  /**
   * Opens the add motorcycle dialog
   * @returns Promise that resolves with the dialog result
   */
  openAddMotorcycle(): Promise<any> {
    return new Promise((resolve) => {
      const dialogRef = this.#dialog.open(AddMotorcycleDialogComponent, {
        width: '520px',
        autoFocus: 'first-tab',
      });

      dialogRef.afterClosed().subscribe((result) => {
        resolve(result);
      });
    });
  }

  /**
   * Opens the edit motorcycle dialog
   * @param motorcycle The motorcycle data to edit
   * @returns Promise that resolves with the dialog result
   */
  openEditMotorcycle(motorcycle: Motorcycle): Promise<any> {
    return new Promise((resolve) => {
      const dialogRef = this.#dialog.open(EditMotorcycleDialogComponent, {
        width: '520px',
        autoFocus: 'first-tab',
        data: motorcycle,
      });

      dialogRef.afterClosed().subscribe((result) => {
        resolve(result);
      });
    });
  }

  /**
   * Opens the edit client dialog
   * @param client The client data to edit
   * @returns Promise that resolves with the dialog result
   */
  openEditClient(client: any): Promise<any> {
    return new Promise((resolve) => {
      const dialogRef = this.#dialog.open(EditClientDialogComponent, {
        width: '520px',
        autoFocus: 'first-tab',
        data: client,
      });

      dialogRef.afterClosed().subscribe((result) => {
        resolve(result);
      });
    });
  }

  /**
   * Opens the add inventory item dialog
   * @returns Promise that resolves with the dialog result
   */
  openAddInventoryItem(): Promise<any> {
    return new Promise((resolve) => {
      const dialogRef = this.#dialog.open(AddInventoryItemDialogComponent, {
        width: '500px',
        autoFocus: 'first-tab',
        disableClose: false,
      });

      dialogRef.afterClosed().subscribe((result) => {
        resolve(result);
      });
    });
  }

  /**
   * Opens the add event dialog
   * @returns Promise that resolves with the dialog result
   */
  openAddEvent(): Promise<any> {
    return new Promise((resolve) => {
      const dialogRef = this.#dialog.open(AddEventDialogComponent, {
        width: '500px',
        autoFocus: 'first-tab',
        disableClose: false,
      });

      dialogRef.afterClosed().subscribe((result) => {
        resolve(result);
      });
    });
  }

  /**
   * Opens the Telegram QR code dialog with error handling
   */
  openTelegramQr(): void {
    this.#safeOpen(TelegramQrDialogComponent, {
      width: '275px',
      maxWidth: '95vw',
      autoFocus: false,
      disableClose: false,
    }, 'Не вдалося відкрити QR код. Спробуйте пізніше');
  }

  /**
   * Opens the dialog listing forms submitted via the Telegram bot with error handling.
   */
  openTelegramForms(): void {
    this.#safeOpen(TelegramFormsDialogComponent, {
      width: '540px',
      maxWidth: '95vw',
      autoFocus: false,
      disableClose: false,
    }, 'Не вдалося відкрити форми. Спробуйте пізніше');
  }

  /**
   * Safely opens a dialog with error handling.
   * If opening fails, shows a snackbar message to the user.
   *
   * @param component The component to open in the dialog
   * @param config Dialog configuration
   * @param errorMessage Custom error message to show if dialog fails to open
   */
  #safeOpen(component: any, config: any, errorMessage: string = 'Помилка при відкритті діалогу. Спробуйте пізніше'): void {
    try {
      this.#dialog.open(component, config);
    } catch (error) {
      console.error('Dialog open error:', error);
      this.#snackBar.open(errorMessage, 'Закрити', {
        duration: 4000,
        panelClass: 'error',
      });
    }
  }
}
