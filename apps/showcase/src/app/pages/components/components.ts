import { Component, inject, signal } from '@angular/core';
import { Button, ButtonSeverity, DslTheme, Message, MessageSeverity } from '@dsl/ui';

@Component({
  selector: 'app-components',
  imports: [Button, Message],
  templateUrl: './components.html',
  styleUrl: './components.scss',
})
export class Components {
  protected readonly theme = inject(DslTheme);

  protected readonly buttonSeverities: ButtonSeverity[] = ['primary', 'secondary', 'success', 'danger'];
  protected readonly messageSeverities: MessageSeverity[] = ['info', 'success', 'warn', 'error'];

  /** Démo du loading : le bouton tourne 2 s puis revient. */
  protected readonly saving = signal(false);
  protected save() {
    this.saving.set(true);
    setTimeout(() => this.saving.set(false), 2000);
  }

  /** Démo du type="submit" : compte les soumissions du formulaire. */
  protected readonly submits = signal(0);
  protected onSubmit(event: Event) {
    event.preventDefault();
    this.submits.update((n) => n + 1);
  }
}
