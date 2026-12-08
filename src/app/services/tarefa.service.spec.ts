import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { TarefaAvulsa } from '../models/tarefa-avulsa.model';
import { OperadorService } from './operador.service';
import { TarefaService } from './tarefa.service';

describe('TarefaService', () => {
  let operadorService: OperadorService;
  let service: TarefaService;

  beforeEach(() => {
    localStorage.removeItem('piscicultura:operador-ativo');
    TestBed.configureTestingModule({});
    operadorService = TestBed.inject(OperadorService);
    service = TestBed.inject(TarefaService);
  });

  it('should create, edit, complete, undo, and delete an in-memory task', async () => {
    const operator = await firstValueFrom(operadorService.cadastrar({ nome: 'Ana' }));
    await firstValueFrom(operadorService.selecionar(operator.id));

    const created = await firstValueFrom(service.criar({
      titulo: 'Verificar filtro',
      descricao: 'Aquário principal',
      dataPrevista: '2026-12-07',
      responsavel: 'Ana',
    }));
    expect(created).toMatchObject({ id: 1, criadoPor: 'Ana', concluida: false });
    expect(await firstValueFrom(service.listar())).toEqual([created]);

    const edited = await firstValueFrom(service.editar(created.id, { titulo: 'Conferir filtro' }));
    expect(edited.titulo).toBe('Conferir filtro');
    expect(await firstValueFrom(service.listar())).toEqual([edited]);

    const completed = await firstValueFrom(service.marcarComoConcluida(created.id));
    expect(completed).toMatchObject({ concluida: true, concluidaPor: 'Ana' });
    expect(completed.horarioConclusao).toBeTruthy();

    const pending = await firstValueFrom(service.desfazerConclusao(created.id));
    expect(pending.concluida).toBe(false);
    expect(pending.concluidaPor).toBeUndefined();
    expect(pending.horarioConclusao).toBeUndefined();

    await firstValueFrom(service.excluir(created.id));
    expect(await firstValueFrom(service.listar())).toEqual([]);
  });

  it('should not expose sample tasks before an operator creates them', async () => {
    const operator = (await firstValueFrom(operadorService.listar()))[0];
    await firstValueFrom(operadorService.selecionar(operator.id));
    expect(await firstValueFrom(service.listar())).toEqual([]);
  });

  it('should expose tasks to their creator and assignee and record the completing operator', async () => {
    const owner = await firstValueFrom(operadorService.cadastrar({ nome: 'Ana' }));
    const assignee = await firstValueFrom(operadorService.cadastrar({ nome: 'Bruno' }));
    const unrelated = await firstValueFrom(operadorService.cadastrar({ nome: 'Caio' }));
    await firstValueFrom(operadorService.selecionar(owner.id));

    const assignedTask = await firstValueFrom(service.criar({
      titulo: 'Limpar aquário',
      dataPrevista: '2026-12-07',
      responsavel: assignee.nome,
    }));
    const ownerTask = await firstValueFrom(service.criar({
      titulo: 'Revisar rotina',
      dataPrevista: '2026-12-08',
      responsavel: owner.nome,
    }));

    const emissions: TarefaAvulsa[][] = [];
    const subscription = service.listar().subscribe((tarefas) => emissions.push(tarefas));
    expect(emissions.at(-1)?.map(({ id }) => id)).toEqual([assignedTask.id, ownerTask.id]);

    await firstValueFrom(operadorService.selecionar(assignee.id));
    expect(emissions.at(-1)?.map(({ id }) => id)).toEqual([assignedTask.id]);
    await expect(firstValueFrom(service.editar(assignedTask.id, { titulo: 'Alteração' }))).rejects.toThrow();

    const completed = await firstValueFrom(service.marcarComoConcluida(assignedTask.id));
    expect(completed.concluidaPor).toBe(assignee.nome);
    expect(completed.horarioConclusao).toBeTruthy();

    await firstValueFrom(operadorService.selecionar(unrelated.id));
    expect(emissions.at(-1)).toEqual([]);
    await firstValueFrom(operadorService.selecionar(owner.id));
    expect(emissions.at(-1)?.map(({ id }) => id)).toEqual([assignedTask.id, ownerTask.id]);
    expect(emissions.at(-1)?.[0].concluidaPor).toBe(assignee.nome);
    subscription.unsubscribe();
  });

  it('should require an active operator before creating a task', async () => {
    const responsible = (await firstValueFrom(operadorService.listar()))[0];
    await expect(firstValueFrom(service.criar({
      titulo: 'Limpar tanque',
      dataPrevista: '2026-12-07',
      responsavel: responsible.nome,
    }))).rejects.toThrow('Selecione um operador');
  });

  it('should require a registered responsible when a task is created', async () => {
    const operator = (await firstValueFrom(operadorService.listar()))[0];
    await firstValueFrom(operadorService.selecionar(operator.id));
    await expect(firstValueFrom(service.criar({
      titulo: 'Conferir temperatura',
      dataPrevista: '2026-12-07',
    }))).rejects.toThrow('responsável cadastrado');
  });
});
