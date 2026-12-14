import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../services/api-config';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import type { AquarioTanque } from '../../models/aquario-tanque.model';
import { ListaRecipientes } from './lista-recipientes';

describe('ListaRecipientes', () => {
  let component: ListaRecipientes;
  let fixture: ComponentFixture<ListaRecipientes>;
  let http: HttpTestingController;
  const recipiente: AquarioTanque = {
    id: 7, nomeRecipiente: 'Tanque teste', setor: 'Engorda', especies: ['Pacu'], ativo: true,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaRecipientes],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaRecipientes);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    http.expectOne(API_URL + '/aquarios-tanques').flush([]);
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  function responderBloqueioExclusao(): void {
    http.expectOne({ method: 'DELETE', url: API_URL + '/aquarios-tanques/7' }).flush({
      timestamp: '2026-12-14T10:00:00Z', status: 409, erro: 'Conflict',
      mensagem: 'O aquário/tanque não pode ser excluído porque possui vínculos operacionais.',
      codigo: 'RECIPIENTE_COM_VINCULOS',
    }, { status: 409, statusText: 'Conflict' });
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('exclui sem body e remove da lista após resposta 204 vazia', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.recipientes.set([recipiente]);

    component.excluirRecipiente(recipiente);

    const requisicao = http.expectOne({ method: 'DELETE', url: API_URL + '/aquarios-tanques/7' });
    expect(requisicao.request.body).toBeNull();
    requisicao.flush(null, { status: 204, statusText: 'No Content' });

    expect(component.recipientes()).toEqual([]);
    expect(component.recipienteExcluindoId()).toBeNull();
  });

  it('mostra a mensagem do backend ao receber 404', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.recipientes.set([recipiente]);
    component.excluirRecipiente(recipiente);

    http.expectOne({ method: 'DELETE', url: API_URL + '/aquarios-tanques/7' })
      .flush({ timestamp: '2026-12-14T10:00:00Z', status: 404, erro: 'Not Found',
        mensagem: 'Aquário/tanque com id 7 não encontrado.' }, { status: 404, statusText: 'Not Found' });

    expect(component.erroExclusao()).toBe('Aquário/tanque com id 7 não encontrado.');
    expect(component.recipientes()).toEqual([recipiente]);
  });

  it('apresenta o bloqueio operacional do backend para 409 e preserva o recipiente', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.recipientes.set([recipiente]);
    component.excluirRecipiente(recipiente);

    http.expectOne({ method: 'DELETE', url: API_URL + '/aquarios-tanques/7' }).flush({
      timestamp: '2026-12-14T10:00:00Z', status: 409, erro: 'Conflict',
      mensagem: 'O aquário/tanque não pode ser excluído porque possui vínculos operacionais.',
      codigo: 'RECIPIENTE_COM_VINCULOS',
    }, { status: 409, statusText: 'Conflict' });

    expect(component.erroExclusao()).toBe('O aquário/tanque não pode ser excluído porque possui vínculos operacionais.');
    expect(component.recipientes()).toEqual([recipiente]);
    fixture.detectChanges();
    const alerta = fixture.nativeElement.querySelector('.alerta-exclusao') as HTMLElement;
    expect(alerta.getAttribute('role')).toBe('alert');
    expect(alerta.textContent).toContain('possui vínculos operacionais');
  });

  it('dispensa o alerta automaticamente após três segundos', () => {
    vi.useFakeTimers();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.excluirRecipiente(recipiente);
    responderBloqueioExclusao();
    fixture.detectChanges();

    vi.advanceTimersByTime(2999);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alerta-exclusao')).not.toBeNull();

    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(component.erroExclusao()).toBe('');
    expect(fixture.nativeElement.querySelector('.alerta-exclusao')).toBeNull();
  });

  it('dispensa o alerta imediatamente ao clicar nele', () => {
    vi.useFakeTimers();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.excluirRecipiente(recipiente);
    responderBloqueioExclusao();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.alerta-exclusao') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.erroExclusao()).toBe('');
    expect(fixture.nativeElement.querySelector('.alerta-exclusao')).toBeNull();

    vi.advanceTimersByTime(3000);
    expect(component.erroExclusao()).toBe('');
  });

  it('reinicia os três segundos quando uma nova mensagem de bloqueio é exibida', () => {
    vi.useFakeTimers();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.excluirRecipiente(recipiente);
    responderBloqueioExclusao();
    vi.advanceTimersByTime(2000);

    component.excluirRecipiente(recipiente);
    responderBloqueioExclusao();
    fixture.detectChanges();
    vi.advanceTimersByTime(2999);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alerta-exclusao')).not.toBeNull();

    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alerta-exclusao')).toBeNull();
  });

  it('mantém o recipiente na lista quando a API rejeita a exclusão', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.recipientes.set([recipiente]);
    component.excluirRecipiente(recipiente);

    http.expectOne({ method: 'DELETE', url: API_URL + '/aquarios-tanques/7' })
      .flush({ mensagem: 'Não foi possível excluir.' }, { status: 500, statusText: 'Server Error' });

    expect(component.erroExclusao()).toBe('Não foi possível excluir.');
    expect(component.recipientes()).toEqual([recipiente]);
    expect(component.recipienteExcluindoId()).toBeNull();
  });

  it('cancela sem enviar requisição', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    component.excluirRecipiente(recipiente);
    http.expectNone({ method: 'DELETE', url: API_URL + '/aquarios-tanques/7' });
    expect(component.recipienteExcluindoId()).toBeNull();
  });

  it('impede exclusões duplicadas enquanto a requisição está em andamento', () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.excluirRecipiente(recipiente);
    component.excluirRecipiente(recipiente);

    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(http.match({ method: 'DELETE', url: API_URL + '/aquarios-tanques/7' }).length).toBe(1);
    expect(component.recipienteExcluindoId()).toBe(7);
  });

  it('mantém a ação de desativar/ativar', () => {
    component.recipientes.set([recipiente]);
    component.alternarStatus(recipiente);

    const requisicao = http.expectOne({ method: 'PATCH', url: API_URL + '/aquarios-tanques/7/status' });
    expect(requisicao.request.body).toEqual({ ativo: false });
    requisicao.flush({ ...recipiente, ativo: false });

    expect(component.recipientes()[0].ativo).toBe(false);
  });
});
