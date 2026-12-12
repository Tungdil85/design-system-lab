// API publique de @dsl/ui-signals : les contrôles de formulaire du DS, version Signal Forms.
// Thème, tokens, boutons, messages, floatlabel, stepper, toast et messages d'erreur restent dans @dsl/ui
// (un seul thème, une seule source de vérité). @dsl/ui garde sa version ControlValueAccessor (Reactive Forms).
//
//   ui-checkbox     → FormCheckboxControl (checked = model<boolean>()), binaire seulement
//   ui-radiobutton  → FormValueControl (value = la valeur du champ, option = celle du bouton)
//   ui-select       → FormValueControl (value = model())
//   uiInputText     → aucun contrat (<input> natif) ; invalid / touched remplis par [formField]
//   ui-field-error  → [field]="form.email" au lieu de [control]
export { InputText, type InputTextSize } from './lib/inputtext/inputtext';
export { FieldError, type FieldErrorSource } from './lib/field-error/field-error';
export { Checkbox } from './lib/checkbox/checkbox';
export { RadioButton } from './lib/radiobutton/radiobutton';
export { Select } from './lib/select/select';
