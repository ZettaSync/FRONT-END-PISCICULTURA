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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormularioRecipiente],
      providers: [provideRouter([{ path: 'recipientes', component: ListaTeste }]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(FormularioRecipiente);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('cadastra o recipiente pela API', async () => {
    component.formulario.setValue({ nomeRecipiente: 'Tanque teste', setor: 'Engorda', especies: ['Tilápia'] });
    component.salvar();
    const http = TestBed.inject(HttpTestingController);
    const requisicao = http.expectOne({ method: 'POST', url: API_URL + '/aquarios-tanques' });
    expect(requisicao.request.body.nomeRecipiente).toBe('Tanque teste');
    requisicao.flush({ id: 12, ...requisicao.request.body, ativo: true });
    await fixture.whenStable();
    http.verify();
  });
});
