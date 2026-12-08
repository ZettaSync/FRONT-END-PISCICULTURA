export interface RegistroDia {
  id: number;
  diaSemana: 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX';
  limpezaFeita: boolean;
  limpezaPor?: string;
  limpezaHora?: string;
  tpaFeita: boolean;
  tpaPor?: string;
  tpaHora?: string;
}
