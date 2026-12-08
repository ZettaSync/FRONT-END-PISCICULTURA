import { ItemChecklistSemanal } from './item-checklist-semanal.model';

export interface SemanaControle {
  id: number;
  dataInicio: string;
  dataFim: string;
  responsaveis: string[];
  itens: ItemChecklistSemanal[];
}
