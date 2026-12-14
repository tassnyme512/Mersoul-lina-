import { dateEcheance, joursCalendaires } from './calendrier.js';

describe('Jours calendaires à Tunis (RG-3)', () => {
  it('le jour même : J+0', () => {
    expect(
      joursCalendaires(new Date('2026-12-14T08:00:00Z'), new Date('2026-12-14T20:00:00Z')),
    ).toBe(0);
  });

  it('reçu à 23:30 (Tunis), le lendemain 08:00 : J+1', () => {
    // 23:30 à Tunis = 22:30 UTC (Tunis est en UTC+1).
    expect(
      joursCalendaires(new Date('2026-12-13T22:30:00Z'), new Date('2026-12-14T07:00:00Z')),
    ).toBe(1);
  });

  it('compte les jours du calendrier, pas des tranches de 24 h', () => {
    expect(
      joursCalendaires(new Date('2026-12-01T18:00:00Z'), new Date('2026-12-04T05:00:00Z')),
    ).toBe(3);
  });

  it('passe correctement d’un mois et d’une année à l’autre', () => {
    expect(
      joursCalendaires(new Date('2026-12-25T10:00:00Z'), new Date('2027-01-09T10:00:00Z')),
    ).toBe(15);
  });

  it('date d’échéance : réception + N jours', () => {
    expect(dateEcheance(new Date('2026-12-14T10:00:00Z'), 3)).toBe('2026-12-17');
    expect(dateEcheance(new Date('2026-12-30T10:00:00Z'), 7)).toBe('2027-01-06');
  });
});
