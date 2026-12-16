import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const css = readFileSync('src/index.css', 'utf8');
describe('personalidade onda 3', () => { it('calculadora rápida', () => { expect(css).toContain('Personalidade onda 3'); }); });
