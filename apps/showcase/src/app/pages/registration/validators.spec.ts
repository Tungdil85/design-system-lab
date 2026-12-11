import { FormControl } from '@angular/forms';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import {
  emailNotTaken,
  maxSelection,
  mustBeChecked,
  PHONE_PATTERN,
  STUDENT_CARD_PATTERN,
  VAT_PATTERN,
  ZIP_PATTERN,
} from './validators';

describe('validateurs du wizard', () => {
  it('maxSelection : au plus N valeurs', () => {
    const validator = maxSelection(3);
    expect(validator(new FormControl(['a', 'b', 'c']))).toBeNull();
    expect(validator(new FormControl(['a', 'b', 'c', 'd']))).toEqual({ maxSelection: { max: 3, actual: 4 } });
    expect(validator(new FormControl(null))).toBeNull();
  });

  it('mustBeChecked : pose la clé requiredTrue (et pas required)', () => {
    expect(mustBeChecked(new FormControl(true))).toBeNull();
    expect(mustBeChecked(new FormControl(false))).toEqual({ requiredTrue: true });
  });

  it.each(['0612345678', '06 12 34 56 78', '06.12.34.56.78', '+33 6 12 34 56 78', '+33612345678'])(
    'téléphone valide : %s',
    (phone) => expect(PHONE_PATTERN.test(phone)).toBe(true),
  );

  it.each(['061234567', '12345', 'abcdefghij', '+44 6 12 34 56 78'])('téléphone invalide : %s', (phone) =>
    expect(PHONE_PATTERN.test(phone)).toBe(false),
  );

  it('carte étudiante, code postal, TVA', () => {
    expect(STUDENT_CARD_PATTERN.test('ETU12345')).toBe(true);
    expect(STUDENT_CARD_PATTERN.test('ETU1')).toBe(false);
    expect(ZIP_PATTERN.test('75002')).toBe(true);
    expect(ZIP_PATTERN.test('7500')).toBe(false);
    expect(VAT_PATTERN.test('FR12345678901')).toBe(true);
    expect(VAT_PATTERN.test('12345')).toBe(false);
  });

  describe('emailNotTaken (asynchrone)', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const run = (isTaken: (email: string) => Observable<boolean>, email: string) => {
      const result = firstValueFrom(
        emailNotTaken(isTaken)(new FormControl(email)) as Observable<unknown>,
      );
      vi.advanceTimersByTime(300);
      return result;
    };

    it('email pris → { emailTaken: true }', async () => {
      await expect(run(() => of(true), 'deja@inscrit.fr')).resolves.toEqual({ emailTaken: true });
    });

    it('email libre → null', async () => {
      await expect(run(() => of(false), 'libre@exemple.fr')).resolves.toBeNull();
    });

    it("erreur réseau → null (on ne bloque pas l'utilisateur)", async () => {
      await expect(run(() => throwError(() => new Error('réseau')), 'x@y.fr')).resolves.toBeNull();
    });

    it("envoie l'email nettoyé (trim) au serveur", async () => {
      const isTaken = vi.fn(() => of(false));
      await run(isTaken, '  ada@exemple.fr  ');
      expect(isTaken).toHaveBeenCalledWith('ada@exemple.fr');
    });
  });
});
