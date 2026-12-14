import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize } from 'rxjs';
import type { CadastroUsuario, CredenciaisLogin, IdentidadeSessao, SessaoAutenticada, UsuarioSessao } from '../models/auth.model';
import { API_TIMEOUT_MS, API_URL } from './api-config';

const STORAGE_KEY = 'lpo:sessao-token';
const LEGACY_STORAGE_KEY = 'lao:sessao-token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private token = '';
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inicializado = false;

  readonly sessao = signal<SessaoAutenticada | null>(null);
  readonly usuario = computed<UsuarioSessao | null>(() => {
    const sessao = this.sessao();
    return sessao ? { id: sessao.usuarioId, nome: sessao.nome, cargo: sessao.cargo, ativo: true } : null;
  });
  readonly carregandoSessao = signal(true);
  readonly ocupado = signal(false);
  readonly erro = signal('');
  readonly avisoSessao = signal('');

  inicializar(): void {
    if (this.inicializado) return;
    this.inicializado = true;
    this.token = this.lerToken();
    if (!this.token) {
      this.carregandoSessao.set(false);
      return;
    }

    this.http.get<IdentidadeSessao>(`${API_URL}/auth/sessao`, { timeout: API_TIMEOUT_MS })
      .pipe(finalize(() => this.carregandoSessao.set(false)))
      .subscribe({
        next: (identidade) => {
          const sessao = { ...identidade, token: this.token };
          if (this.sessaoValida(sessao)) this.ativarSessao(sessao);
          else {
            this.limparSessao();
            this.erro.set('A API retornou uma sessão inválida ou expirada. Entre novamente.');
          }
        },
        error: (erro: HttpErrorResponse) => {
          this.limparSessao();
          if (erro.status !== 401) this.erro.set('Não foi possível validar sua sessão. Tente novamente.');
        },
      });
  }

  login(credenciais: CredenciaisLogin): void {
    if (this.ocupado()) return;
    this.erro.set('');
    this.avisoSessao.set('');
    this.ocupado.set(true);
    this.http.post<SessaoAutenticada>(`${API_URL}/auth/login`, credenciais, { timeout: API_TIMEOUT_MS })
      .pipe(finalize(() => this.ocupado.set(false)))
      .subscribe({
        next: (sessao) => {
          if (!this.sessaoValida(sessao)) {
            this.erro.set('A API retornou uma sessão inválida ou expirada.');
            return;
          }
          this.ativarSessao(sessao);
        },
        error: (erro: HttpErrorResponse) => this.erro.set(
          erro.status === 401
            ? 'Nome ou senha da equipe inválidos, ou usuário inativo.'
            : this.mensagemErro(erro, 'Não foi possível entrar. Confira a conexão e tente novamente.'),
        ),
      });
  }

  cadastrar(dados: CadastroUsuario, aoConcluir: (nome: string) => void): void {
    if (this.ocupado()) return;
    this.erro.set('');
    this.ocupado.set(true);
    this.http.post<{ id: number; nome: string; cargo: string }>(
      `${API_URL}/usuarios`, dados, { timeout: API_TIMEOUT_MS },
    ).pipe(finalize(() => this.ocupado.set(false))).subscribe({
      next: (usuario) => {
        this.erro.set('');
        aoConcluir(usuario.nome);
      },
      error: (erro: HttpErrorResponse) => this.erro.set(
        erro.status === 400
          ? this.mensagemErro(erro, 'Dados inválidos ou nome já cadastrado. Confira os campos e tente novamente.')
          : this.mensagemErro(erro, 'Não foi possível cadastrar o usuário. Tente novamente.'),
      ),
    });
  }

  logout(): void {
    if (!this.token) {
      this.limparSessao();
      return;
    }
    this.ocupado.set(true);
    this.http.post<void>(`${API_URL}/auth/logout`, null, { timeout: API_TIMEOUT_MS })
      .pipe(finalize(() => {
        this.limparSessao();
        this.ocupado.set(false);
      }))
      .subscribe({ error: () => this.avisoSessao.set('A sessão local foi encerrada; não foi possível confirmar o encerramento na API.') });
  }

  tokenParaRequisicao(): string | null {
    if (this.sessao() && Date.parse(this.sessao()!.expiraEm) <= Date.now()) {
      this.expirar('Sua sessão expirou. Entre novamente para continuar.');
    }
    return this.token || null;
  }

  expirar(mensagem = 'Sua sessão expirou. Entre novamente para continuar.'): void {
    this.limparSessao();
    this.avisoSessao.set(mensagem);
  }

  private ativarSessao(sessao: SessaoAutenticada): void {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, sessao.token);
    } catch {
      this.erro.set('O navegador bloqueou o armazenamento seguro da sessão.');
      return;
    }
    this.token = sessao.token;
    this.sessao.set(sessao);
    this.avisoSessao.set('');
    this.erro.set('');
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = setTimeout(
      () => this.expirar('Sua sessão expirou. Entre novamente para continuar.'),
      Math.max(0, Date.parse(sessao.expiraEm) - Date.now()),
    );
  }

  private sessaoValida(sessao: SessaoAutenticada): boolean {
    return !!sessao.token && Number.isInteger(sessao.usuarioId) && !!sessao.nome.trim() &&
      !!sessao.cargo.trim() && Number.isFinite(Date.parse(sessao.expiraEm)) &&
      Date.parse(sessao.expiraEm) > Date.now();
  }

  private limparSessao(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.token = '';
    this.sessao.set(null);
    try {
      globalThis.localStorage?.removeItem(STORAGE_KEY);
      globalThis.localStorage?.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Mantém a sessão encerrada em memória mesmo sem acesso ao armazenamento.
    }
  }

  private lerToken(): string {
    try {
      const armazenamento = globalThis.localStorage;
      const tokenAtual = armazenamento?.getItem(STORAGE_KEY);
      if (tokenAtual) return tokenAtual;
      const tokenAntigo = armazenamento?.getItem(LEGACY_STORAGE_KEY);
      if (tokenAntigo) {
        armazenamento?.setItem(STORAGE_KEY, tokenAntigo);
        armazenamento?.removeItem(LEGACY_STORAGE_KEY);
      }
      return tokenAntigo ?? '';
    } catch {
      return '';
    }
  }

  private mensagemErro(erro: HttpErrorResponse, fallback: string): string {
    const corpo: unknown = erro.error;
    if (corpo && typeof corpo === 'object' && 'mensagem' in corpo && typeof corpo.mensagem === 'string') {
      return corpo.mensagem;
    }
    return fallback;
  }
}
