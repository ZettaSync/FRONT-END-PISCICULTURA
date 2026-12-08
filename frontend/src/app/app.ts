import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { OperadorService } from './services/operador.service';

@Component({
  selector: 'app-root',
  imports: [AsyncPipe, RouterOutlet],
  templateUrl: './app.html',
  styleUrls: ['./app.scss', './operador-picker.scss'],
})
export class App {
  private readonly operadorService = inject(OperadorService);
  readonly activeOperator$ = this.operadorService.operadorAtivo$;
  readonly operadores = toSignal(this.operadorService.listar(), { initialValue: [] });
  readonly trocandoOperador = signal(false);
  readonly erroOperador = signal('');
  readonly currentWeek = this.getCurrentWeekLabel(new Date());
  readonly navigationItems = [
    {
      id: 'home',
      label: 'Início',
      description: 'Visão geral da operação do laboratório.',
    },
    {
      id: 'checklist',
      label: 'Checklist',
      description: 'Acesse o checklist semanal de limpeza e TPA.',
    },
    {
      id: 'tasks',
      label: 'Tarefas',
      description: 'Acesse as tarefas e pendências do dia.',
    },
    {
      id: 'routine',
      label: 'Rotina',
      description: 'Acesse o quadro de rotinas semanais.',
    },
  ] as const;
  readonly activeSection = signal<(typeof this.navigationItems)[number]>(
    this.navigationItems[0],
  );

  selecionarOperador(id: number, botao: HTMLButtonElement): void {
    this.erroOperador.set('');
    this.operadorService.selecionar(id).subscribe({
      next: () => {
        this.trocandoOperador.set(false);
        botao.focus();
      },
      error: (erro: unknown) =>
        this.erroOperador.set(erro instanceof Error ? erro.message : 'Não foi possível selecionar o operador.'),
    });
  }

  private getCurrentWeekLabel(today: Date): string {
    const monday = new Date(today);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));

    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);

    const startDay = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
    }).format(monday);
    const endDate = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(friday);

    return `Semana ${startDay} – ${endDate}`;
  }
}
