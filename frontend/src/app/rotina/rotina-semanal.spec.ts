import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../services/api-config';
import { RotinaSemanal } from './rotina-semanal';

const segunda = { id: 17, diaSemana: 'SEG' as const, atividades: ['Limpar aquários'], ativo: true };

describe('Rotina com API', () => {
  it('carrega a rotina e salva pelo código do dia, preservando o rascunho em caso de falha', () => {
    TestBed.configureTestingModule({
      imports: [RotinaSemanal],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(RotinaSemanal);
    const componente = fixture.componentInstance;
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: API_URL + '/rotina' }).flush([segunda]);

    componente.atualizarAtividade(17, 0, 'Revisar filtro');
    componente.salvar(segunda);
    const destino = API_URL + '/rotina/SEG';
    http.expectOne({ method: 'PUT', url: destino }).flush(null, { status: 503, statusText: 'Indisponível' });
    expect(componente.atividadesDoDia(17)).toEqual(['Revisar filtro']);

    componente.salvar(segunda);
    const salvar = http.expectOne({ method: 'PUT', url: destino });
    expect(salvar.request.body.atividades).toEqual(['Revisar filtro']);
    salvar.flush({ ...segunda, atividades: ['Revisar filtro'] });
    expect(componente.dias()[0].atividades).toEqual(['Revisar filtro']);
    http.verify();
  });
});
