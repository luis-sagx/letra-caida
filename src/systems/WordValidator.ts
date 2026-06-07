export class WordValidator {
  private dictionary: Set<string>;
  private minLength: number;

  constructor(dictionary: Set<string>, minLength = 3) {
    // Normalize dictionary entries so lookups match normalized input
    this.dictionary = new Set(
      Array.from(dictionary).map(w => this.normalize(w))
    );
    this.minLength = minLength;
  }

  normalize(word: string): string {
    return word
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  isValid(word: string): boolean {
    const normalized = this.normalize(word);
    if (normalized.length < this.minLength) return false;
    return this.dictionary.has(normalized);
  }

  setMinLength(length: number): void {
    this.minLength = length;
  }

  getMinLength(): number {
    return this.minLength;
  }
}
