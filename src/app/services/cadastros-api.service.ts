import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { AquarioTanque } from '../models/aquario-tanque.model';
import type {
  EdicaoTarefaAvulsa,
  NovaTarefaAvulsa,
  TarefaAvulsa,
} from '../models/tarefa-avulsa.model';
import type { SemanaControle } from '../models/semana-controle.model';
import { API_TIMEOUT_MS, API_URL } from './api-config';

type DadosRecipiente = Pick<AquarioTanque, 'nomeRecipiente' | 'setor' | 'especies'>;

@Injectable({ providedIn: 'root' })
export class CadastrosApiService {
  private readonly http = inject(HttpClient);
  private readonly timeout = { timeout: API_TIMEOUT_MS };
  private readonly recipientes = `${API_URL}/aquarios-tanques`;
  private readonly tarefas = `${API_URL}/tarefas`;

  listarRecipientes() {
    return this.http.get<AquarioTanque[]>(this.recipientes, this.timeout);
  }

  consultarRecipiente(id: number) {
    return this.http.get<AquarioTanque>(`${this.recipientes}/${id}`, this.timeout);
  }

  salvarRecipiente(id: number | null, dados: DadosRecipiente) {
    return id === null
      ? this.http.post<AquarioTanque>(this.recipientes, dados, this.timeout)
      : this.http.put<AquarioTanque>(`${this.recipientes}/${id}`, dados, this.timeout);
  }

  alterarStatus(id: number, ativo: boolean) {
    return this.http.patch<AquarioTanque>(
      `${this.recipientes}/${id}/status`,
      { ativo },
      this.timeout,
    );
  }

  excluirRecipiente(id: number) {
    return this.http.delete<void>(`${this.recipientes}/${id}`, this.timeout);
  }

  listarTarefas(data: string) {
    return this.http.get<TarefaAvulsa[]>(this.tarefas, { ...this.timeout, params: { data } });
  }

  criarTarefa(dados: NovaTarefaAvulsa, criadoPor: string) {
    return this.http.post<TarefaAvulsa>(this.tarefas, { ...dados, criadoPor }, this.timeout);
  }

  editarTarefa(id: number, dados: EdicaoTarefaAvulsa) {
    const corpo: EdicaoTarefaAvulsa = {
      titulo: dados.titulo,
      descricao: dados.descricao,
      dataPrevista: dados.dataPrevista,
      ...(dados.responsavel?.trim() ? { responsavel: dados.responsavel.trim() } : {}),
    };
    return this.http.put<TarefaAvulsa>(`${this.tarefas}/${id}`, corpo, this.timeout);
  }

  alterarStatusTarefa(id: number, ativo: boolean) {
    return this.http.patch<TarefaAvulsa>(`${this.tarefas}/${id}/status`, { ativo }, this.timeout);
  }

  concluirTarefa(id: number, usuario: string) {
    return this.http.patch<TarefaAvulsa>(`${this.tarefas}/${id}/concluir`, null, {
      ...this.timeout,
      params: { usuario },
    });
  }

  listarSemanas() {
    return this.http.get<SemanaControle[]>(`${API_URL}/semanas`, this.timeout);
  }
}
