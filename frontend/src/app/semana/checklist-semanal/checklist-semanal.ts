import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { finalize, take } from 'rxjs';
import { ItemChecklistSemanal } from '../../models/item-checklist-semanal.model';
import { RegistroDia } from '../../models/registro-dia.model';
import type { AtividadeChecklist, DiaChecklist } from '../../services/checklist-semanal.service';
import type { SemanaControle } from '../../models/semana-controle.model';
import { OperacaoApiService } from '../../services/operacao-api.service';
import { OperadorApiService } from '../../services/operador-api.service';

const DIAS: { codigo: DiaChecklist; nome: string; abreviacao: string }[] = [
  { codigo: 'SEG', nome: 'Segunda-feira', abreviacao: 'SEG' },
  { codigo: 'TER', nome: 'Terça-feira', abreviacao: 'TER' },
  { codigo: 'QUA', nome: 'Quarta-feira', abreviacao: 'QUA' },
  { codigo: 'QUI', nome: 'Quinta-feira', abreviacao: 'QUI' },
  { codigo: 'SEX', nome: 'Sexta-feira', abreviacao: 'SEX' },
];

@Component({
  selector: 'app-checklist-semanal',
  imports: [MatSnackBarModule],
  templateUrl: './checklist-semanal.html',
  styleUrl: './checklist-semanal.scss',
})
export class ChecklistSemanal {
  private readonly api = inject(OperacaoApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly operadorAtivo = inject(OperadorApiService).operadorAtivo;
  private readonly snackBar = inject(MatSnackBar);

  readonly dias = DIAS;
  readonly semana = signal<SemanaControle | null>(null);
  readonly carregando = signal(false);
  readonly erro = signal('');

  constructor() {
    this.carregar();
  }

  carregar(): void {
    if (this.carregando() || this.marcando()) return;
    this.carregando.set(true);
    this.erro.set('');
    this.api.carregarChecklist().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: (semana) => this.semana.set(semana),
      error: () => this.erro.set('Não foi possível consultar o checklist. Confira a conexão e tente novamente.'),
    });
  }

  readonly diaSelecionado = signal(this.diaUtilAtual());
  readonly setorSelecionado = signal('');
  readonly busca = signal('');
  readonly marcando = signal('');

  get diaSelecionadoIndex(): number {
    return this.dias.findIndex(({ codigo }) => codigo === this.diaSelecionado());
  }

  readonly setores = computed(() => [
    ...new Set(this.semana()?.itens.map(({ aquarioTanque }) => aquarioTanque.setor).filter(Boolean) ?? []),
  ].sort((a, b) => a.localeCompare(b, 'pt-BR')));

  readonly itensFiltrados = computed(() => {
    const itens = this.semana()?.itens ?? [];
    const setor = this.setorSelecionado();
    const busca = this.normalizar(this.busca());
    return itens.filter(({ aquarioTanque }) => {
      const correspondeSetor = !setor || aquarioTanque.setor === setor;
      const correspondeBusca = !busca ||
        this.normalizar(aquarioTanque.nomeRecipiente).includes(busca) ||
        aquarioTanque.especies.some((especie) => this.normalizar(especie).includes(busca));
      return correspondeSetor && correspondeBusca;
    });
  });

  selecionarDia(dia: DiaChecklist): void {
    this.diaSelecionado.set(dia);
  }

  selecionarSetor(event: Event): void {
    this.setorSelecionado.set((event.target as HTMLSelectElement).value);
  }

  atualizarBusca(event: Event): void {
    this.busca.set((event.target as HTMLInputElement).value);
  }

  registroDoDia(item: ItemChecklistSemanal): RegistroDia | undefined {
    return item.registros.find(({ diaSemana }) => diaSemana === this.diaSelecionado());
  }

  estaMarcado(item: ItemChecklistSemanal, atividade: AtividadeChecklist): boolean {
    const registro = this.registroDoDia(item);
    if (!registro) return false;
    return atividade === 'limpeza' ? registro.limpezaFeita : registro.tpaFeita;
  }

  quemMarcou(item: ItemChecklistSemanal, atividade: AtividadeChecklist): string {
    const registro = this.registroDoDia(item);
    const operador = atividade === 'limpeza' ? registro?.limpezaPor : registro?.tpaPor;
    const horario = atividade === 'limpeza' ? registro?.limpezaHora : registro?.tpaHora;
    return operador && horario ? `${operador} · ${this.formatarHorario(horario)}` : '';
  }

  marcar(item: ItemChecklistSemanal, atividade: AtividadeChecklist): void {
    const registro = this.registroDoDia(item);
    if (!registro || this.estaMarcado(item, atividade)) return;
    this.atualizarRegistro(registro.id, atividade, 'marcar', item.aquarioTanque.nomeRecipiente);
  }

  private atualizarRegistro(
    id: number,
    atividade: AtividadeChecklist,
    acao: 'marcar' | 'desfazer',
    nomeTanque: string,
  ): void {
    if (this.marcando() || this.carregando() || this.erro()) return;
    const operador = this.operadorAtivo();
    if (!operador) {
      this.mostrarErro(new Error('Selecione um operador ativo cadastrado na API.'));
      return;
    }

    this.marcando.set(String(id));
    this.api.atualizarRegistro(id, acao, atividade === 'limpeza' ? 'LIMPEZA' : 'TPA', operador.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.marcando.set('')),
    ).subscribe({
      next: (registro) => {
        this.semana.update((semana) => semana && {
          ...semana,
          itens: semana.itens.map((item) => ({
            ...item,
            registros: item.registros.map((dia) => dia.id === id ? registro : dia),
          })),
        });
        if (acao === 'desfazer') {
          this.snackBar.open(`Marcação desfeita por ${operador.nome}.`, 'Fechar', { duration: 2400 });
          return;
        }
        const label = atividade === 'limpeza' ? 'Limpeza' : 'TPA';
        this.snackBar.open(`${label} registrada · ${nomeTanque}`, 'Desfazer', {
          duration: 8000, horizontalPosition: 'center', verticalPosition: 'top',
          panelClass: ['checklist-snackbar'],
        }).onAction().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() =>
          this.atualizarRegistro(id, atividade, 'desfazer', nomeTanque),
        );
      },
      error: () => this.erro.set('Não foi possível confirmar a alteração. Atualize o checklist antes de tentar novamente.'),
    });
  }

  formatarData(data: string): string {
    const [ano, mes, dia] = data.split('-').map(Number);
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
      .format(new Date(ano, mes - 1, dia, 12));
  }

  private mostrarErro(erro: unknown): void {
    const mensagem = erro instanceof Error ? erro.message : 'Não foi possível atualizar o checklist.';
    this.snackBar.open(mensagem, 'Fechar', {
      duration: 5000,
      horizontalPosition: 'center',
      verticalPosition: 'top',
    });
  }

  private normalizar(texto: string): string {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  }

  private diaUtilAtual(): DiaChecklist {
    const hoje = new Date().getDay();
    return hoje >= 1 && hoje <= 5 ? DIAS[hoje - 1].codigo : 'SEG';
  }

  private formatarHorario(valor: string): string {
    return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
      .format(new Date(valor));
  }
}
