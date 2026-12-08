import { AquarioTanque } from './aquario-tanque.model';
import { RegistroDia } from './registro-dia.model';

export interface ItemChecklistSemanal {
  aquarioTanque: AquarioTanque;
  observacao: string;
  responsaveis: string[];
  registros: RegistroDia[];
}
