import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { autenticar, OperadorApiService } from './services/operador-api.service';
import { Acesso } from './acesso';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { App } from './app';
import { API_URL } from './services/api-config';

@Component({ template: '<h2>Tarefas avulsas</h2>' })
class PainelTeste {}

describe('App', () => {
  beforeEach(async () => {
    sessionStorage.removeItem('lpo:sessao');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(withInterceptors([autenticar])),
        provideHttpClientTesting(),
        provideRouter([{ path: 'tarefas', component: PainelTeste }]),
      ],
    }).compileComponents();
  });

  function criarTela() {
    const fixture = TestBed.createComponent(App);
    const consulta = TestBed.inject(HttpTestingController).expectOne(API_URL + '/auth/sessao');
    expect(consulta.request.headers.get('Authorization')).toBe('Bearer teste');
    consulta.flush({ usuarioId: 8, nome: 'Débora', token: 'teste', cargo: 'Técnica' });
    TestBed.inject(HttpTestingController)
      .expectOne(API_URL + '/usuarios?ativo=true')
      .flush([{ id: 8, nome: 'Débora', ativo: true }]);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('cadastra, retorna ao login e inicia a sessão', () => {
    const tela = TestBed.createComponent(Acesso).componentInstance;
    const http = TestBed.inject(HttpTestingController);
    tela.alternar();
    const dados = { nome: 'Ana', cargo: 'Técnica', senhaEquipe: 'simulada' };
    tela.form.setValue(dados);
    tela.enviar();
    const req = http.expectOne(API_URL + '/usuarios');
    expect(req.request.body).toEqual(dados);
    req.flush({ id: 2 });
    expect(tela.cadastro()).toBe(false);
    expect(tela.form.controls.senhaEquipe.value).toBe('');
    tela.form.controls.senhaEquipe.setValue('simulada');
    tela.enviar();
    const login = http.expectOne(API_URL + '/auth/login');
    expect(login.request.body).toEqual({ nome: 'Ana', senhaEquipe: 'simulada' });
    login.flush({ usuarioId: 2, nome: 'Ana', token: 'abc' });
    http.expectOne(API_URL + '/usuarios?ativo=true').flush([]);
    expect(tela.api.operadorAtivo()?.nome).toBe('Ana');
    tela.api.sair();
    http.expectOne(API_URL + '/auth/logout').flush(null);
    expect(sessionStorage.getItem('lpo:sessao')).toBeNull();
  });
  it('descarta uma sessão expirada', () => {
    sessionStorage.setItem('lpo:sessao', 'teste');
    const app = TestBed.createComponent(App);
    TestBed.inject(HttpTestingController)
      .expectOne(API_URL + '/auth/sessao')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    app.detectChanges();
    expect(app.nativeElement.textContent).toContain('Sessão expirada');
    expect(TestBed.inject(OperadorApiService).operadorAtivo()).toBeNull();
  });
  it('should navigate to Tarefas from the bottom menu', async () => {
    sessionStorage.setItem('lpo:sessao', 'teste');
    const fixture = criarTela();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.operator-summary')?.textContent).toContain(
      'Débora',
    );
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
