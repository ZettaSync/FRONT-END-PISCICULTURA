import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../services/api-config';
import { OperadorApiService } from '../../services/operador-api.service';
import { PainelTarefas } from './painel-tarefas';

describe('Painel de tarefas com API', () => {
  it('cria, recarrega e conclui a tarefa pela API', () => {
    const operador = { id: 8, nome: 'Débora', ativo: true };
    TestBed.configureTestingModule({
      imports: [PainelTarefas],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: OperadorApiService, useValue: { operadorAtivo: signal(operador), operadores: signal([operador]) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const painel = TestBed.createComponent(PainelTarefas).componentInstance;
    const data = painel.dataPainel();
    const listagem = API_URL + '/tarefas?data=' + data;
    http.expectOne(listagem).flush([]);

    painel.abrirFormulario();
    painel.formulario.setValue({ titulo: 'Conferir filtro', descricao: '', dataPrevista: data, responsavel: 'Débora' });
    painel.salvar();
    const post = http.expectOne({ method: 'POST', url: API_URL + '/tarefas' });
    expect(post.request.body.criadoPor).toBe('Débora');
    const tarefa = { id: 23, ...post.request.body, ativo: true, concluida: false };
    post.flush(tarefa);
    http.expectOne(listagem).flush([tarefa]);

    painel.concluirTarefa(tarefa);
    const concluir = http.expectOne((req) =>
      req.method === 'PATCH' && req.url === API_URL + '/tarefas/23/concluir',
    );
    expect(concluir.request.params.get('usuario')).toBe('Débora');
    concluir.flush({ ...tarefa, concluida: true, concluidaPor: 'Débora' });
    expect(painel.painel().concluidas[0].id).toBe(23);
    http.verify();
  });

  it('edita uma tarefa e omite o responsável para removê-lo', () => {
    const operador = { id: 8, nome: 'Débora', ativo: true };
    TestBed.configureTestingModule({
      imports: [PainelTarefas],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: OperadorApiService, useValue: { operadorAtivo: signal(operador), operadores: signal([operador]) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const painel = TestBed.createComponent(PainelTarefas).componentInstance;
    const data = painel.dataPainel();
    http.expectOne(API_URL + '/tarefas?data=' + data).flush([]);
    const tarefa = {
      id: 31, titulo: 'Verificar bomba', descricao: 'Conferir vazão', dataPrevista: data,
      criadoPor: 'Débora', responsavel: 'Débora', ativo: true, concluida: false,
    };
    painel.tarefas.set([tarefa]);
    painel.editarTarefa(tarefa);
    painel.formulario.setValue({ titulo: 'Verificar bomba 2', descricao: '', dataPrevista: data, responsavel: '' });
    painel.salvar();

    const put = http.expectOne({ method: 'PUT', url: API_URL + '/tarefas/31' });
    expect(put.request.body).toEqual({ titulo: 'Verificar bomba 2', descricao: '', dataPrevista: data });
    put.flush({ ...tarefa, titulo: 'Verificar bomba 2', responsavel: undefined, ativo: true });
    http.expectOne(API_URL + '/tarefas?data=' + data).flush([
      { ...tarefa, titulo: 'Verificar bomba 2', responsavel: undefined },
    ]);
    expect(painel.painel().pendentes[0].responsavel).toBeUndefined();
    http.verify();
  });

  it('desativa uma tarefa pelo endpoint de status', () => {
    const operador = { id: 8, nome: 'Débora', ativo: true };
    TestBed.configureTestingModule({
      imports: [PainelTarefas],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: OperadorApiService, useValue: { operadorAtivo: signal(operador), operadores: signal([operador]) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const painel = TestBed.createComponent(PainelTarefas).componentInstance;
    const data = painel.dataPainel();
    http.expectOne(API_URL + '/tarefas?data=' + data).flush([]);
    const tarefa = {
      id: 32, titulo: 'Limpar filtro', dataPrevista: data, criadoPor: 'Débora',
      responsavel: 'Débora', ativo: true, concluida: false,
    };
    painel.tarefas.set([tarefa]);
    painel.desativarTarefa(tarefa);
    const patch = http.expectOne({ method: 'PATCH', url: API_URL + '/tarefas/32/status' });
    expect(patch.request.body).toEqual({ ativo: false });
    patch.flush({ ...tarefa, ativo: false });
    expect(painel.tarefas()).toEqual([]);
    http.verify();
  });

  it('explica erro 400 ao tentar editar tarefa concluída ou desativada', () => {
    const operador = { id: 8, nome: 'Débora', ativo: true };
    TestBed.configureTestingModule({
      imports: [PainelTarefas],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: OperadorApiService, useValue: { operadorAtivo: signal(operador), operadores: signal([operador]) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const painel = TestBed.createComponent(PainelTarefas).componentInstance;
    const data = painel.dataPainel();
    http.expectOne(API_URL + '/tarefas?data=' + data).flush([]);
    const tarefa = {
      id: 33, titulo: 'Trocar mangueira', dataPrevista: data, criadoPor: 'Débora',
      ativo: true, concluida: false,
    };
    painel.tarefas.set([tarefa]);
    painel.editarTarefa(tarefa);
    painel.salvar();
    http.expectOne({ method: 'PUT', url: API_URL + '/tarefas/33' }).flush(
      { message: 'Tarefa concluída ou desativada não pode ser editada.' },
      { status: 400, statusText: 'Bad Request' },
    );
    expect(painel.erro()).toContain('Tarefa concluída ou desativada');
    expect(painel.formularioAberto()).toBe(true);
    http.verify();
  });
});
