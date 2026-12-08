export interface TarefaAvulsa {
  id: number;
  titulo: string;
  descricao?: string;
  dataPrevista: string;
  criadoPor: string;
  responsavel?: string;
  ativo: boolean;
  concluida: boolean;
  concluidaPor?: string;
  horarioConclusao?: string;
}

export type NovaTarefaAvulsa = Pick<TarefaAvulsa, 'titulo' | 'dataPrevista'> &
  Partial<Pick<TarefaAvulsa, 'descricao' | 'responsavel'>>;

export type EdicaoTarefaAvulsa = Partial<
  Pick<TarefaAvulsa, 'titulo' | 'descricao' | 'dataPrevista' | 'responsavel'>
>;
