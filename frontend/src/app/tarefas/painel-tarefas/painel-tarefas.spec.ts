import { ComponentFixture, TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { OperadorService } from '../../services/operador.service';
import { TarefaService } from '../../services/tarefa.service';
import { PainelTarefas } from './painel-tarefas';

describe('PainelTarefas', () => {
  let fixture: ComponentFixture<PainelTarefas>;
  let component: PainelTarefas;
  let operadores: OperadorService;
  let tarefas: TarefaService;
  let criadorId: number;
  let responsavelNome: string;

  beforeEach(async () => {
    localStorage.removeItem('piscicultura:operador-ativo');
    await TestBed.configureTestingModule({ imports: [PainelTarefas] }).compileComponents();
    operadores = TestBed.inject(OperadorService);
    tarefas = TestBed.inject(TarefaService);
    const existentes = await firstValueFrom(operadores.listar());
    criadorId = existentes[0].id;
    const responsavel = await firstValueFrom(operadores.cadastrar({ nome: 'Responsável de teste' }));
    responsavelNome = responsavel.nome;
    await firstValueFrom(operadores.selecionar(criadorId));

    fixture = TestBed.createComponent(PainelTarefas);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('cria uma tarefa para outro operador com criador automático e exibe pendência', async () => {
    component.abrirFormulario();
    component.formulario.setValue({
      titulo: 'Conferir bomba',
      descricao: 'Checar fluxo do tanque',
      dataPrevista: component.dataPainel(),
      responsavel: responsavelNome,
    });
    component.salvar();
    fixture.detectChanges();

    const criadas = await firstValueFrom(tarefas.listar());
    expect(criadas.length).toBe(1);
    expect(criadas[0]).toMatchObject({
      titulo: 'Conferir bomba',
      criadoPor: (await firstValueFrom(operadores.consultarSelecionado()))?.nome,
      responsavel: responsavelNome,
      concluida: false,
    });
    expect(component.painel().pendentes).toEqual(criadas);
    expect(fixture.nativeElement.textContent).toContain('Conferir bomba');
    expect(fixture.nativeElement.textContent).toContain('Pendentes');
  });

  it('edita e exclui tarefas criadas pelo operador ativo', async () => {
    const criada = await firstValueFrom(tarefas.criar({
      titulo: 'Tarefa original',
      dataPrevista: component.dataPainel(),
      responsavel: responsavelNome,
    }));
    component.editarTarefa(criada);
    component.formulario.controls.titulo.setValue('Tarefa revisada');
    component.salvar();
    expect((await firstValueFrom(tarefas.listar()))[0].titulo).toBe('Tarefa revisada');

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.excluirTarefa((await firstValueFrom(tarefas.listar()))[0]);
    expect(await firstValueFrom(tarefas.listar())).toEqual([]);
  });

  it('conclui tarefa atribuída, registra operador e horário e separa concluídas', async () => {
    const criada = await firstValueFrom(tarefas.criar({
      titulo: 'Trocar filtro',
      dataPrevista: component.dataPainel(),
      responsavel: responsavelNome,
    }));

    await firstValueFrom(operadores.selecionar(
      (await firstValueFrom(operadores.consultarPorNome(responsavelNome)))!.id,
    ));
    fixture.detectChanges();
    const atualizada = (await firstValueFrom(tarefas.listar()))[0];
    component.concluirTarefa(atualizada);
    fixture.detectChanges();

    const concluida = (await firstValueFrom(tarefas.listar()))[0];
    expect(concluida.id).toBe(criada.id);
    expect(concluida.concluida).toBe(true);
    expect(concluida.concluidaPor).toBe(responsavelNome);
    expect(concluida.horarioConclusao).toBeTruthy();
    expect(component.painel().pendentes).toEqual([]);
    expect(component.painel().concluidas).toEqual([concluida]);
    expect(fixture.nativeElement.textContent).toContain('Concluídas');
    expect(fixture.nativeElement.textContent).toContain(responsavelNome);
  });

  it('não mistura tarefas previstas em outra data no painel diário', async () => {
    await firstValueFrom(tarefas.criar({
      titulo: 'Tarefa de amanhã',
      dataPrevista: '2099-01-02',
      responsavel: responsavelNome,
    }));
    expect(component.painel().pendentes).toEqual([]);

    component.dataPainel.set('2099-01-02');
    expect(component.painel().pendentes.map(({ titulo }) => titulo)).toEqual(['Tarefa de amanhã']);
  });
});
