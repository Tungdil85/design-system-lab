// API publique de @dsl/ui : tout ce qui est importable via `@dsl/ui` est exporté ici.
export * from './lib/theme/types';
export * from './lib/theme/presets/lumen';
export { definePreset, getPalette, getSurfacePalette } from './lib/theme/engine';
export { DSL_CONFIG } from './lib/theme/dsl-config';
export { provideDsl } from './lib/theme/provide-dsl';
export { DslTheme } from './lib/theme/dsl-theme';

// Composants
export {
  Button,
  type ButtonSeverity,
  type ButtonVariant,
  type ButtonSize,
  type ButtonIconPos,
  type ButtonType,
} from './lib/button/button';
export {
  Message,
  type MessageSeverity,
  type MessageVariant,
  type MessageSize,
} from './lib/message/message';
export { ICONS, type IconName } from './lib/icons/icons';
export { InputText, type InputTextSize } from './lib/inputtext/inputtext';
export { FloatLabel } from './lib/floatlabel/floatlabel';
export { FieldError } from './lib/field-error/field-error';
export {
  UI_ERROR_MESSAGES,
  DEFAULT_ERROR_MESSAGES,
  FALLBACK_ERROR_MESSAGE,
  provideErrorMessages,
  type ErrorMessages,
  type ErrorMessageFn,
} from './lib/field-error/error-messages';
export { Checkbox } from './lib/checkbox/checkbox';
export { RadioButton } from './lib/radiobutton/radiobutton';
export { Select } from './lib/select/select';
export { Stepper, type StepContext } from './lib/stepper/stepper';
export { Step } from './lib/stepper/step';
export { Toast, type ToastPosition } from './lib/toast/toast';
export {
  DEFAULT_TOAST_LIFE,
  ToastService,
  type ToastItem,
  type ToastMessage,
  type ToastSeverity,
} from './lib/toast/toast.service';