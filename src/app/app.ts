import { Component, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { AuthService } from './services/auth.service';
import { OperadorApiService } from './services/operador-api.service';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrls: ['./app.scss', './auth.scss', './operador-picker.scss'],
})
export class App {
  readonly auth = inject(AuthService);
  private readonly operadorService = inject(OperadorApiService);
  private readonly router = inject(Router);
  readonly modoCadastro = signal(false);
  readonly currentWeek = this.getCurrentWeekLabel(new Date());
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

  readonly loginForm = new FormGroup({
    nome: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    senhaEquipe: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly cadastroForm = new FormGroup({
    nome: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    cargo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    senhaEquipe: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  constructor() {
    this.auth.inicializar();
    effect(() => {
      if (this.auth.usuario()) this.operadorService.carregar();
    });
  }

  entrar(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    const { nome, senhaEquipe } = this.loginForm.getRawValue();
    this.auth.login({ nome: nome.trim(), senhaEquipe });
  }

  cadastrar(): void {
    if (this.cadastroForm.invalid) {
      this.cadastroForm.markAllAsTouched();
      return;
    }
    const { nome, cargo, senhaEquipe } = this.cadastroForm.getRawValue();
    this.auth.cadastrar({ nome: nome.trim(), cargo: cargo.trim(), senhaEquipe }, (nomeCadastrado) => {
      this.loginForm.controls.nome.setValue(nomeCadastrado);
      this.loginForm.controls.senhaEquipe.setValue('');
      this.modoCadastro.set(false);
    });
  }

  sair(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }

  alternarModoCadastro(): void {
    this.auth.erro.set('');
    this.modoCadastro.update((valor) => !valor);
  }

  private ePaginaInicial(url: string): boolean {
    return !this.router.parseUrl(url).root.children['primary']?.segments.length;
  }

  private getCurrentWeekLabel(today: Date): string {
    const monday = new Date(today);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);
    const startDay = new Intl.DateTimeFormat('pt-BR', { day: '2-digit' }).format(monday);
    const endDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(friday);
    return `Semana ${startDay} – ${endDate}`;
  }
}
