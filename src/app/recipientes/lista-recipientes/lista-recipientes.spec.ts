import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../services/api-config';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListaRecipientes } from './lista-recipientes';

describe('ListaRecipientes', () => {
  let component: ListaRecipientes;
  let fixture: ComponentFixture<ListaRecipientes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaRecipientes],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaRecipientes);
    component = fixture.componentInstance;
    TestBed.inject(HttpTestingController)
      .expectOne(API_URL + '/aquarios-tanques')
      .flush([]);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(HttpTestingController).verify();
  });
  for (const status of [204, 409, 0]) {
    it('trata exclusão com resposta ' + status, () => {
      const item = { id: 7, nomeRecipiente: 'Tanque Norte', ativo: true, setor: 'A', especies: [] };
      component.recipientes.set([item]);
      const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
      component.excluir(item);
      expect(confirmar).toHaveBeenCalledWith(expect.stringContaining(item.nomeRecipiente));
      const req = TestBed.inject(HttpTestingController).expectOne({
        method: 'DELETE',
        url: API_URL + '/aquarios-tanques/7',
      });
      if (status === 0) req.error(new ProgressEvent('error'));
      else req.flush(null, { status, statusText: 'Teste' });
      expect(component.recipientes().length).toBe(status === 204 ? 0 : 1);
      expect(component.aviso()).toContain(
        status === 204 ? 'sucesso' : status === 409 ? 'Desativar' : 'rede',
      );
      expect(component.ocupado()).toBe(false);
    });
  }
});
