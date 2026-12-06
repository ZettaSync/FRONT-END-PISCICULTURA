export interface EventoRecipiente {
  data: string;
  descricao: string;
}
export interface AquarioTanque {
  historico?: EventoRecipiente[];
  id: number;
  nomeRecipiente: string;
  setor: string;
  especies: string[];
  ativo: boolean;
}
