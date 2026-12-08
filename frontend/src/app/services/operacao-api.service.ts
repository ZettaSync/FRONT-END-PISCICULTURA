import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { RegistroDia } from '../models/registro-dia.model';
import type { RotinaDia } from '../models/rotina-dia.model';
import type { SemanaControle } from '../models/semana-controle.model';
import { API_TIMEOUT_MS, API_URL } from './api-config';

@Injectable({ providedIn: 'root' })
export class OperacaoApiService {
  private readonly http = inject(HttpClient);

  carregarChecklist() {
    return this.http.get<SemanaControle>(`${API_URL}/semanas/atual`, { timeout: API_TIMEOUT_MS });
  }

  atualizarRegistro(
    id: number,
    acao: 'marcar' | 'desfazer',
    tipo: 'LIMPEZA' | 'TPA',
    usuarioId: number,
  ) {
    return this.http.patch<RegistroDia>(
      `${API_URL}/registros/${id}/${acao}`,
      { tipo, usuarioId },
      { timeout: API_TIMEOUT_MS },
    );
  }

  listarRotina() {
    return this.http.get<RotinaDia[]>(`${API_URL}/rotina`, { timeout: API_TIMEOUT_MS });
  }

  salvarRotina(dia: RotinaDia) {
    return this.http.put<RotinaDia>(`${API_URL}/rotina/${dia.diaSemana}`, dia, {
      timeout: API_TIMEOUT_MS,
    });
  }
}
