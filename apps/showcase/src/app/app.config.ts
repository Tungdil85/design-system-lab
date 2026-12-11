import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { appRoutes } from './app.routes';
import { provideDsl, Lumen } from '@dsl/ui';
import { mockApiInterceptor } from './api/mock-api.interceptor';

// Dates et nombres au format français (DatePipe, CurrencyPipe…).
registerLocaleData(localeFr);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: 'fr' },
    provideRouter(appRoutes),
    // L'API simulée est un intercepteur : les services font de vraies requêtes HttpClient.
    provideHttpClient(withFetch(), withInterceptors([mockApiInterceptor])),
    provideDsl({ theme: { preset: Lumen, options: { darkModeSelector: '.dsl-dark' } } })
  ]
};
