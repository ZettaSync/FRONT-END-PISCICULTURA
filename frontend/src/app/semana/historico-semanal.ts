import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import type { SemanaControle } from '../models/semana-controle.model';
import { CadastrosApiService } from '../services/cadastros-api.service';

@Component({
  selector: 'app-historico-semanal',
  imports: [DatePipe],
  template: `
    <h1>Histórico semanal</h1>
    @if (carregando()) { <p role="status">Carregando semanas…</p> }
    @if (erro()) {
      <p role="alert">{{ erro() }}</p>
      <button class="operator-card" type="button" (click)="carregar()">Tentar novamente</button>
    }
    @for (semana of semanas(); track semana.id) {
      <details>
        <summary>Semana de {{ semana.dataInicio | date:'dd/MM/yyyy' }} a {{ semana.dataFim | date:'dd/MM/yyyy' }}</summary>
        <p>Responsáveis: {{ semana.responsaveis.join(', ') || 'Nenhum informado' }}</p>
        @for (item of semana.itens; track item.aquarioTanque.id) {
          <article>
            <h2>{{ item.aquarioTanque.nomeRecipiente }}</h2>
            <p>Observação: {{ item.observacao || 'Nenhuma' }}</p>
            <ul>
              @for (dia of item.registros; track dia.id) {
                <li>
                  <strong>{{ dia.diaSemana }}</strong>
                  · Limpeza: {{ dia.limpezaFeita ? (dia.limpezaPor || 'Concluída') : 'Pendente' }}
                  @if (dia.limpezaHora) { ({{ dia.limpezaHora | date:'dd/MM HH:mm' }}) }
                  · TPA: {{ dia.tpaFeita ? (dia.tpaPor || 'Concluída') : 'Pendente' }}
                  @if (dia.tpaHora) { ({{ dia.tpaHora | date:'dd/MM HH:mm' }}) }
                </li>
              } @empty { <li>Nenhum registro diário.</li> }
            </ul>
          </article>
        } @empty { <p>Nenhum recipiente nessa semana.</p> }
      </details>
    } @empty {
      @if (!carregando() && !erro()) { <p>Nenhuma semana registrada.</p> }
    }
  `,
  styles: [`
    details, article { padding: 1rem; border: 1px solid #617773; border-radius: .75rem; margin-block: .75rem; }
    summary, button { min-height: 48px; cursor: pointer; }
    li { margin-block: .5rem; }
  `],
})
export class HistoricoSemanal {
  private readonly api = inject(CadastrosApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly semanas = signal<SemanaControle[]>([]);
  readonly carregando = signal(false);
  readonly erro = signal('');

  constructor() { this.carregar(); }

  carregar(): void {
    if (this.carregando()) return;
    this.erro.set('');
    this.carregando.set(true);
    this.api.listarSemanas().pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: (semanas) => this.semanas.set(
        [...semanas].sort((a, b) => b.dataInicio.localeCompare(a.dataInicio)),
      ),
      error: () => this.erro.set('Não foi possível consultar o histórico. Confira a conexão.'),
    });
  }
}
