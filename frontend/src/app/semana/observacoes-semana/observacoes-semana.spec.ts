import { ComponentFixture, TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { OperadorService } from '../../services/operador.service';
import { RecipientesService } from '../../services/recipientes.service';
import { ObservacoesSemanaService } from '../../services/observacoes-semana.service';
import { ObservacoesSemana } from './observacoes-semana';

describe('ObservacoesSemana', () => {
  let fixture: ComponentFixture<ObservacoesSemana>;
  let component: ObservacoesSemana;
  let servico: ObservacoesSemanaService;
  let recipientes: RecipientesService;

  beforeEach(async () => {
    localStorage.removeItem('piscicultura:recipientes');
    localStorage.removeItem('piscicultura:operador-ativo');
    await TestBed.configureTestingModule({ imports: [ObservacoesSemana] }).compileComponents();
    servico = TestBed.inject(ObservacoesSemanaService);
    recipientes = TestBed.inject(RecipientesService);
    fixture = TestBed.createComponent(ObservacoesSemana);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('lista os operadores cadastrados e salva os responsáveis da semana vigente', async () => {
    const operadores = await firstValueFrom(TestBed.inject(OperadorService).listar());
    expect(operadores.length).toBeGreaterThan(0);
    component.selecionarResponsavel(operadores[0].nome, true);

    component.salvarResponsaveis();
    fixture.detectChanges();
    const chaveSemana = dataLocal(component.inicioSemana);
    expect(servico.consultar(chaveSemana).responsaveis).toEqual([operadores[0].nome]);
    expect(fixture.nativeElement.textContent).toContain('Responsáveis da semana atualizados.');
  });

  it('salva e atualiza as observações sem substituir as de outro recipiente', () => {
    const primeiro = component.recipientes()[0];
    recipientes.cadastrar('Recipiente de teste', 'Setor de teste', []);
    fixture.detectChanges();
    const segundo = component.recipientes().find(({ id }) => id !== primeiro.id)!;

    component.salvarObservacao(primeiro.id, primeiro.nomeRecipiente, 'Acompanhar temperatura');
    component.salvarObservacao(segundo.id, segundo.nomeRecipiente, 'Verificar nível de água');
    fixture.detectChanges();

    const observacoes = servico.consultar(dataLocal(component.inicioSemana)).observacoes;
    const tela = fixture.nativeElement as HTMLElement;
    expect(observacoes[primeiro.id]).toBe('Acompanhar temperatura');
    expect(observacoes[segundo.id]).toBe('Verificar nível de água');
    expect(
      tela.querySelector<HTMLTextAreaElement>(`#observacao-${primeiro.id}`)?.value,
    ).toBe('Acompanhar temperatura');
    expect(
      tela.querySelector<HTMLTextAreaElement>(`#observacao-${segundo.id}`)?.value,
    ).toBe('Verificar nível de água');
  });
});

function dataLocal(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}
