import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from './core/services/auth.service';
import { Workspace } from './features/workspace/workspace';

/**
 * Coordinates application-level authentication and
 * displays the appropriate WealthPath interface.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    FormsModule,
    Workspace
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  readonly auth = inject(AuthService);

  readonly loading = signal(false);

  readonly error = signal('');

  readonly message = signal('');

  readonly mode = signal<'login' | 'register'>('login');

  email = '';

  password = '';

  /**
   * Changes the active authentication form.
   */
  changeMode(mode: 'login' | 'register'): void {
    this.mode.set(mode);
    this.error.set('');
    this.message.set('');
    this.password = '';
  }

  /**
   * Authenticates or registers a WealthPath user.
   */
  async submit(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.message.set('');

    try {
      const credentials = {
        email: this.email.trim(),
        password: this.password
      };

      if (this.mode() === 'register') {
        await this.auth.register(credentials);

        this.changeMode('login');

        this.message.set(
          'Account created successfully. You can now sign in.'
        );
      } else {
        await this.auth.login(credentials);

        this.password = '';
      }
    } catch (exception: unknown) {
      this.error.set(this.getErrorMessage(exception));
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Clears the authenticated session and returns to the sign-in form.
   */
  logout(): void {
    this.auth.logout();

    this.email = '';
    this.password = '';
    this.error.set('');
    this.message.set('');
    this.mode.set('login');
  }

  /**
   * Converts authentication failures into user-facing messages.
   */
  private getErrorMessage(exception: unknown): string {
    if (exception instanceof HttpErrorResponse) {
      switch (exception.status) {
        case 0:
          return 'Unable to connect to the WealthPath API.';

        case 400:
          return 'The submitted information is invalid. Check the form and password requirements.';

        case 401:
          return 'Authentication failed. Check your credentials.';

        case 403:
          return 'You do not have permission to perform this operation.';

        case 429:
          return 'Too many requests. Please try again shortly.';

        default:
          return 'An unexpected server error occurred.';
      }
    }

    return 'An unexpected application error occurred.';
  }
}