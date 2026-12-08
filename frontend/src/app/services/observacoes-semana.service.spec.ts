import { TestBed } from '@angular/core/testing';
import { ObservacoesSemanaService } from './observacoes-semana.service';

describe('ObservacoesSemanaService', () => {
  let service: ObservacoesSemanaService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ObservacoesSemanaService);
  });

  it('mantém observações isoladas por recipiente e preserva as demais ao salvar', () => {
    service.salvarObservacao('2026-12-07', 11, 'Verificar vazão');
    service.salvarObservacao('2026-12-07', 12, 'Observar alimentação');

    expect(service.consultar('2026-12-07').observacoes).toEqual({
      11: 'Verificar vazão',
      12: 'Observar alimentação',
    });

    service.salvarObservacao('2026-12-07', 11, 'Vazão conferida');
    expect(service.consultar('2026-12-07').observacoes).toEqual({
      11: 'Vazão conferida',
      12: 'Observar alimentação',
    });
  });

  it('associa os responsáveis à semana informada', () => {
    service.salvarResponsaveis('2026-12-07', ['Operador cadastrado']);
    service.salvarResponsaveis('2026-12-14', ['Outro operador cadastrado']);

    expect(service.consultar('2026-12-07').responsaveis).toEqual(['Operador cadastrado']);
    expect(service.consultar('2026-12-14').responsaveis).toEqual(['Outro operador cadastrado']);
  });
});
