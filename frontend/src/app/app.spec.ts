import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { App } from './app';
import { API_URL } from './services/api-config';

@Component({ template: '<h2>Tarefas avulsas</h2>' })
class PainelTeste {}

describe('App', () => {
  beforeEach(async () => {
    localStorage.removeItem('piscicultura:operador-ativo-api');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: 'tarefas', component: PainelTeste }])],
    })
      .compileComponents();
  });

  function criarTela() {
    const fixture = TestBed.createComponent(App);
    TestBed.inject(HttpTestingController).expectOne(API_URL + '/usuarios?ativo=true')
      .flush([{ id: 8, nome: 'Débora', ativo: true }]);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('pede seleção e restaura a escolha depois de recarregar', async () => {
    const fixture = criarTela();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Quem está operando?');
    tela.querySelector<HTMLButtonElement>('button.operator-card')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(tela.querySelector('.operator-summary')?.textContent).toContain('Débora');
    expect(localStorage.getItem('piscicultura:operador-ativo-api')).toBe('8');
  });

  it('should navigate to Tarefas from the bottom menu', async () => {
    localStorage.setItem('piscicultura:operador-ativo-api', '8');
    const fixture = criarTela();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.operator-summary')?.textContent).toContain('Débora');
    const tarefas = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('nav button'),
    ).find((button) => button.textContent?.includes('Tarefas')) as HTMLButtonElement;

    const atalhos = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('.atalho-pagina'),
    );
    expect(atalhos.map((atalho) => atalho.getAttribute('href'))).toEqual([
      '/recipientes',
      '/semana/observacoes',
      '/semana/historico',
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
