export interface IdentidadeSessao {
  usuarioId: number;
  nome: string;
  cargo: string;
  expiraEm: string;
}

export interface SessaoAutenticada extends IdentidadeSessao {
  token: string;
}

export interface CadastroUsuario {
  nome: string;
  cargo: string;
  senhaEquipe: string;
}

export interface CredenciaisLogin {
  nome: string;
  senhaEquipe: string;
}

export interface UsuarioSessao {
  id: number;
  nome: string;
  cargo: string;
  ativo: true;
}
