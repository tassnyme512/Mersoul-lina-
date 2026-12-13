import { jourCompact, numeroSuivant, prefixeDuJour } from './numerotation.js';

describe('Numéro interne SITE-AAAAMMJJ-NNNN', () => {
  it('le premier courrier du jour reçoit 0001', () => {
    expect(numeroSuivant('TUN-20261213-', null)).toBe('TUN-20261213-0001');
  });

  it('les suivants s’incrémentent', () => {
    expect(numeroSuivant('TUN-20261213-', 'TUN-20261213-0009')).toBe('TUN-20261213-0010');
  });

  it('le jour suit l’heure de Tunis : 23h30 UTC le 13 = déjà le 14 à Tunis', () => {
    expect(jourCompact(new Date('2026-12-13T23:30:00Z'))).toBe('20261214');
    expect(prefixeDuJour('CHA', new Date('2026-12-13T10:00:00Z'))).toBe('CHA-20261213-');
  });
});
