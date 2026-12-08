import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import type { ItemChecklistSemanal } from '../models/item-checklist-semanal.model';
import type { RegistroDia } from '../models/registro-dia.model';
import type { SemanaControle } from '../models/semana-controle.model';
import { CadastrosApiService } from '../services/cadastros-api.service';

const DIAS = [
  { codigo: 'SEG', nome: 'Segunda-feira' },
  { codigo: 'TER', nome: 'Terça-feira' },
  { codigo: 'QUA', nome: 'Quarta-feira' },
  { codigo: 'QUI', nome: 'Quinta-feira' },
  { codigo: 'SEX', nome: 'Sexta-feira' },
] as const;

@Component({
  selector: 'app-historico-semanal',
  templateUrl: './historico-semanal.html',
  styleUrl: './historico-semanal.scss',
})
export class HistoricoSemanal {
  private readonly api = inject(CadastrosApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dias = DIAS;
  readonly atividades = ['limpeza', 'tpa'] as const;
  readonly semanas = signal<SemanaControle[]>([]);
  readonly semanaSelecionadaId = signal<number | null>(null);
  readonly semanaSelecionada = computed(() =>
    this.semanas().find((semana) => semana.id === this.semanaSelecionadaId()) ?? null,
  );
  readonly diasDaSemana = computed(() => this.dias.map((dia) => ({
    ...dia,
    registros: (this.semanaSelecionada()?.itens ?? []).flatMap((item) => {
      const registro = item.registros.find((entrada) => entrada.diaSemana === dia.codigo);
      return registro ? [{ item, registro }] : [];
    }),
  })));
  readonly carregando = signal(false);
  readonly erro = signal('');

  constructor() {
    this.carregar();
  }

  carregar(): void {
    if (this.carregando()) return;
    this.erro.set('');
    this.carregando.set(true);
    this.api.listarSemanas().pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: (semanas) => {
        const encerradas = semanas
          .filter((semana) => semana.dataFim.slice(0, 10) < this.dataHoje())
          .sort((a, b) => b.dataInicio.localeCompare(a.dataInicio));
        this.semanas.set(encerradas);
        const atualSelecionada = encerradas.some((semana) => semana.id === this.semanaSelecionadaId());
        if (!atualSelecionada) this.semanaSelecionadaId.set(encerradas[0]?.id ?? null);
      },
      error: () => this.erro.set('Não foi possível consultar o histórico. Confira a conexão e tente novamente.'),
    });
  }

  selecionarSemana(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    if (this.semanas().some((semana) => semana.id === id)) this.semanaSelecionadaId.set(id);
  }

  formatarData(data: string): string {
    const [ano, mes, dia] = data.slice(0, 10).split('-').map(Number);
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
      .format(new Date(ano, mes - 1, dia, 12));
  }

  formatarHorario(valor?: string): string {
    if (!valor) return '';
    const data = new Date(valor);
    return Number.isNaN(data.getTime())
      ? valor
      : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(data);
  }

  statusAtividade(registro: RegistroDia, atividade: 'limpeza' | 'tpa'): boolean {
    return atividade === 'limpeza' ? registro.limpezaFeita : registro.tpaFeita;
  }

  operadorAtividade(registro: RegistroDia, atividade: 'limpeza' | 'tpa'): string {
    return atividade === 'limpeza' ? registro.limpezaPor ?? '' : registro.tpaPor ?? '';
  }

  horarioAtividade(registro: RegistroDia, atividade: 'limpeza' | 'tpa'): string {
    return this.formatarHorario(atividade === 'limpeza' ? registro.limpezaHora : registro.tpaHora);
  }

  private dataHoje(): string {
    const hoje = new Date();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    return `${hoje.getFullYear()}-${mes}-${dia}`;
  }
}
