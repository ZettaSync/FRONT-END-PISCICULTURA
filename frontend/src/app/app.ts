import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { OperadorApiService } from './services/operador-api.service';

@Component({
  selector: 'app-root',
  imports: [AsyncPipe, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrls: ['./app.scss', './operador-picker.scss'],
})
export class App {
  private readonly operadorService = inject(OperadorApiService);
  readonly activeOperator$ = this.operadorService.operadorAtivo$;
  readonly operadores = this.operadorService.operadores;
  readonly trocandoOperador = signal(false);
  readonly erroOperador = this.operadorService.erro;
  readonly carregandoOperadores = this.operadorService.carregando;

  constructor() {
    this.carregarOperadores();
  }

  carregarOperadores(): void {
    this.operadorService.carregar();
  }
  readonly currentWeek = this.getCurrentWeekLabel(new Date());
  private readonly router = inject(Router);
  readonly inicioAtivo = toSignal(
    this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
      map((evento) => this.ePaginaInicial(evento.urlAfterRedirects)),
    ),
    { initialValue: this.ePaginaInicial(this.router.url) },
  );
  readonly navigationItems = [
    { id: 'home', label: 'Início', rota: '/' },
    { id: 'checklist', label: 'Checklist', rota: '/checklist' },
    { id: 'tasks', label: 'Tarefas', rota: '/tarefas' },
    { id: 'routine', label: 'Rotina', rota: '/rotina' },
  ] as const;

  private ePaginaInicial(url: string): boolean {
    return !this.router.parseUrl(url).root.children['primary']?.segments.length;
  }

  selecionarOperador(id: number, botao: HTMLButtonElement): void {
    if (this.operadorService.selecionar(id)) {
      this.trocandoOperador.set(false);
      botao.focus();
    }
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
