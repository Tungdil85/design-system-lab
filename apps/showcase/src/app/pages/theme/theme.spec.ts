import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Lumen, provideDsl } from '@dsl/ui';
import { Theme } from './theme';

describe('Theme', () => {
  let component: Theme;
  let fixture: ComponentFixture<Theme>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Theme],
      // Un test ne charge pas app.config.ts : on fournit ici ce que l'app fournit là-bas.
      // Sans ça : NG0201, Theme → DslTheme → DSL_CONFIG introuvable.
      providers: [provideDsl({ theme: { preset: Lumen } })],
    }).compileComponents();

    fixture = TestBed.createComponent(Theme);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
