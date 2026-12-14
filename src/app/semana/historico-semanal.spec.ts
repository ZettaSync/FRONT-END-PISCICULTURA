import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { SemanaControle } from '../models/semana-controle.model';
import { API_URL } from '../services/api-config';
import { HistoricoSemanal } from './historico-semanal';

function diaIso(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function datasDaSemana(deslocamento: number): [string, string] {
  const hoje = new Date();
  const segunda = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  segunda.setDate(segunda.getDate() - ((segunda.getDay() + 6) % 7) + deslocamento * 7);
  const sexta = new Date(segunda);
  sexta.setDate(sexta.getDate() + 4);
  return [diaIso(segunda), diaIso(sexta)];
}

function semana(id: number, deslocamento: number, recipiente: string, comRegistros = true): SemanaControle {
  const [dataInicio, dataFim] = datasDaSemana(deslocamento);
  const codigos = ['SEG', 'TER', 'QUA', 'QUI', 'SEX'] as const;
  return {
    id,
    dataInicio,
    dataFim,
    responsaveis: ['Operadora A'],
    itens: [{
      aquarioTanque: {
        id,
        nomeRecipiente: recipiente,
        setor: 'Engorda',
        especies: ['Tilápia'],
        ativo: true,
      },
      observacao: `Observação ${recipiente}`,
      responsaveis: ['Operadora A'],
      registros: comRegistros ? codigos.map((diaSemana, indice) => ({
        id: id * 10 + indice,
        diaSemana,
        limpezaFeita: indice === 0,
        limpezaPor: indice === 0 ? 'Operadora A' : undefined,
        limpezaHora: indice === 0 ? '2026-12-01T12:30:00Z' : undefined,
        tpaFeita: indice === 1,
        tpaPor: indice === 1 ? 'Operador B' : undefined,
        tpaHora: indice === 1 ? '2026-12-02T13:45:00Z' : undefined,
      })) : [],
    }],
  };
}

describe('Histórico semanal em modo leitura', () => {
  let fixture: ComponentFixture<HistoricoSemanal>;
  let http: HttpTestingController;

  // Os cenários pressupõem uma semana de trabalho ainda aberta.
  beforeEach(() => { vi.setSystemTime(new Date(2026, 11, 9, 12)); });
  afterEach(() => { vi.useRealTimers(); });
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HistoricoSemanal],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HistoricoSemanal);
  });

  afterEach(() => http.verify());

  function carregar(semanas: SemanaControle[]): void {
    http.expectOne({ method: 'GET', url: API_URL + '/semanas' }).flush(semanas);
    fixture.detectChanges();
  }

  it('seleciona a semana encerrada mais recente e permite consultar outra', () => {
    fixture.detectChanges();
    carregar([
      semana(1, -2, 'Tanque antigo'),
      semana(2, -1, 'Aquário recente'),
      semana(3, 0, 'Semana atual'),
      semana(4, 1, 'Semana futura'),
    ]);

    expect(fixture.componentInstance.semanaSelecionadaId()).toBe(2);
    expect(fixture.componentInstance.semanas().map(({ id }) => id)).toEqual([2, 1]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Aquário recente');

    fixture.componentInstance.selecionarSemana({ target: { value: '1' } } as unknown as Event);
    fixture.detectChanges();
    expect(fixture.componentInstance.semanaSelecionadaId()).toBe(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Tanque antigo');
  });

  it('exibe atividades, status, operadores, horários e observações sem ações de edição', () => {
    fixture.detectChanges();
    carregar([semana(2, -1, 'Tanque 01')]);
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Segunda-feira');
    expect(tela.textContent).toContain('L · Limpeza');
    expect(tela.textContent).toContain('Realizada');
    expect(tela.textContent).toContain('Operadora A');
    expect(tela.textContent).toContain('Observação Tanque 01');
    expect(tela.textContent).toContain(fixture.componentInstance.formatarHorario('2026-12-01T12:30:00Z'));
    expect(tela.querySelectorAll('button')).toHaveLength(0);
  });

  it('mantém consultáveis os registros da semana de um recipiente desativado', () => {
    fixture.detectChanges();
    const semanaComRecipienteDesativado = semana(2, -1, 'Tanque desativado');
    semanaComRecipienteDesativado.itens[0].aquarioTanque.ativo = false;
    carregar([semanaComRecipienteDesativado]);

    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Tanque desativado');
    expect(tela.textContent).toContain('Operadora A');
    expect(tela.textContent).toContain(fixture.componentInstance.formatarHorario('2026-12-01T12:30:00Z'));
  });

  it('diferencia dias sem registro e informa quando não há semana encerrada', () => {
    fixture.detectChanges();
    carregar([semana(1, -1, 'Tanque sem registros', false), semana(2, 0, 'Semana atual')]);
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Sem registros para este dia.');
    expect(tela.textContent).not.toContain('Semana atual');

    const outraFixture = TestBed.createComponent(HistoricoSemanal);
    outraFixture.detectChanges();
    http.expectOne({ method: 'GET', url: API_URL + '/semanas' }).flush([semana(3, 0, 'Em andamento')]);
    outraFixture.detectChanges();
    expect((outraFixture.nativeElement as HTMLElement).textContent).toContain('Não há semanas encerradas');
    expect((outraFixture.nativeElement as HTMLElement).querySelector('select')).toBeNull();
  });
});
