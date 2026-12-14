import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { API_URL } from './services/api-config';
import { authInterceptor } from './services/auth.interceptor';

@Component({ template: '<h2>Tarefas avulsas</h2>' })
class PainelTeste {}

describe('Autenticação e sessão do app', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.removeItem('lpo:sessao-token');
    localStorage.removeItem('lao:sessao-token');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(),
        provideRouter([{ path: 'tarefas', component: PainelTeste }]),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrirApp() {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return fixture;
  }

  function sessao() {
    return {
      token: 'token-mock', usuarioId: 8, nome: 'Operador de teste', cargo: 'Técnico',
      expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    };
  }

  function carregarOperadores(token = 'token-mock') {
    const request = http.expectOne(API_URL + '/usuarios?ativo=true');
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    request.flush([{ id: 8, nome: 'Operador de teste', cargo: 'Técnico', ativo: true }]);
  }

  it('cadastra usuário com o contrato documentado e retorna ao login', () => {
    const fixture = abrirApp();
    fixture.nativeElement.querySelector('.auth-switch').click();
    fixture.detectChanges();
    const inputs = fixture.nativeElement.querySelectorAll('input');
    inputs[0].value = 'Operadora teste'; inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = 'Técnica'; inputs[1].dispatchEvent(new Event('input'));
    inputs[2].value = 'senha-equipe'; inputs[2].dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    const request = http.expectOne({ method: 'POST', url: API_URL + '/usuarios' });
    expect(request.request.body).toEqual({ nome: 'Operadora teste', cargo: 'Técnica', senhaEquipe: 'senha-equipe' });
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ id: 9, nome: 'Operadora teste', cargo: 'Técnica' }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Entrar');
    expect(fixture.nativeElement.querySelector('#login-nome').value).toBe('Operadora teste');
  });

  it('faz login, identifica o operador autenticado e inclui Bearer nas rotas protegidas', () => {
    const fixture = abrirApp();
    const nome = fixture.nativeElement.querySelector('#login-nome');
    const senha = fixture.nativeElement.querySelector('#login-senha');
    nome.value = 'Operador de teste'; nome.dispatchEvent(new Event('input'));
    senha.value = 'senha-equipe'; senha.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    const request = http.expectOne({ method: 'POST', url: API_URL + '/auth/login' });
    expect(request.request.body).toEqual({ nome: 'Operador de teste', senhaEquipe: 'senha-equipe' });
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(sessao());
    fixture.detectChanges();
    carregarOperadores();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.operator-summary').textContent).toContain('Operador de teste');
    expect(localStorage.getItem('lpo:sessao-token')).toBe('token-mock');
  });

  it('restaura a sessão consultando /auth/sessao e trata 401 como expiração', () => {
    localStorage.setItem('lpo:sessao-token', 'token-antigo');
    const fixture = abrirApp();
    const request = http.expectOne({ method: 'GET', url: API_URL + '/auth/sessao' });
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-antigo');
    request.flush({ mensagem: 'Sessão expirada.' }, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();

    expect(localStorage.getItem('lpo:sessao-token')).toBeNull();
    expect(fixture.nativeElement.querySelector('.auth-notice')?.textContent).toContain('sessão expirou');
    expect(fixture.nativeElement.textContent).toContain('Entrar');
  });

  it('migra a chave antiga da sessão sem desconectar o operador', () => {
    localStorage.setItem('lao:sessao-token', 'token-legado');
    const fixture = abrirApp();
    expect(localStorage.getItem('lpo:sessao-token')).toBe('token-legado');
    expect(localStorage.getItem('lao:sessao-token')).toBeNull();

    const request = http.expectOne({ method: 'GET', url: API_URL + '/auth/sessao' });
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-legado');
    request.flush({ usuarioId: 8, nome: 'Operador de teste', cargo: 'Técnico',
      expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
    fixture.detectChanges();
    const operadores = http.expectOne(API_URL + '/usuarios?ativo=true');
    operadores.flush([{ id: 8, nome: 'Operador de teste', cargo: 'Técnico', ativo: true }]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Operador de teste');
  });

  it('encerra a sessão local quando o horário de expiração da API chega', () => {
    vi.useFakeTimers();
    localStorage.setItem('lpo:sessao-token', 'token-expira');
    const fixture = abrirApp();
    const expiraEm = new Date(Date.now() + 5_000).toISOString();
    http.expectOne({ method: 'GET', url: API_URL + '/auth/sessao' }).flush({
      usuarioId: 8, nome: 'Operador de teste', cargo: 'Técnico', expiraEm,
    });
    fixture.detectChanges();
    const operadores = http.expectOne(API_URL + '/usuarios?ativo=true');
    operadores.flush([{ id: 8, nome: 'Operador de teste', cargo: 'Técnico', ativo: true }]);
    vi.advanceTimersByTime(5_001);
    fixture.detectChanges();

    expect(localStorage.getItem('lpo:sessao-token')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Entrar');
    expect(fixture.nativeElement.querySelector('.auth-notice')?.textContent).toContain('sessão expirou');
    vi.useRealTimers();
  });

  it('encerra a sessão na API e retorna à tela de login', () => {
    localStorage.setItem('lpo:sessao-token', 'token-antigo');
    const fixture = abrirApp();
    http.expectOne({ method: 'GET', url: API_URL + '/auth/sessao' }).flush({
      usuarioId: 8, nome: 'Operador de teste', cargo: 'Técnico',
      expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
    fixture.detectChanges();
    const operadores = http.expectOne(API_URL + '/usuarios?ativo=true');
    operadores.flush([{ id: 8, nome: 'Operador de teste', cargo: 'Técnico', ativo: true }]);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.logout-button').click();

    const request = http.expectOne({ method: 'POST', url: API_URL + '/auth/logout' });
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-antigo');
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(localStorage.getItem('lpo:sessao-token')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Entrar');
  });

  it('navega entre áreas protegidas com a identidade autenticada', async () => {
    localStorage.setItem('lpo:sessao-token', 'token-navegacao');
    const fixture = abrirApp();
    http.expectOne({ method: 'GET', url: API_URL + '/auth/sessao' }).flush({
      usuarioId: 8, nome: 'Operador de teste', cargo: 'Técnico',
      expiraEm: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
    fixture.detectChanges();
    const operadores = http.expectOne(API_URL + '/usuarios?ativo=true');
    operadores.flush([{ id: 8, nome: 'Operador de teste', cargo: 'Técnico', ativo: true }]);
    fixture.detectChanges();
    const tarefas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('nav button'))
      .find((button) => button.textContent?.includes('Tarefas')) as HTMLButtonElement;
    tarefas.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/tarefas');
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Tarefas avulsas');
  });
});
