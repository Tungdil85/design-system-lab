import { DestroyRef, inject, Injectable, signal } from '@angular/core';

export type ToastSeverity = 'info' | 'success' | 'warn' | 'error';

/** Ce qu'on passe à `ToastService.add()` (API calquée sur le MessageService d'Optimus). */
export interface ToastMessage {
  severity?: ToastSeverity;
  summary: string;
  detail?: string;
  /** Durée d'affichage en ms (défaut 3000). */
  life?: number;
  /** Reste affiché jusqu'à fermeture manuelle (ignore `life`). */
  sticky?: boolean;
}

/** Une notification affichée : le message complété avec un id et ses valeurs par défaut. */
export interface ToastItem extends Required<Omit<ToastMessage, 'detail'>> {
  id: number;
  detail?: string;
}

export const DEFAULT_TOAST_LIFE = 3000;

/**
 * La pile de notifications, en signal. Un service `root` : n'importe quel composant ou store peut
 * appeler `add()`, et le `<ui-toast>` posé une fois dans l'app les affiche.
 *
 * Les minuteries d'auto-fermeture vivent ici (pas dans le composant) : la pile reste juste même si le
 * `<ui-toast>` n'est pas encore affiché. `pause()` / `resume()` permettent de les suspendre (survol, focus) :
 * on laisse à l'utilisateur le temps de lire (WCAG 2.2.1, délai réglable).
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly stack = signal<ToastItem[]>([]);
  /** Lecture seule pour l'extérieur : on ne modifie la pile que par add / remove / clear. */
  readonly toasts = this.stack.asReadonly();

  private nextId = 0;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  /** Ajoute une notification et renvoie son id (pour la fermer par programme). */
  add(message: ToastMessage): number {
    const toast: ToastItem = {
      id: this.nextId++,
      severity: message.severity ?? 'info',
      summary: message.summary,
      detail: message.detail,
      life: message.life ?? DEFAULT_TOAST_LIFE,
      sticky: message.sticky ?? false,
    };
    this.stack.update((toasts) => [...toasts, toast]);
    this.schedule(toast);
    return toast.id;
  }

  remove(id: number): void {
    this.cancel(id);
    this.stack.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  clear(): void {
    for (const id of this.timers.keys()) this.cancel(id);
    this.stack.set([]);
  }

  /** Suspend l'auto-fermeture (survol, focus dans la notification). */
  pause(id: number): void {
    this.cancel(id);
  }

  /** Relance l'auto-fermeture, pour une durée complète. */
  resume(id: number): void {
    const toast = this.stack().find((t) => t.id === id);
    if (toast) this.schedule(toast);
  }

  private schedule(toast: ToastItem): void {
    if (toast.sticky) return;
    this.cancel(toast.id);
    this.timers.set(
      toast.id,
      setTimeout(() => this.remove(toast.id), toast.life),
    );
  }

  private cancel(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
  }
}
