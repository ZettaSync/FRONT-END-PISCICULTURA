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
    const tarefa = { id: 23, ...post.request.body, concluida: false };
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
});
