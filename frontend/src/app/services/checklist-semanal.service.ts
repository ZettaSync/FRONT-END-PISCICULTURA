import { Injectable, inject } from '@angular/core';
import {
  BehaviorSubject,
  Observable,
  defer,
  map,
  of,
  switchMap,
  take,
  throwError,
} from 'rxjs';
import { ItemChecklistSemanal } from '../models/item-checklist-semanal.model';
import { RegistroDia } from '../models/registro-dia.model';
import { SemanaControle } from '../models/semana-controle.model';
import { OperadorService } from './operador.service';
import { ObservacoesSemanaService } from './observacoes-semana.service';
import { RecipientesService } from './recipientes.service';

export type DiaChecklist = RegistroDia['diaSemana'];
export type AtividadeChecklist = 'limpeza' | 'tpa';

export interface AcaoChecklist {
  semanaInicio: string;
  recipienteId: number;
  diaSemana: DiaChecklist;
  atividade: AtividadeChecklist;
  marcadoEm: string;
}

export interface EventoDesfazerChecklist extends AcaoChecklist {
  recipiente: string;
  operadorId: number;
  operador: string;
  desfeitoEm: string;
}

const DIAS_SEMANA: DiaChecklist[] = ['SEG', 'TER', 'QUA', 'QUI', 'SEX'];

@Injectable({ providedIn: 'root' })
export class ChecklistSemanalService {
  private readonly recipientesService = inject(RecipientesService);
  private readonly operadorService = inject(OperadorService);
  private readonly observacoesService = inject(ObservacoesSemanaService);
  private readonly semanas = new Map<string, SemanaControle>();
  private readonly alteracoesSubject = new BehaviorSubject(0);
  private readonly eventosDesfazerSubject = new BehaviorSubject<EventoDesfazerChecklist[]>([]);
  private proximoIdSemana = 1;
  private proximoIdRegistro = 1;

  readonly eventosDesfazer$ = this.eventosDesfazerSubject.asObservable();

  consultarSemana(inicioSemana: string): Observable<SemanaControle> {
    return defer(() => {
      this.garantirSemana(inicioSemana);
      return this.alteracoesSubject.pipe(
        map(() => this.aplicarDadosSemana(this.semanas.get(inicioSemana)!)),
        map((semana) => this.copiarSemana(semana)),
      );
    });
  }

  marcar(
    inicioSemana: string,
    recipienteId: number,
    diaSemana: DiaChecklist,
    atividade: AtividadeChecklist,
  ): Observable<AcaoChecklist> {
    return this.comOperadorAtivo((operador) => {
      this.garantirSemana(inicioSemana);
      const semana = this.semanas.get(inicioSemana);
      const item = semana?.itens.find(({ aquarioTanque }) => aquarioTanque.id === recipienteId);
      const registro = item?.registros.find((dia) => dia.diaSemana === diaSemana);
      if (!semana || !item || !registro) {
        return throwError(() => new Error('Registro do checklist não encontrado.'));
      }
      if (this.estaMarcado(registro, atividade)) {
        return throwError(() => new Error('Esta atividade já foi marcada.'));
      }

      const marcadoEm = new Date().toISOString();
      const registroAtualizado = atividade === 'limpeza'
        ? { ...registro, limpezaFeita: true, limpezaPor: operador.nome, limpezaHora: marcadoEm }
        : { ...registro, tpaFeita: true, tpaPor: operador.nome, tpaHora: marcadoEm };

      this.substituirRegistro(semana, recipienteId, registroAtualizado);
      this.notificarAlteracao();
      return of({ semanaInicio: inicioSemana, recipienteId, diaSemana, atividade, marcadoEm });
    });
  }

  desfazer(acao: AcaoChecklist): Observable<EventoDesfazerChecklist> {
    return this.comOperadorAtivo((operador) => {
      this.garantirSemana(acao.semanaInicio);
      const semana = this.semanas.get(acao.semanaInicio);
      const item = semana?.itens.find(({ aquarioTanque }) => aquarioTanque.id === acao.recipienteId);
      const registro = item?.registros.find((dia) => dia.diaSemana === acao.diaSemana);
      if (!semana || !item || !registro || !this.correspondeAMarcacao(registro, acao)) {
        return throwError(() => new Error('A marcação não está mais disponível para desfazer.'));
      }

      const registroAtualizado = acao.atividade === 'limpeza'
        ? this.desfazerLimpeza(registro)
        : this.desfazerTpa(registro);
      this.substituirRegistro(semana, acao.recipienteId, registroAtualizado);

      const evento: EventoDesfazerChecklist = {
        ...acao,
        recipiente: item.aquarioTanque.nomeRecipiente,
        operadorId: operador.id,
        operador: operador.nome,
        desfeitoEm: new Date().toISOString(),
      };
      this.eventosDesfazerSubject.next([...this.eventosDesfazerSubject.value, evento]);
      this.notificarAlteracao();
      return of({ ...evento });
    });
  }

