import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../services/api-config';
import { HistoricoSemanal } from './historico-semanal';

describe('Histórico semanal com API', () => {
  it('lista semanas e renderiza observações e responsáveis', () => {
    TestBed.configureTestingModule({
      imports: [HistoricoSemanal],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(HistoricoSemanal);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne({ method: 'GET', url: API_URL + '/semanas' }).flush([{
      id: 5, dataInicio: '2026-12-07', dataFim: '2026-12-11', responsaveis: ['Débora'],
      itens: [{ aquarioTanque: { id: 1, nomeRecipiente: 'Tanque 01' }, observacao: 'Água turva', registros: [] }],
    }]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Débora');
    expect(tela.textContent).toContain('Tanque 01');
    expect(tela.textContent).toContain('Água turva');
    http.verify();
  });
});
