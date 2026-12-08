import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { App } from './app';
import { OperadorService } from './services/operador.service';

@Component({ template: '<h2>Tarefas avulsas</h2>' })
class PainelTeste {}

describe('App', () => {
  beforeEach(async () => {
    localStorage.removeItem('piscicultura:operador-ativo');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'tarefas', component: PainelTeste }])],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should ask for an operator before showing the workspace', async () => {
    const operatorService = TestBed.inject(OperadorService);
    expect(await firstValueFrom(operatorService.listar())).toEqual([
      { id: 1, nome: 'Débora', ativo: true },
    ]);
    expect(await firstValueFrom(operatorService.consultarSelecionado())).toBeNull();

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Quem está operando?');
    expect(compiled.querySelector('.operator-summary')?.textContent).toContain('Selecione um operador');
    expect(compiled.querySelector('.week-summary strong')?.textContent).toContain('Semana');
  });

  it('should display the selected operator in the toolbar', async () => {
    const operatorService = TestBed.inject(OperadorService);
    const operator = await firstValueFrom(
      operatorService.cadastrar({ nome: 'Ana' }),
    );
    await firstValueFrom(operatorService.selecionar(operator.id));

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.operator-summary')?.textContent,
    ).toContain('Ana');
  });

  it('should navigate to Tarefas from the bottom menu', async () => {
    await firstValueFrom(TestBed.inject(OperadorService).selecionar(1));
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const tarefas = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('nav button'),
    ).find((button) => button.textContent?.includes('Tarefas')) as HTMLButtonElement;

    const atalhos = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('.atalho-pagina'),
    );
    expect(atalhos.map((atalho) => atalho.getAttribute('href'))).toEqual([
      '/recipientes',
      '/semana/observacoes',
    ]);

    tarefas.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/tarefas');
    expect(tarefas.getAttribute('aria-current')).toBe('page');
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Tarefas avulsas');

    const inicio = fixture.nativeElement.querySelector('nav button') as HTMLButtonElement;
    inicio.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/');
    expect(inicio.getAttribute('aria-current')).toBe('page');
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Início');
  });
});
