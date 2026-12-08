import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { RotinaDia } from '../models/rotina-dia.model';
import { OperacaoApiService } from '../services/operacao-api.service';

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
  private readonly api = inject(OperacaoApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly rotinas = signal<RotinaDia[]>([]);
  readonly dias = computed(() => [...this.rotinas()].sort(
    (a, b) => Object.keys(NOMES_DOS_DIAS).indexOf(a.diaSemana) -
      Object.keys(NOMES_DOS_DIAS).indexOf(b.diaSemana),
  ));
  readonly nomesDosDias = NOMES_DOS_DIAS;
  readonly areas = AREAS_DA_ROTINA;
  readonly atividadesEditadas = signal<Record<number, string[]>>({});
  readonly feedback = signal('');
  readonly erro = signal('');
  readonly carregando = signal(false);
  readonly salvando = signal(false);

  constructor() {
    this.carregar();
  }

  carregar(): void {
    if (this.carregando() || this.salvando()) return;
    this.erro.set('');
    this.carregando.set(true);
    this.api.listarRotina().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: (rotinas) => {
        this.rotinas.set(rotinas);
        this.atividadesEditadas.set(Object.fromEntries(
          rotinas.map((dia) => [dia.id, [...dia.atividades]]),
        ));
      },
      error: () => this.erro.set('Não foi possível carregar a rotina. Confira a conexão e tente novamente.'),
    });
  }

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
    const atividades = this.atividadesDoDia(dia.id).map((atividade) => atividade.trim()).filter(Boolean);
    this.enviar({ ...dia, atividades }, true);
  }

  alternarAtivo(dia: RotinaDia, campo: HTMLInputElement): void {
    const ativo = campo.checked;
    campo.checked = dia.ativo;
    this.enviar({ ...dia, ativo }, false);
  }

  private enviar(dia: RotinaDia, substituirRascunho: boolean): void {
    if (this.salvando() || this.carregando()) return;
    this.limparFeedback();
    this.salvando.set(true);
    this.api.salvarRotina(dia).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.salvando.set(false)),
    ).subscribe({
      next: (atualizado) => {
        this.rotinas.update((dias) => dias.map((item) => item.id === dia.id ? atualizado : item));
        if (substituirRascunho) {
          this.atividadesEditadas.update((rascunhos) => ({ ...rascunhos, [dia.id]: [...atualizado.atividades] }));
        }
        this.feedback.set(`Rotina de ${this.nomesDosDias[dia.diaSemana]} salva.`);
      },
      error: () => this.erro.set('Não foi possível confirmar a alteração. O rascunho continua na tela. Tente novamente.'),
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
