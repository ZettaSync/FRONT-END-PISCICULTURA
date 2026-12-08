import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { RotinaDia } from '../models/rotina-dia.model';
import { mockData } from '../mock-data';

@Injectable({ providedIn: 'root' })
export class RotinaService {
  private readonly rotinasSubject = new BehaviorSubject<RotinaDia[]>(
    mockData.rotinas.map((rotina) => ({ ...rotina, atividades: [...rotina.atividades] })),
  );

  listar(): Observable<RotinaDia[]> {
    return this.rotinasSubject.asObservable();
  }

  consultar(): RotinaDia[] {
    return this.clonar(this.rotinasSubject.value);
  }

  salvar(id: number, alteracoes: Pick<RotinaDia, 'atividades' | 'ativo'>): Observable<RotinaDia> {
    const atual = this.rotinasSubject.value.find((rotina) => rotina.id === id);
    if (!atual) {
      return throwError(() => new Error('Rotina não encontrada.'));
    }

    const atividades = alteracoes.atividades.map((atividade) => atividade.trim()).filter(Boolean);
    const atualizada: RotinaDia = { ...atual, atividades, ativo: alteracoes.ativo };
    this.rotinasSubject.next(
      this.rotinasSubject.value.map((rotina) => rotina.id === id ? atualizada : rotina),
    );
    return of({ ...atualizada, atividades: [...atualizada.atividades] });
  }

  private clonar(rotinas: RotinaDia[]): RotinaDia[] {
    return rotinas.map((rotina) => ({ ...rotina, atividades: [...rotina.atividades] }));
  }
}
