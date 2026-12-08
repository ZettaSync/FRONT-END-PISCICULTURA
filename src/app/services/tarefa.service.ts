import { Injectable, inject } from '@angular/core';
import {
  BehaviorSubject,
  Observable,
  combineLatest,
  map,
  of,
  switchMap,
  take,
  throwError,
} from 'rxjs';
import { EdicaoTarefaAvulsa, NovaTarefaAvulsa, TarefaAvulsa } from '../models/tarefa-avulsa.model';
import { Usuario } from '../models/usuario.model';
import { OperadorService } from './operador.service';

interface TarefaArmazenada {
  tarefa: TarefaAvulsa;
  criadorId: number;
}

@Injectable({ providedIn: 'root' })
export class TarefaService {
  private readonly operadorService = inject(OperadorService);
  private readonly tarefas = new Map<number, TarefaArmazenada>();
  private readonly alteracoesSubject = new BehaviorSubject(0);
  private proximoId = 1;

  readonly tarefasDoOperadorAtivo$: Observable<TarefaAvulsa[]> = combineLatest([
    this.operadorService.operadorAtivo$,
    this.alteracoesSubject,
  ]).pipe(
    map(([operador]) => operador
      ? Array.from(this.tarefas.values())
          .filter(({ criadorId, tarefa }) =>
            criadorId === operador.id || tarefa.responsavel === operador.nome,
          )
          .map(({ tarefa }) => ({ ...tarefa }))
      : [],
    ),
  );

  listar(): Observable<TarefaAvulsa[]> {
    return this.tarefasDoOperadorAtivo$;
  }

  criar(novaTarefa: NovaTarefaAvulsa): Observable<TarefaAvulsa> {
    const titulo = novaTarefa.titulo.trim();
    const dataPrevista = novaTarefa.dataPrevista.trim();
    const responsavel = novaTarefa.responsavel?.trim();
    if (!titulo || !dataPrevista) {
      return throwError(() => new Error('Título e data prevista são obrigatórios.'));
    }
    if (!responsavel) {
      return throwError(() => new Error('Selecione um responsável cadastrado.'));
    }

    return this.comOperadorAtivo((operador) =>
      this.validarResponsavel(responsavel).pipe(
        switchMap(() => {
          const tarefa: TarefaAvulsa = {
            id: this.proximoId++,
            titulo,
            dataPrevista,
            criadoPor: operador.nome,
            ativo: true,
            concluida: false,
            ...this.opcionais(novaTarefa),
          };
          this.tarefas.set(tarefa.id, { tarefa, criadorId: operador.id });
          this.notificarAlteracao();
          return of({ ...tarefa });
        }),
      ),
    );
  }

  editar(id: number, alteracoes: EdicaoTarefaAvulsa): Observable<TarefaAvulsa> {
    if (alteracoes.titulo !== undefined && !alteracoes.titulo.trim()) {
      return throwError(() => new Error('O título da tarefa não pode ficar vazio.'));
    }
    if (alteracoes.dataPrevista !== undefined && !alteracoes.dataPrevista.trim()) {
      return throwError(() => new Error('A data prevista da tarefa não pode ficar vazia.'));
    }

    return this.comOperadorAtivo((operador) => {
      const registro = this.tarefas.get(id);
      if (!registro || registro.criadorId !== operador.id) {
        return this.tarefaInacessivel();
      }

      const validarAtribuicao = alteracoes.responsavel === undefined
        ? of(void 0)
        : this.validarResponsavel(alteracoes.responsavel);
      return validarAtribuicao.pipe(
        switchMap(() => {
          registro.tarefa = {
            ...registro.tarefa,
            ...alteracoes,
            ...(alteracoes.titulo !== undefined ? { titulo: alteracoes.titulo.trim() } : {}),
            ...(alteracoes.dataPrevista !== undefined ? { dataPrevista: alteracoes.dataPrevista.trim() } : {}),
            ...(alteracoes.responsavel !== undefined
              ? { responsavel: alteracoes.responsavel.trim() || undefined }
              : {}),
          };
          this.notificarAlteracao();
          return of({ ...registro.tarefa });
        }),
      );
    });
  }

  excluir(id: number): Observable<void> {
    return this.comOperadorAtivo((operador) => {
      const registro = this.tarefas.get(id);
      if (!registro || registro.criadorId !== operador.id) {
        return this.tarefaInacessivel();
      }

      this.tarefas.delete(id);
      this.notificarAlteracao();
      return of(void 0);
    });
  }

  marcarComoConcluida(id: number): Observable<TarefaAvulsa> {
    return this.atualizarConclusao(id, true);
  }

  desfazerConclusao(id: number): Observable<TarefaAvulsa> {
    return this.atualizarConclusao(id, false);
  }

  private atualizarConclusao(id: number, concluida: boolean): Observable<TarefaAvulsa> {
    return this.comOperadorAtivo((operador) => {
      const registro = this.tarefas.get(id);
      const podeConcluir = registro &&
        (registro.criadorId === operador.id || registro.tarefa.responsavel === operador.nome);
      if (!registro || !podeConcluir) {
        return this.tarefaInacessivel();
      }

      if (concluida) {
        registro.tarefa = {
          ...registro.tarefa,
          concluida: true,
          concluidaPor: operador.nome,
          horarioConclusao: new Date().toISOString(),
        };
      } else {
        const { concluidaPor, horarioConclusao, ...tarefa } = registro.tarefa;
        registro.tarefa = { ...tarefa, concluida: false };
      }

      this.notificarAlteracao();
      return of({ ...registro.tarefa });
    });
  }

  private comOperadorAtivo<T>(operacao: (operador: Usuario) => Observable<T>): Observable<T> {
    return this.operadorService.operadorAtivo$.pipe(
      take(1),
      switchMap((operador) => operador
        ? operacao(operador)
        : throwError(() => new Error('Selecione um operador antes de gerenciar tarefas.')),
      ),
    );
  }

  private validarResponsavel(nome?: string): Observable<void> {
    if (!nome?.trim()) {
      return throwError(() => new Error('Selecione um responsável cadastrado.'));
    }

    return this.operadorService.consultarPorNome(nome).pipe(
      switchMap((operador) => operador?.ativo
        ? of(void 0)
        : throwError(() => new Error('Selecione um responsável ativo cadastrado.')),
      ),
    );
  }

  private opcionais(
    tarefa: Pick<NovaTarefaAvulsa, 'descricao' | 'responsavel'>,
  ): Pick<TarefaAvulsa, 'descricao' | 'responsavel'> {
    const descricao = tarefa.descricao?.trim();
    const responsavel = tarefa.responsavel?.trim();
    return {
      ...(descricao ? { descricao } : {}),
      ...(responsavel ? { responsavel } : {}),
    };
  }

  private tarefaInacessivel(): Observable<never> {
    return throwError(() => new Error('Tarefa não encontrada para o operador ativo.'));
  }

  private notificarAlteracao(): void {
    this.alteracoesSubject.next(this.alteracoesSubject.value + 1);
  }
}
