import { describe, it, expect, beforeAll } from 'vitest';
import { WordValidator } from '../src/systems/WordValidator';

let validator: WordValidator;

beforeAll(() => {
  const dictionary = new Set([
    'casa', 'perro', 'sol', 'cañon', 'café', 'árbol', 'niño', 'queso',
  ]);
  validator = new WordValidator(dictionary);
});

describe('WordValidator', () => {
  it('accepts valid word "casa"', () => {
    expect(validator.isValid('casa')).toBe(true);
  });

  it('accepts word with ñ', () => {
    expect(validator.isValid('cañon')).toBe(true);
  });

  it('accepts word with tilde', () => {
    expect(validator.isValid('café')).toBe(true);
  });

  it('rejects unknown word "xyz"', () => {
    expect(validator.isValid('xyz')).toBe(false);
  });

  it('rejects word shorter than 3 letters', () => {
    expect(validator.isValid('so')).toBe(false);
  });

  it('rejects empty string', () => {
    expect(validator.isValid('')).toBe(false);
  });

  it('is case-insensitive', () => {
    expect(validator.isValid('CASA')).toBe(true);
  });

  it('strips whitespace', () => {
    expect(validator.isValid('  casa  ')).toBe(true);
  });
});
