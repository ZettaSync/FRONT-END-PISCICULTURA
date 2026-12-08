import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import type { Usuario } from '../models/usuario.model';
import { API_TIMEOUT_MS, API_URL } from './api-config';

const CHAVE = 'piscicultura:operador-ativo-api';

@Injectable({ providedIn: 'root' })
export class OperadorApiService {
  private readonly http = inject(HttpClient);
  readonly operadores = signal<Usuario[]>([]);
  readonly carregando = signal(false);
  readonly erro = signal('');
  private readonly id = signal(this.lerId());
  readonly operadorAtivo = computed(() => this.operadores().find(
    (operador) => operador.ativo && operador.id === this.id(),
  ) ?? null);
  readonly operadorAtivo$ = toObservable(this.operadorAtivo);

  carregar(): void {
    if (this.carregando()) return;
    this.erro.set('');
    this.carregando.set(true);
    this.http.get<Usuario[]>(`${API_URL}/usuarios`, {
      params: { ativo: 'true' }, timeout: API_TIMEOUT_MS,
    }).pipe(finalize(() => this.carregando.set(false))).subscribe({
      next: (operadores) => this.operadores.set(operadores.filter((operador) => operador.ativo)),
      error: () => this.erro.set('Não foi possível carregar os operadores. Tente novamente.'),
    });
  }

  selecionar(id: number): boolean {
    if (!this.operadores().some((operador) => operador.ativo && operador.id === id)) return false;
    try {
      globalThis.localStorage?.setItem(CHAVE, String(id));
    } catch {
      this.erro.set('O navegador bloqueou a gravação da seleção.');
      return false;
    }
    this.id.set(id);
    this.erro.set('');
    return true;
  }

  private lerId(): number | null {
    try {
      const valor = globalThis.localStorage?.getItem(CHAVE);
      return valor ? Number(valor) : null;
    } catch {
      return null;
    }
  }
}
