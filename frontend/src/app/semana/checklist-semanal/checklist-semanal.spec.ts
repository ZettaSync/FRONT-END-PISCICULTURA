import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import type { SemanaControle } from '../../models/semana-controle.model';
import { API_URL } from '../../services/api-config';
import { OperadorApiService } from '../../services/operador-api.service';
import { ChecklistSemanal } from './checklist-semanal';

const registro = { id: 25, diaSemana: 'SEG' as const, limpezaFeita: false, tpaFeita: false };
const semana: SemanaControle = {
  id: 12, dataInicio: '2026-12-07', dataFim: '2026-12-11', responsaveis: [],
  itens: [{
    aquarioTanque: { id: 4, nomeRecipiente: 'Tanque 01', setor: 'Engorda', especies: ['Tilápia'], ativo: true },
    observacao: '', responsaveis: [], registros: [registro],
  }],
};

describe('Checklist com API', () => {
  let http: HttpTestingController;
  let componente: ChecklistSemanal;
  let desfazer: Subject<void>;

  beforeEach(() => {
    desfazer = new Subject();
    TestBed.configureTestingModule({
      imports: [ChecklistSemanal],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: OperadorApiService, useValue: { operadorAtivo: () => ({ id: 8, nome: 'Débora', ativo: true }) } },
      ],
    }).overrideProvider(MatSnackBar, { useValue: { open: () => ({ onAction: () => desfazer }) } });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ChecklistSemanal);
    componente = fixture.componentInstance;
    fixture.detectChanges();
    carregarSemana();
    componente.selecionarDia('SEG');
  });

  afterEach(() => http.verify());

  function carregarSemana() {
    http.expectOne(API_URL + '/semanas/atual').flush(semana);
  }

  it('marca e desfaz usando o ID do registro e o ID do operador da API', () => {
    componente.marcar(semana.itens[0], 'limpeza');
    const marcar = http.expectOne({ method: 'PATCH', url: API_URL + '/registros/25/marcar' });
    expect(marcar.request.body).toEqual({ tipo: 'LIMPEZA', usuarioId: 8 });
    marcar.flush({ ...registro, limpezaFeita: true, limpezaPor: 'Débora', limpezaHora: '2026-12-07T12:00:00' });
    expect(componente.semana()?.itens[0].registros[0].limpezaFeita).toBe(true);

    desfazer.next();
    const desmarcar = http.expectOne({ method: 'PATCH', url: API_URL + '/registros/25/desfazer' });
    expect(desmarcar.request.body).toEqual({ tipo: 'LIMPEZA', usuarioId: 8 });
    desmarcar.flush(registro);
    expect(componente.semana()?.itens[0].registros[0].limpezaFeita).toBe(false);
  });

  it('pede atualização antes de repetir uma ação sem confirmação', () => {
    componente.marcar(semana.itens[0], 'tpa');
    http.expectOne(API_URL + '/registros/25/marcar').flush(null, { status: 503, statusText: 'Indisponível' });
    componente.marcar(semana.itens[0], 'tpa');
    http.expectNone(API_URL + '/registros/25/marcar');
    expect(componente.erro()).toContain('Atualize o checklist');
    componente.carregar();
    carregarSemana();
    expect(componente.erro()).toBe('');
  });
});
