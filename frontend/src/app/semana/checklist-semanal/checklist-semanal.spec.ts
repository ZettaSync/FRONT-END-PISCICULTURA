import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject, firstValueFrom } from 'rxjs';
import { mockData } from '../../mock-data';
import { ChecklistSemanalService } from '../../services/checklist-semanal.service';
import { OperadorService } from '../../services/operador.service';
import { RecipientesService } from '../../services/recipientes.service';
import { ChecklistSemanal } from './checklist-semanal';

describe('ChecklistSemanal', () => {
  let fixture: ComponentFixture<ChecklistSemanal>;
  let component: ChecklistSemanal;
  let recipientes: RecipientesService;
  let operadores: OperadorService;
  let checklist: ChecklistSemanalService;
  let acaoSnackbar: Subject<void>;
  let snackbar: { open: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    localStorage.removeItem('piscicultura:operador-ativo');
    localStorage.removeItem('piscicultura:recipientes');
    acaoSnackbar = new Subject<void>();
    snackbar = {
      open: vi.fn(() => ({ onAction: () => acaoSnackbar.asObservable() })),
    };

    await TestBed.configureTestingModule({
      imports: [ChecklistSemanal],
    }).overrideProvider(MatSnackBar, { useValue: snackbar }).compileComponents();

    recipientes = TestBed.inject(RecipientesService);
    operadores = TestBed.inject(OperadorService);
    checklist = TestBed.inject(ChecklistSemanalService);
    const base = recipientes.recipientes()[0];
    const setorA = mockData.setores[0];
    const setorB = mockData.setores[1];
    const especieTilapia = mockData.especies.find((especie) => especie.startsWith('Til'))!;
    recipientes.recipientes.set([
      { ...base, id: 1, nomeRecipiente: 'Tanque 01', setor: setorA, especies: [especieTilapia] },
      { ...base, id: 2, nomeRecipiente: 'Aquário 02', setor: setorB, especies: ['Betta'] },
    ]);
    const operador = (await firstValueFrom(operadores.listar()))[0];
    await firstValueFrom(operadores.selecionar(operador.id));

    fixture = TestBed.createComponent(ChecklistSemanal);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should combine weekday, sector, and species/name search filters', () => {
    expect(component.itensFiltrados().map(({ aquarioTanque }) => aquarioTanque.id)).toEqual([1, 2]);

    component.setorSelecionado.set(mockData.setores[1]);
    expect(component.itensFiltrados().map(({ aquarioTanque }) => aquarioTanque.id)).toEqual([2]);

    component.setorSelecionado.set('');
    component.busca.set('tanque');
    expect(component.itensFiltrados().map(({ aquarioTanque }) => aquarioTanque.id)).toEqual([1]);

    component.selecionarDia('TER');
    component.busca.set('');
    component.setorSelecionado.set(mockData.setores[1]);
    expect(component.itensFiltrados().map(({ aquarioTanque }) => aquarioTanque.id)).toEqual([2]);

    component.busca.set('BETTA');
    expect(component.itensFiltrados().map(({ aquarioTanque }) => aquarioTanque.id)).toEqual([2]);

    component.busca.set('tilapia');
    expect(component.itensFiltrados()).toEqual([]);

    component.setorSelecionado.set('');
    expect(component.itensFiltrados().map(({ aquarioTanque }) => aquarioTanque.id)).toEqual([1]);
  });

  it('should update L and TPA with one tap and let the snackbar undo the action', async () => {
    component.selecionarDia('SEG');
    fixture.detectChanges();
    const cleaningButton = fixture.nativeElement.querySelector(
      'button[aria-label="Marcar limpeza de Tanque 01"]',
    ) as HTMLButtonElement;
    expect(cleaningButton).toBeTruthy();
    cleaningButton.click();
    fixture.detectChanges();

    expect(snackbar.open).toHaveBeenCalledWith(
      'Limpeza registrada · Tanque 01',
      'Desfazer',
      expect.objectContaining({ duration: 8000 }),
    );
    const operador = await firstValueFrom(operadores.consultarSelecionado());
    let semana = await firstValueFrom(checklist.consultarSemana(component.inicioSemanaISO));
    expect(semana.itens[0].registros[component.diaSelecionadoIndex].limpezaFeita).toBe(true);
    expect(semana.itens[0].registros[component.diaSelecionadoIndex].limpezaPor).toBe(operador?.nome);
    expect(semana.itens[0].registros[component.diaSelecionadoIndex].limpezaHora).toBeTruthy();

    acaoSnackbar.next();
    semana = await firstValueFrom(checklist.consultarSemana(component.inicioSemanaISO));
    expect(semana.itens[0].registros[component.diaSelecionadoIndex].limpezaFeita).toBe(false);

    const events = await firstValueFrom(checklist.consultarEventosDesfazer());
    expect(events[0]).toMatchObject({ operador: operador?.nome, atividade: 'limpeza' });

    component.selecionarDia('SEX');
    fixture.detectChanges();
    const tpaButton = fixture.nativeElement.querySelector(
      'button[aria-label="Marcar TPA de Tanque 01"]',
    ) as HTMLButtonElement;
    tpaButton.click();
    fixture.detectChanges();
    semana = await firstValueFrom(checklist.consultarSemana(component.inicioSemanaISO));
    const registros = semana.itens[0].registros;
    expect(registros.find(({ diaSemana }) => diaSemana === 'SEG')?.tpaFeita).toBe(false);
    expect(registros.find(({ diaSemana }) => diaSemana === 'SEX')?.tpaFeita).toBe(true);
  });
});
