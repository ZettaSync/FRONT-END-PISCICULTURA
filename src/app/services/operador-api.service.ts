import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize } from 'rxjs';
import type { UsuarioSessao } from '../models/auth.model';
import type { Usuario } from '../models/usuario.model';
import { API_TIMEOUT_MS, API_URL } from './api-config';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class OperadorApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  readonly operadores = signal<Usuario[]>([]);
  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly operadorAtivo = computed<UsuarioSessao | null>(() => this.auth.usuario());
  private carregado = false;

  carregar(): void {
    if (this.carregando() || this.carregado || !this.auth.usuario()) return;
    this.erro.set('');
    this.carregando.set(true);
    this.http.get<Usuario[]>(`${API_URL}/usuarios`, {
      params: { ativo: 'true' }, timeout: API_TIMEOUT_MS,
    }).pipe(finalize(() => this.carregando.set(false))).subscribe({
      next: (operadores) => {
        this.operadores.set(operadores.filter((operador) => operador.ativo));
        this.carregado = true;
      },
      error: () => this.erro.set('Não foi possível carregar os operadores. Tente novamente.'),
    });
  }
}
