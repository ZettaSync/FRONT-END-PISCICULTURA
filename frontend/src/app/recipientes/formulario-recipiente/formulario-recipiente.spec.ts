import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../services/api-config';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormularioRecipiente } from './formulario-recipiente';

@Component({ template: '' })
class ListaTeste {}

describe('FormularioRecipiente', () => {
  let component: FormularioRecipiente;
  let fixture: ComponentFixture<FormularioRecipiente>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormularioRecipiente],
      providers: [provideRouter([{ path: 'recipientes', component: ListaTeste }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(FormularioRecipiente);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    http.expectOne({ method: 'GET', url: API_URL + '/aquarios-tanques' }).flush([
      { id: 1, nomeRecipiente: 'Aquário A', setor: 'Reprodução', especies: ['Tilápia', 'Carpa'], ativo: true },
      { id: 2, nomeRecipiente: 'Aquário B', setor: 'Reprodução', especies: ['Carpa'], ativo: true },
      { id: 3, nomeRecipiente: 'Tanque C', setor: 'Engorda', especies: ['Pacu'], ativo: true },
    ]);
    await fixture.whenStable();
  });

  it('cadastra o recipiente pela API', async () => {
    expect(component.setoresDisponiveis()).toEqual(['Engorda', 'Reprodução']);
    expect(component.especiesDisponiveis()).toEqual(['Carpa', 'Pacu', 'Tilápia']);
    component.formulario.setValue({ nomeRecipiente: 'Tanque teste', setor: 'Engorda', especies: ['Tilápia'] });
    component.salvar();
    const requisicao = http.expectOne({ method: 'POST', url: API_URL + '/aquarios-tanques' });
    expect(requisicao.request.body.nomeRecipiente).toBe('Tanque teste');
    requisicao.flush({ id: 12, ...requisicao.request.body, ativo: true });
    await fixture.whenStable();
    http.verify();
  });
});
