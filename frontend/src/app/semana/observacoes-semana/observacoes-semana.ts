import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import type { SemanaControle } from '../../models/semana-controle.model';
import type { Usuario } from '../../models/usuario.model';
import { ObservacoesSemanaApiService } from '../../services/observacoes-semana-api.service';

@Component({
  selector: 'app-observacoes-semana',
  imports: [DatePipe],
  templateUrl: './observacoes-semana.html',
  styleUrl: './observacoes-semana.scss',
})
export class ObservacoesSemana {
  private readonly api = inject(ObservacoesSemanaApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly semana = signal<SemanaControle | null>(null);
  readonly operadores = signal<Usuario[]>([]);
  readonly carregando = signal(false);
  readonly salvando = signal(false);
  readonly erro = signal('');
  readonly feedback = signal('');
  readonly responsaveisSelecionados = signal<string[]>([]);
  readonly rascunhos = signal<Record<number, string>>({});

  readonly nomesResponsaveis = computed(() => [
    ...new Set([
      ...this.operadores().filter((operador) => operador.ativo).map((operador) => operador.nome),
      ...(this.semana()?.responsaveis ?? []),
    ]),
  ]);

  constructor() {
    this.carregar();
  }

  carregar(): void {
    if (this.carregando() || this.salvando()) return;
    this.erro.set('');
    this.carregando.set(true);
    this.api.carregar().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: ({ semana, operadores }) => {
        this.semana.set(semana);
        this.operadores.set(operadores);
        this.responsaveisSelecionados.set([...semana.responsaveis]);
        this.rascunhos.set({});
      },
      error: () => this.erro.set('Não foi possível carregar a semana. Confira a conexão e tente novamente.'),
    });
  }

  selecionarResponsavel(nome: string, selecionado: boolean): void {
    this.responsaveisSelecionados.update((nomes) =>
      selecionado ? [...new Set([...nomes, nome])] : nomes.filter((item) => item !== nome),
    );
  }

  editarObservacao(id: number, texto: string): void {
    this.rascunhos.update((rascunhos) => ({ ...rascunhos, [id]: texto }));
  }

  salvarResponsaveis(): void {
    const semana = this.semana();
    if (!semana || this.salvando()) return;

    this.iniciarSalvamento();
    this.api.salvarResponsaveis(semana.id, this.responsaveisSelecionados()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.salvando.set(false)),
    ).subscribe({
      next: ({ responsaveis }) => {
        this.semana.update((atual) => atual && { ...atual, responsaveis });
        this.responsaveisSelecionados.set([...responsaveis]);
        this.feedback.set('Responsáveis da semana atualizados.');
      },
      error: (erro: unknown) => this.mostrarErroSalvamento(erro),
    });
  }

  salvarObservacao(id: number, nome: string, texto: string): void {
    const semana = this.semana();
    if (!semana || this.salvando()) return;

    this.iniciarSalvamento();
    this.api.salvarObservacao(semana.id, id, texto.trim()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.salvando.set(false)),
    ).subscribe({
      next: ({ observacao }) => {
        this.semana.update((atual) => atual && {
          ...atual,
          itens: atual.itens.map((item) =>
            item.aquarioTanque.id === id ? { ...item, observacao } : item,
          ),
        });
        this.editarObservacao(id, observacao ?? '');
        this.feedback.set(`Observação atualizada para ${nome}.`);
      },
      error: (erro: unknown) => this.mostrarErroSalvamento(erro),
    });
  }

  private iniciarSalvamento(): void {
    this.salvando.set(true);
    this.erro.set('');
    this.feedback.set('');
  }

  private mostrarErroSalvamento(erro: unknown): void {
    const detalhe = erro instanceof HttpErrorResponse && erro.status >= 400 && erro.status < 500
      ? erro.error?.mensagem ?? erro.error?.message
      : null;
    this.erro.set(typeof detalhe === 'string' && detalhe
      ? detalhe
      : 'Não foi possível confirmar o salvamento. Seus dados continuam na tela. Confira a conexão e tente salvar novamente.');
  }
}
