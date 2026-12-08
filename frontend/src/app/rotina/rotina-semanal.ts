import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { RotinaDia } from '../models/rotina-dia.model';
import { RotinaService } from '../services/rotina.service';

const NOMES_DOS_DIAS: Record<RotinaDia['diaSemana'], string> = {
  SEG: 'Segunda-feira',
  TER: 'Terça-feira',
  QUA: 'Quarta-feira',
  QUI: 'Quinta-feira',
  SEX: 'Sexta-feira',
};

export const AREAS_DA_ROTINA: Record<RotinaDia['diaSemana'], string> = {
  SEG: 'Aquários',
  TER: 'Plantas',
  QUA: 'Alvenaria',
  QUI: 'Caixas',
  SEX: 'Limpeza',
};

@Component({
  selector: 'app-rotina-semanal',
  templateUrl: './rotina-semanal.html',
  styleUrl: './rotina-semanal.scss',
})
export class RotinaSemanal {
  private readonly rotinaService = inject(RotinaService);

  readonly rotinas = toSignal(this.rotinaService.listar(), { initialValue: [] });
  readonly dias = computed(() => [...this.rotinas()].sort((a, b) => a.id - b.id));
  readonly nomesDosDias = NOMES_DOS_DIAS;
  readonly areas = AREAS_DA_ROTINA;
  readonly atividadesEditadas = signal<Record<number, string[]>>(
    Object.fromEntries(this.rotinaService.consultar().map((rotina) => [rotina.id, [...rotina.atividades]])),
  );
  readonly feedback = signal('');
  readonly erro = signal('');

  atividadesDoDia(id: number): string[] {
    return this.atividadesEditadas()[id] ?? [];
  }

  atualizarAtividade(id: number, indice: number, texto: string): void {
    this.atualizarRascunho(id, (atividades) =>
      atividades.map((atividade, posicao) => posicao === indice ? texto : atividade),
    );
    this.limparFeedback();
  }

  adicionarAtividade(id: number): void {
    this.atualizarRascunho(id, (atividades) => [...atividades, '']);
    this.limparFeedback();
  }

  removerAtividade(id: number, indice: number): void {
    this.atualizarRascunho(id, (atividades) => atividades.filter((_, posicao) => posicao !== indice));
    this.limparFeedback();
  }

  salvar(dia: RotinaDia): void {
    this.erro.set('');
    const atividades = this.atividadesDoDia(dia.id).map((atividade) => atividade.trim()).filter(Boolean);
    this.rotinaService.salvar(dia.id, { atividades, ativo: dia.ativo }).pipe(take(1)).subscribe({
      next: () => {
        this.atividadesEditadas.update((rascunhos) => ({ ...rascunhos, [dia.id]: [...atividades] }));
        this.feedback.set(`Rotina de ${this.nomesDosDias[dia.diaSemana]} salva.`);
      },
      error: (falha: unknown) => this.erro.set(
        falha instanceof Error ? falha.message : 'Não foi possível salvar a rotina.',
      ),
    });
  }

  alternarAtivo(dia: RotinaDia, ativo: boolean): void {
    this.erro.set('');
    this.rotinaService.salvar(dia.id, { atividades: dia.atividades, ativo }).pipe(take(1)).subscribe({
      next: () => this.feedback.set(
        `Rotina de ${this.nomesDosDias[dia.diaSemana]} ${ativo ? 'ativada' : 'desativada'}.`,
      ),
      error: (falha: unknown) => this.erro.set(
        falha instanceof Error ? falha.message : 'Não foi possível alterar o status da rotina.',
      ),
    });
  }

  private atualizarRascunho(id: number, atualizar: (atividades: string[]) => string[]): void {
    this.atividadesEditadas.update((rascunhos) => ({
      ...rascunhos,
      [id]: atualizar([...(rascunhos[id] ?? [])]),
    }));
  }

  private limparFeedback(): void {
    this.feedback.set('');
    this.erro.set('');
  }
}
