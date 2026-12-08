import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { finalize, take } from 'rxjs';
import { ItemChecklistSemanal } from '../../models/item-checklist-semanal.model';
import { RegistroDia } from '../../models/registro-dia.model';
import {
  AcaoChecklist,
  AtividadeChecklist,
  ChecklistSemanalService,
  DiaChecklist,
} from '../../services/checklist-semanal.service';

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
  private readonly checklistService = inject(ChecklistSemanalService);
  private readonly snackBar = inject(MatSnackBar);

  readonly dias = DIAS;
  readonly inicioSemana = this.calcularSegunda(new Date());
  readonly inicioSemanaISO = this.dataLocal(this.inicioSemana);
  readonly semana = toSignal(this.checklistService.consultarSemana(this.inicioSemanaISO), {
    initialValue: null,
  });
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

  chaveAcao(item: ItemChecklistSemanal, atividade: AtividadeChecklist): string {
    return `${item.aquarioTanque.id}-${this.diaSelecionado()}-${atividade}`;
  }

  marcar(item: ItemChecklistSemanal, atividade: AtividadeChecklist): void {
    const chave = this.chaveAcao(item, atividade);
    if (this.estaMarcado(item, atividade) || this.marcando()) return;

    this.marcando.set(chave);
    this.checklistService.marcar(
      this.inicioSemanaISO,
      item.aquarioTanque.id,
      this.diaSelecionado(),
      atividade,
    ).pipe(
      take(1),
      finalize(() => this.marcando.set('')),
    ).subscribe({
      next: (acao) => this.mostrarDesfazer(item, atividade, acao),
      error: (erro: unknown) => this.mostrarErro(erro),
    });
  }

  formatarData(data: string): string {
    const [ano, mes, dia] = data.split('-').map(Number);
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
      .format(new Date(ano, mes - 1, dia, 12));
  }

  private mostrarDesfazer(item: ItemChecklistSemanal, atividade: AtividadeChecklist, acao: AcaoChecklist): void {
    const label = atividade === 'limpeza' ? 'Limpeza' : 'TPA';
    this.snackBar.open(`${label} registrada · ${item.aquarioTanque.nomeRecipiente}`, 'Desfazer', {
      duration: 8000,
      horizontalPosition: 'center',
      verticalPosition: 'top',
      panelClass: ['checklist-snackbar'],
    }).onAction().pipe(take(1)).subscribe(() => this.desfazer(acao));
  }

  private desfazer(acao: AcaoChecklist): void {
    this.checklistService.desfazer(acao).pipe(take(1)).subscribe({
      next: (evento) => this.snackBar.open(`Marcação desfeita por ${evento.operador}.`, undefined, {
        duration: 2400,
        horizontalPosition: 'center',
        verticalPosition: 'top',
      }),
      error: (erro: unknown) => this.mostrarErro(erro),
    });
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

  private calcularSegunda(data: Date): Date {
    const diasDesdeSegunda = (data.getDay() + 6) % 7;
    return new Date(data.getFullYear(), data.getMonth(), data.getDate() - diasDesdeSegunda, 12);
  }

  private dataLocal(data: Date): string {
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${data.getFullYear()}-${mes}-${dia}`;
  }

  private formatarHorario(valor: string): string {
    return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
      .format(new Date(valor));
  }
}
