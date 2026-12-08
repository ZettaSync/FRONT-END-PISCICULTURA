import { Injectable } from '@angular/core';
import {
  BehaviorSubject,
  Observable,
  combineLatest,
  distinctUntilChanged,
  map,
  of,
  throwError,
} from 'rxjs';
import { mockData } from '../mock-data';
import { NovoUsuario, Usuario } from '../models/usuario.model';

const CHAVE_OPERADOR_ATIVO = 'piscicultura:operador-ativo';

@Injectable({ providedIn: 'root' })
export class OperadorService {
  private readonly operadoresSubject = new BehaviorSubject<Usuario[]>(
    mockData.operadores.map((operador) => ({ ...operador })),
  );
  private readonly operadorAtivoIdSubject = new BehaviorSubject<number | null>(
    this.carregarOperadorAtivo(),
  );
  private proximoId =
    Math.max(0, ...mockData.operadores.map(({ id }) => id)) + 1;

  readonly operadorAtivo$: Observable<Usuario | null> = combineLatest([
    this.operadoresSubject,
    this.operadorAtivoIdSubject,
  ]).pipe(
    map(([operadores, idAtivo]) => {
      const operador = operadores.find(({ id }) => id === idAtivo);
      return operador ? { ...operador } : null;
    }),
    distinctUntilChanged((anterior, atual) => anterior?.id === atual?.id),
  );

  listar(): Observable<Usuario[]> {
    return of(this.operadoresSubject.value.map((operador) => ({ ...operador })));
  }

  cadastrar(novoUsuario: NovoUsuario): Observable<Usuario> {
    const nome = novoUsuario.nome.trim();
    if (!nome) {
      return throwError(() => new Error('O nome do operador é obrigatório.'));
    }

    const nomeNormalizado = nome.toLocaleLowerCase();
    const duplicado = this.operadoresSubject.value.some(
      (operador) => operador.nome.toLocaleLowerCase() === nomeNormalizado,
    );
    if (duplicado) {
      return throwError(() => new Error('Este operador já está cadastrado.'));
    }

    const operador: Usuario = {
      id: this.proximoId++,
      nome,
      ativo: true,
    };
    this.operadoresSubject.next([...this.operadoresSubject.value, operador]);
    return of({ ...operador });
  }

  selecionar(id: number): Observable<Usuario> {
    const operador = this.operadoresSubject.value.find(
      (cadastrado) => cadastrado.id === id && cadastrado.ativo,
    );
    if (!operador) {
      return throwError(
        () => new Error('Operador não encontrado ou inativo.'),
      );
    }

    try {
      globalThis.localStorage?.setItem(CHAVE_OPERADOR_ATIVO, String(operador.id));
    } catch {
      return throwError(() => new Error('O navegador bloqueou o armazenamento. Libere-o para selecionar o operador.'));
    }

    this.operadorAtivoIdSubject.next(operador.id);
    return of({ ...operador });
  }

  private carregarOperadorAtivo(): number | null {
    try {
      const id = globalThis.localStorage?.getItem(CHAVE_OPERADOR_ATIVO);
      return this.operadoresSubject.value.find(
        (operador) => operador.ativo && String(operador.id) === id,
      )?.id ?? null;
    } catch {
      return null;
    }
  }

  consultarSelecionado(): Observable<Usuario | null> {
    const idAtivo = this.operadorAtivoIdSubject.value;
    const operador = this.operadoresSubject.value.find(
      ({ id }) => id === idAtivo,
    );
    return of(operador ? { ...operador } : null);
  }

  consultarPorNome(nome: string): Observable<Usuario | null> {
    const nomeNormalizado = nome.trim().toLocaleLowerCase();
    const operador = this.operadoresSubject.value.find(
      (cadastrado) =>
        cadastrado.nome.toLocaleLowerCase() === nomeNormalizado,
    );
    return of(operador ? { ...operador } : null);
  }
}
