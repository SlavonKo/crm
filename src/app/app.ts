import { Component, inject, signal } from '@angular/core';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { CommonModule, NgComponentOutlet } from '@angular/common';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, NgComponentOutlet, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  readonly auth = inject(AuthService);
  readonly router = inject(Router);
  
  // Dynamically import and load toolbar only when needed
  protected toolbarComponent = signal(null as any);
  readonly showToolbar = signal(true);

  constructor() {
    // Listen to route changes and show/hide toolbar
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: any) => {
        const url = event.url;
        const show = !url.startsWith('/login') && !url.startsWith('/unauthorized');
        this.showToolbar.set(show);
        
        // Load toolbar component on demand
        if (show && !this.toolbarComponent()) {
          import('./shared/components/toolbar/toolbar').then(m => {
            this.toolbarComponent.set(m.Toolbar);
          });
        }
      });
  }
}
