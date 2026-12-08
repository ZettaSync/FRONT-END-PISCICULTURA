import { mockData } from './mock-data';

describe('mockData', () => {
  it('should provide the official 29 species and five sectors', () => {
    expect(mockData.especies).toHaveLength(29);
    expect(new Set(mockData.especies).size).toBe(29);
    expect(mockData.setores).toEqual([
      'Salão Principal (Aquários)',
      'Áreas A, B e C (Bettas)',
      'Quarentenário',
      'Área Externa — Tanques de Alvenaria',
      "Área Externa — Caixas-d'água e Plantas Aquáticas",
    ]);
  });

  it('should align routines with the documented weekday division', () => {
    expect(mockData.rotinas.map(({ diaSemana }) => diaSemana)).toEqual([
      'SEG',
      'TER',
      'QUA',
      'QUI',
      'SEX',
    ]);
    expect(mockData.operadores).toEqual([
      { id: 1, nome: 'Débora', ativo: true },
    ]);
  });
});
