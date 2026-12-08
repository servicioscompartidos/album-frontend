import { describe, expect, it } from 'vitest';

import { filterName, firstName, maskIdentidad } from '@/lib/identidad';

describe('maskIdentidad', () => {
  it.each([
    ['', ''],
    ['0', '0'],
    ['0801', '0801'],
    ['08011', '0801-1'],
    ['08011997', '0801-1997'],
    ['080119970', '0801-1997-0'],
    ['0801199704643', '0801-1997-04643'],
  ])('mientras se escribe: %s → %s', (value, expected) => {
    expect(maskIdentidad(value)).toBe(expected);
  });

  it('lo pegado con guiones queda igual', () => {
    expect(maskIdentidad('0801-1997-04643')).toBe('0801-1997-04643');
  });

  it('quita lo que no es dígito (espacios, letras, guiones fuera de lugar)', () => {
    expect(maskIdentidad(' 0801 1997 04643 ')).toBe('0801-1997-04643');
    expect(maskIdentidad('080-11997-04643')).toBe('0801-1997-04643');
    expect(maskIdentidad('08a01')).toBe('0801');
  });

  it('no deja más de 13 dígitos', () => {
    expect(maskIdentidad('08011997046431234')).toBe('0801-1997-04643');
  });
});

describe('firstName', () => {
  it.each([
    ['María López', 'María'],
    ['  Ana  ', 'Ana'],
    ['', ''],
  ])('%s → %s', (name, expected) => {
    expect(firstName(name)).toBe(expected);
  });
});

describe('filterName', () => {
  it.each([
    ['Ana Torres', 'Ana Torres'],
    ['José Ñúñez Güell', 'José Ñúñez Güell'],
    ['Ana2 Torres!', 'Ana Torres'],
    ['María_López@3', 'MaríaLópez'],
    ['123-456', ''],
  ])('%s → %s', (value, expected) => {
    expect(filterName(value)).toBe(expected);
  });
});
