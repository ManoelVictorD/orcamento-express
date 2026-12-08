import { describe, expect, it } from 'vitest';
import {
  ceilCents,
  centsToReais,
  formatBRL,
  parseBRLToCents,
  reaisToCents,
} from '../money';

describe('formatBRL', () => {
  it('formata centavos como moeda brasileira', () => {
    expect(formatBRL(1234)).toBe('R$ 12,34');
    expect(formatBRL(0)).toBe('R$ 0,00');
    expect(formatBRL(28000)).toBe('R$ 280,00');
    expect(formatBRL(1_234_567)).toBe('R$ 12.345,67');
  });

  it('rejeita valor não inteiro', () => {
    expect(() => formatBRL(12.5)).toThrow(TypeError);
  });
});

describe('parseBRLToCents', () => {
  it('aceita os formatos que o usuário digita', () => {
    expect(parseBRLToCents('150,00')).toBe(15000);
    expect(parseBRLToCents('150.00')).toBe(15000);
    expect(parseBRLToCents('R$ 1.234,56')).toBe(123456);
    expect(parseBRLToCents('150')).toBe(15000);
    expect(parseBRLToCents('0,5')).toBe(50);
  });

  it('rejeita texto inválido', () => {
    expect(parseBRLToCents('')).toBeNull();
    expect(parseBRLToCents('abc')).toBeNull();
    expect(parseBRLToCents('-10,00')).toBeNull();
    expect(parseBRLToCents('10,999')).toBeNull();
    expect(parseBRLToCents('10,00<script>')).toBeNull();
    expect(parseBRLToCents('1.2.3,45')).toBeNull();
  });
});

describe('reaisToCents / centsToReais', () => {
  it('converte sem o erro clássico de float', () => {
    // 0,1 + 0,2 = 0,30000000000000004 em float — em centavos é exato.
    expect(reaisToCents(0.1 + 0.2)).toBe(30);
    expect(reaisToCents(1.005)).toBe(101);
    expect(centsToReais(1234)).toBe(12.34);
  });

  it('rejeita número não finito', () => {
    expect(() => reaisToCents(Number.NaN)).toThrow(TypeError);
    expect(() => reaisToCents(Number.POSITIVE_INFINITY)).toThrow(TypeError);
  });
});

describe('ceilCents', () => {
  it('arredonda para cima', () => {
    expect(ceilCents(100.2)).toBe(101);
    expect(ceilCents(100)).toBe(100);
  });
});