  consultarEventosDesfazer(): Observable<EventoDesfazerChecklist[]> {
    return this.eventosDesfazer$.pipe(
      map((eventos) => eventos.map((evento) => ({ ...evento }))),
    );
  }

  private comOperadorAtivo<T>(operacao: (operador: { id: number; nome: string }) => Observable<T>): Observable<T> {
    return this.operadorService.consultarSelecionado().pipe(
      take(1),
      switchMap((operador) => operador
        ? operacao(operador)
        : throwError(() => new Error('Selecione um operador antes de marcar o checklist.'))),
    );
  }

  private garantirSemana(inicioSemana: string): void {
    if (this.semanas.has(inicioSemana)) return;

    const fimSemana = this.somarDias(inicioSemana, 4);
    const dadosSemana = this.observacoesService.consultar(inicioSemana);
    const itens = this.recipientesService.recipientes()
      .filter((recipiente) => recipiente.ativo)
      .map((recipiente): ItemChecklistSemanal => ({
        aquarioTanque: {
          id: recipiente.id,
          nomeRecipiente: recipiente.nomeRecipiente,
          setor: recipiente.setor,
          especies: [...recipiente.especies],
          ativo: recipiente.ativo,
        },
        observacao: dadosSemana.observacoes[recipiente.id] ?? '',
        responsaveis: [...dadosSemana.responsaveis],
        registros: DIAS_SEMANA.map((diaSemana) => ({
          id: this.proximoIdRegistro++,
          diaSemana,
          limpezaFeita: false,
          tpaFeita: false,
        })),
      }));

    this.semanas.set(inicioSemana, {
      id: this.proximoIdSemana++,
      dataInicio: inicioSemana,
      dataFim: fimSemana,
      responsaveis: [...dadosSemana.responsaveis],
      itens,
    });
  }

  private aplicarDadosSemana(semana: SemanaControle): SemanaControle {
    const dados = this.observacoesService.consultar(semana.dataInicio);
    return {
      ...semana,
      responsaveis: [...dados.responsaveis],
      itens: semana.itens.map((item) => ({
        ...item,
        observacao: dados.observacoes[item.aquarioTanque.id] ?? '',
        responsaveis: [...dados.responsaveis],
      })),
    };
  }

  private substituirRegistro(semana: SemanaControle, recipienteId: number, atualizado: RegistroDia): void {
    this.semanas.set(semana.dataInicio, {
      ...semana,
      itens: semana.itens.map((item) => item.aquarioTanque.id !== recipienteId
        ? item
        : { ...item, registros: item.registros.map((registro) => registro.id === atualizado.id ? atualizado : registro) }),
    });
  }

  private estaMarcado(registro: RegistroDia, atividade: AtividadeChecklist): boolean {
    return atividade === 'limpeza' ? registro.limpezaFeita : registro.tpaFeita;
  }

  private correspondeAMarcacao(registro: RegistroDia, acao: AcaoChecklist): boolean {
    return acao.atividade === 'limpeza'
      ? registro.limpezaFeita && registro.limpezaHora === acao.marcadoEm
      : registro.tpaFeita && registro.tpaHora === acao.marcadoEm;
  }

  private desfazerLimpeza(registro: RegistroDia): RegistroDia {
    const { limpezaPor, limpezaHora, ...semMarcacao } = registro;
    return { ...semMarcacao, limpezaFeita: false };
  }

  private desfazerTpa(registro: RegistroDia): RegistroDia {
    const { tpaPor, tpaHora, ...semMarcacao } = registro;
    return { ...semMarcacao, tpaFeita: false };
  }

  private copiarSemana(semana: SemanaControle): SemanaControle {
    return {
      ...semana,
      responsaveis: [...semana.responsaveis],
      itens: semana.itens.map((item) => ({
        ...item,
        aquarioTanque: { ...item.aquarioTanque, especies: [...item.aquarioTanque.especies] },
        responsaveis: [...item.responsaveis],
        registros: item.registros.map((registro) => ({ ...registro })),
      })),
    };
  }

  private somarDias(data: string, quantidade: number): string {
    const [ano, mes, dia] = data.split('-').map(Number);
    const resultado = new Date(ano, mes - 1, dia + quantidade, 12);
    const mesFormatado = String(resultado.getMonth() + 1).padStart(2, '0');
    const diaFormatado = String(resultado.getDate()).padStart(2, '0');
    return `${resultado.getFullYear()}-${mesFormatado}-${diaFormatado}`;
  }

  private notificarAlteracao(): void {
    this.alteracoesSubject.next(this.alteracoesSubject.value + 1);
  }
}
