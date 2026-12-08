import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { SemanaControle } from '../../models/semana-controle.model';
import { ObservacoesSemana } from './observacoes-semana';

import { API_URL as url } from '../../services/api-config';
const semana: SemanaControle = {
  id: 12,
  dataInicio: '2026-12-07',
  dataFim: '2026-12-11',
  responsaveis: [],
  itens: [{
    aquarioTanque: { id: 4, nomeRecipiente: 'Tanque 01', setor: 'Engorda', especies: [], ativo: true },
    observacao: '',
    responsaveis: [],
    registros: [],
  }],
};

describe('ObservacoesSemana com API', () => {
  let fixture: ComponentFixture<ObservacoesSemana>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ObservacoesSemana],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ObservacoesSemana);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function usuarios() {
    http.expectOne(url + '/usuarios?ativo=true').flush([
      { id: 1, nome: 'Débora', ativo: true },
    ]);
  }

  function carregarSemana() {
    http.expectOne({ url: url + '/semanas/atual', method: 'GET' }).flush(semana);
    usuarios();
    fixture.detectChanges();
  }

  it('carrega a semana da API e grava os responsáveis pelo nome', () => {
    carregarSemana();
    fixture.componentInstance.selecionarResponsavel('Débora', true);
    fixture.componentInstance.salvarResponsaveis();

    const requisicao = http.expectOne({ url: url + '/semanas/12/responsaveis', method: 'PUT' });
    expect(requisicao.request.body).toEqual({ responsaveis: ['Débora'] });
    requisicao.flush({ ...semana, responsaveis: ['Débora'] });
    expect(fixture.componentInstance.semana()?.responsaveis).toEqual(['Débora']);
  });

  it('preserva a observação em caso de falha e permite salvar novamente', () => {
    carregarSemana();
    const componente = fixture.componentInstance;
    const rota = url + '/semanas/12/itens/4/observacao';
    componente.editarObservacao(4, 'Água turva');
    componente.salvarObservacao(4, 'Tanque 01', 'Água turva');
    http.expectOne({ url: rota, method: 'PATCH' }).flush(null, {
      status: 503, statusText: 'Indisponível',
    });
    expect(componente.rascunhos()[4]).toBe('Água turva');
    expect(componente.erro()).toContain('Seus dados continuam na tela');

    componente.salvarObservacao(4, 'Tanque 01', componente.rascunhos()[4]);
    const requisicao = http.expectOne({ url: rota, method: 'PATCH' });
    expect(requisicao.request.body).toEqual({ observacao: 'Água turva' });
    requisicao.flush({ ...semana.itens[0], observacao: 'Água turva' });
    expect(componente.semana()?.itens[0].observacao).toBe('Água turva');
  });

  it('permite repetir a consulta após erro de carregamento', () => {
    usuarios();
    http.expectOne(url + '/semanas/atual').flush(null, {
      status: 503, statusText: 'Indisponível',
    });

    expect(fixture.componentInstance.erro()).toContain('Não foi possível carregar');
    fixture.componentInstance.carregar();
    carregarSemana();
    expect(fixture.componentInstance.semana()?.id).toBe(12);
    expect(fixture.componentInstance.erro()).toBe('');
  });
});
