import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import type { ItemChecklistSemanal } from '../models/item-checklist-semanal.model';
import type { SemanaControle } from '../models/semana-controle.model';
import type { Usuario } from '../models/usuario.model';
import { API_URL, API_TIMEOUT_MS } from "./api-config";


@Injectable({ providedIn: 'root' })
export class ObservacoesSemanaApiService {
  private readonly http = inject(HttpClient);

  carregar() {
    return forkJoin({
      semana: this.http.get<SemanaControle>(`${API_URL}/semanas/atual`, { timeout: API_TIMEOUT_MS }),
      operadores: this.http.get<Usuario[]>(`${API_URL}/usuarios`, {
        params: { ativo: 'true' },
        timeout: API_TIMEOUT_MS,
      }),
    });
  }

  salvarObservacao(semanaId: number, aquarioTanqueId: number, observacao: string) {
    return this.http.patch<ItemChecklistSemanal>(
      `${API_URL}/semanas/${semanaId}/itens/${aquarioTanqueId}/observacao`,
      { observacao },
      { timeout: API_TIMEOUT_MS },
    );
  }

  salvarResponsaveis(semanaId: number, responsaveis: string[]) {
    return this.http.put<SemanaControle>(
      `${API_URL}/semanas/${semanaId}/responsaveis`,
      { responsaveis },
      { timeout: API_TIMEOUT_MS },
    );
  }
}
