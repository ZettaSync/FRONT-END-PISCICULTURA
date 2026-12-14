export interface Usuario {
  id: number;
  nome: string;
  ativo: boolean;
  cargo?: string;
}

export type NovoUsuario = Pick<Usuario, 'nome'>;
