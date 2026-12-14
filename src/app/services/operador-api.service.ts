import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, tap } from 'rxjs';
import type { Usuario } from '../models/usuario.model';
import { API_URL, API_TIMEOUT_MS } from './api-config';

interface Sessao {
  token: string;
  usuarioId: number;
  nome: string;
  cargo: string;
  expiraEm: string;
}
const chave = 'lpo:sessao';
const opcoes = { timeout: API_TIMEOUT_MS };

@Injectable({ providedIn: 'root' })
export class OperadorApiService {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly operadorAtivo = signal<Usuario | null>(null);
  readonly operadores = signal<Usuario[]>([]);
  readonly aviso = signal('');
  readonly ocupado = signal(false);
  readonly pendente = signal(false);
  token = sessionStorage.getItem(chave);

  enviar(nome: string, senhaEquipe: string, cargo?: string) {
    if (this.ocupado()) return;
    this.aviso.set('');
    this.ocupado.set(true);
    const pedido =
      cargo === undefined
        ? this.http
            .post<Sessao>(API_URL + '/auth/login', { nome, senhaEquipe }, opcoes)
            .pipe(tap((s) => this.ativar(s)))
        : this.http.post<unknown>(API_URL + '/usuarios', { nome, cargo, senhaEquipe }, opcoes);
    return pedido.pipe(finalize(() => this.ocupado.set(false)));
  }
  consultar() {
    const token = this.token;
    if (!token || this.ocupado()) return;
    this.ocupado.set(true);
    this.http
      .get<Sessao>(API_URL + '/auth/sessao', opcoes)
      .pipe(finalize(() => this.ocupado.set(false)))
      .subscribe({
        next: (s) => {
          if (this.token === token && !this.operadorAtivo()) this.ativar(s);
        },
        error: (e) => {
          if (this.token !== token) return;
          if (e.status === 401) this.encerrar('Sessão expirada. Entre novamente.');
          else if (!this.operadorAtivo()) {
            this.pendente.set(true);
            this.aviso.set('Não foi possível consultar a sessão. Verifique a conexão.');
          }
        },
      });
  }
  private ativar(s: Sessao) {
    if (!s?.token || !s.usuarioId || !s.nome) throw new Error('Sessão inválida');
    sessionStorage.setItem(chave, s.token);
    this.token = s.token;
    this.pendente.set(false);
    this.aviso.set('');
    const pessoa = { id: s.usuarioId, nome: s.nome, ativo: true };
    this.operadorAtivo.set(pessoa);
    this.operadores.set([pessoa]);
    this.http.get<Usuario[]>(API_URL + '/usuarios?ativo=true', opcoes).subscribe({
      next: (lista) => {
        if (this.token === s.token) this.operadores.set(lista);
      },
      error: () => {
        if (this.token === s.token)
          this.aviso.set('Não foi possível carregar a equipe. Recarregue a página.');
      },
    });
  }
  sair() {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.http
      .post(API_URL + '/auth/logout', null, opcoes)
      .pipe(finalize(() => this.ocupado.set(false)))
      .subscribe({
        next: () => this.encerrar(''),
        error: (e) =>
          this.encerrar(
            e.status === 401
              ? ''
              : 'Você saiu deste navegador. Não foi possível confirmar a saída no servidor.',
          ),
      });
  }
  encerrar(mensagem: string) {
    this.token = null;
    sessionStorage.removeItem(chave);
    this.operadorAtivo.set(null);
    this.operadores.set([]);
    this.pendente.set(false);
    this.aviso.set(mensagem);
    void this.router.navigateByUrl('/', { replaceUrl: true });
  }
}

export const autenticar: HttpInterceptorFn = (req, next) => {
  if (
    !req.url.startsWith(API_URL + '/') ||
    req.url === API_URL + '/auth/login' ||
    req.url === API_URL + '/usuarios'
  )
    return next(req);
  const servico = inject(OperadorApiService);
  const token = servico.token;
  if (!token) return next(req);
  return next(req.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    tap({
      error: (e) => {
        if (e.status === 401 && token === servico.token)
          servico.encerrar('Sessão expirada. Entre novamente.');
      },
    }),
  );
};
