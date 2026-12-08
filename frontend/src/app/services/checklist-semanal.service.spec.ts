import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { RecipientesService } from './recipientes.service';
import { OperadorService } from './operador.service';
import { ChecklistSemanalService } from './checklist-semanal.service';

describe('ChecklistSemanalService', () => {
  const inicioSemana = '2026-12-07';
  let service: ChecklistSemanalService;
  let recipientes: RecipientesService;
  let operadores: OperadorService;

  beforeEach(async () => {
    localStorage.removeItem('piscicultura:operador-ativo');
    localStorage.removeItem('piscicultura:recipientes');
    TestBed.configureTestingModule({});
    service = TestBed.inject(ChecklistSemanalService);
    recipientes = TestBed.inject(RecipientesService);
    operadores = TestBed.inject(OperadorService);
    const operador = (await firstValueFrom(operadores.listar()))[0];
    await firstValueFrom(operadores.selecionar(operador.id));
  });

  it('should create five weekday records for each active container from the existing service', async () => {
    const semana = await firstValueFrom(service.consultarSemana(inicioSemana));

    expect(semana.itens).toHaveLength(1);
    expect(semana.itens[0].aquarioTanque.nomeRecipiente).toBe('Tanque 01');
    expect(semana.itens[0].registros.map(({ diaSemana }) => diaSemana)).toEqual([
      'SEG', 'TER', 'QUA', 'QUI', 'SEX',
    ]);
    expect(semana.itens[0].registros.every((registro) => !registro.limpezaFeita && !registro.tpaFeita)).toBe(true);
  });

  it('should record the active operator and time for separate activity, day, and container entries', async () => {
    const recipienteBase = recipientes.recipientes()[0];
    recipientes.recipientes.update((lista) => [
      ...lista,
      { ...recipienteBase, id: 2, nomeRecipiente: 'Tanque 02' },
    ]);
    await firstValueFrom(service.consultarSemana(inicioSemana));

    const operador = await firstValueFrom(operadores.consultarSelecionado());
    const limpeza = await firstValueFrom(service.marcar(inicioSemana, 1, 'SEG', 'limpeza'));
    await firstValueFrom(service.marcar(inicioSemana, 1, 'SEG', 'tpa'));
    await firstValueFrom(service.marcar(inicioSemana, 1, 'TER', 'limpeza'));

    const semana = await firstValueFrom(service.consultarSemana(inicioSemana));
    const tanqueUm = semana.itens.find(({ aquarioTanque }) => aquarioTanque.id === 1)!;
    const tanqueDois = semana.itens.find(({ aquarioTanque }) => aquarioTanque.id === 2)!;
    const segunda = tanqueUm.registros.find(({ diaSemana }) => diaSemana === 'SEG')!;
    const terca = tanqueUm.registros.find(({ diaSemana }) => diaSemana === 'TER')!;

    expect(segunda).toMatchObject({
      limpezaFeita: true,
      limpezaPor: operador?.nome,
      limpezaHora: limpeza.marcadoEm,
      tpaFeita: true,
      tpaPor: operador?.nome,
    });
    expect(segunda.limpezaHora).toBeTruthy();
    expect(segunda.tpaHora).toBeTruthy();
    expect(terca.limpezaFeita).toBe(true);
    expect(terca.tpaFeita).toBe(false);
    expect(tanqueDois.registros.every((registro) => !registro.limpezaFeita && !registro.tpaFeita)).toBe(true);
  });

  it('should undo a mark and append an audit event with the active operator and time', async () => {
    const acao = await firstValueFrom(service.marcar(inicioSemana, 1, 'SEG', 'limpeza'));
    const operador = await firstValueFrom(operadores.consultarSelecionado());
    const evento = await firstValueFrom(service.desfazer(acao));
    const semana = await firstValueFrom(service.consultarSemana(inicioSemana));
    const registro = semana.itens[0].registros[0];

    expect(registro.limpezaFeita).toBe(false);
    expect(registro.limpezaPor).toBeUndefined();
    expect(registro.limpezaHora).toBeUndefined();
    expect(evento).toMatchObject({
      recipienteId: 1,
      diaSemana: 'SEG',
      atividade: 'limpeza',
      operadorId: operador?.id,
      operador: operador?.nome,
    });
    expect(evento.desfeitoEm).toBeTruthy();
    expect(await firstValueFrom(service.consultarEventosDesfazer())).toEqual([evento]);
  });

  it('should not undo a newer or different mark using a stale snackbar action', async () => {
    const acaoOriginal = await firstValueFrom(service.marcar(inicioSemana, 1, 'SEG', 'limpeza'));
    const registroAtual = await firstValueFrom(service.consultarSemana(inicioSemana));
    expect(registroAtual.itens[0].registros[0].limpezaFeita).toBe(true);
    await expect(firstValueFrom(service.desfazer({ ...acaoOriginal, marcadoEm: '2000-01-01T00:00:00.000Z' })))
      .rejects.toThrow('A marcação não está mais disponível para desfazer.');
    expect((await firstValueFrom(service.consultarSemana(inicioSemana))).itens[0].registros[0].limpezaFeita).toBe(true);
  });
});
