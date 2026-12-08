export interface RotinaDia {
  id: number;
  diaSemana: 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX';
  atividades: string[];
  ativo: boolean;
}
