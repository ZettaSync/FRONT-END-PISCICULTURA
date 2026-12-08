export interface Usuario {
  id: number;
  nome: string;
  ativo: boolean;
}

export type NovoUsuario = Pick<Usuario, 'nome'>;
