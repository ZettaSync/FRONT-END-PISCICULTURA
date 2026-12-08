import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { take } from 'rxjs';
import { NovaTarefaAvulsa, TarefaAvulsa } from '../../models/tarefa-avulsa.model';
import { OperadorService } from '../../services/operador.service';
import { TarefaService } from '../../services/tarefa.service';

@Component({
  selector: 'app-painel-tarefas',
  imports: [ReactiveFormsModule],
  templateUrl: './painel-tarefas.html',
  styleUrl: './painel-tarefas.scss',
})
export class PainelTarefas {
  private readonly tarefaService = inject(TarefaService);
  private readonly operadorService = inject(OperadorService);

  readonly operador = toSignal(this.operadorService.operadorAtivo$, { initialValue: null });
  readonly operadores = toSignal(this.operadorService.listar(), { initialValue: [] });
  readonly operadoresAtivos = computed(() => this.operadores().filter((operador) => operador.ativo));
  readonly tarefas = toSignal(this.tarefaService.listar(), { initialValue: [] });
  readonly dataPainel = signal(this.dataLocal());
  readonly formularioAberto = signal(false);
  readonly tarefaEditada = signal<TarefaAvulsa | null>(null);
  readonly erro = signal('');
  readonly mensagem = signal('');

  readonly painel = computed(() => {
    const tarefasDoDia = this.tarefas().filter(
      (tarefa) => tarefa.dataPrevista.slice(0, 10) === this.dataPainel(),
    );
    return {
      pendentes: tarefasDoDia.filter((tarefa) => !tarefa.concluida),
      concluidas: tarefasDoDia.filter((tarefa) => tarefa.concluida),
    };
  });

  readonly formulario = new FormGroup({
    titulo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(200)],
    }),
    descricao: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)],
    }),
    dataPrevista: new FormControl(this.dataPainel(), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    responsavel: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  selecionarDataPainel(event: Event): void {
    const data = (event.target as HTMLInputElement).value;
    if (data) this.dataPainel.set(data);
  }

  abrirFormulario(): void {
    this.limparFeedback();
    this.tarefaEditada.set(null);
    this.formulario.reset({
      titulo: '',
      descricao: '',
      dataPrevista: this.dataPainel(),
      responsavel: '',
    });
    this.formularioAberto.set(true);
  }

  editarTarefa(tarefa: TarefaAvulsa): void {
    this.limparFeedback();
    if (!this.podeEditar(tarefa)) {
      this.erro.set('Somente quem criou a tarefa pode editá-la.');
      return;
    }

    this.tarefaEditada.set(tarefa);
    this.formulario.reset({
      titulo: tarefa.titulo,
      descricao: tarefa.descricao ?? '',
      dataPrevista: tarefa.dataPrevista.slice(0, 10),
      responsavel: tarefa.responsavel ?? '',
    });
    this.formularioAberto.set(true);
  }

  fecharFormulario(): void {
    this.formularioAberto.set(false);
    this.tarefaEditada.set(null);
    this.formulario.reset({
      titulo: '',
      descricao: '',
      dataPrevista: this.dataPainel(),
      responsavel: '',
    });
    this.limparFeedback();
  }

  salvar(): void {
    this.limparFeedback();
    if (!this.operador()) {
      this.erro.set('Selecione um operador ativo antes de salvar a tarefa.');
      return;
    }

    const dados = this.formulario.getRawValue();
    const titulo = dados.titulo.trim();
    const responsavel = dados.responsavel.trim();
    if (!titulo || !responsavel || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.erro.set('Informe o título, a data prevista e um responsável ativo.');
      return;
    }

    const descricao = dados.descricao.trim();
    const tarefa: NovaTarefaAvulsa = {
      titulo,
      dataPrevista: dados.dataPrevista,
      responsavel,
      ...(descricao ? { descricao } : {}),
    };
    const tarefaEditada = this.tarefaEditada();
    const operacao = tarefaEditada
      ? this.tarefaService.editar(tarefaEditada.id, tarefa)
      : this.tarefaService.criar(tarefa);

    operacao.pipe(take(1)).subscribe({
      next: (salva) => {
        this.dataPainel.set(salva.dataPrevista.slice(0, 10));
        this.formularioAberto.set(false);
        this.tarefaEditada.set(null);
        this.mensagem.set(tarefaEditada ? 'Tarefa atualizada.' : 'Tarefa criada.');
      },
      error: (erro: unknown) => this.mostrarErro(erro),
    });
  }

  concluirTarefa(tarefa: TarefaAvulsa): void {
    this.limparFeedback();
    if (!this.podeConcluir(tarefa)) {
      this.erro.set('Você não pode concluir esta tarefa.');
      return;
    }

    this.tarefaService.marcarComoConcluida(tarefa.id).pipe(take(1)).subscribe({
      next: (concluida) => this.mensagem.set(`Tarefa concluída por ${concluida.concluidaPor}.`),
      error: (erro: unknown) => this.mostrarErro(erro),
    });
  }

  excluirTarefa(tarefa: TarefaAvulsa): void {
    this.limparFeedback();
    if (!this.podeEditar(tarefa)) {
      this.erro.set('Somente quem criou a tarefa pode excluí-la.');
      return;
    }
    if (!window.confirm(`Excluir a tarefa “${tarefa.titulo}”?`)) return;

    this.tarefaService.excluir(tarefa.id).pipe(take(1)).subscribe({
      next: () => this.mensagem.set('Tarefa excluída.'),
      error: (erro: unknown) => this.mostrarErro(erro),
    });
  }

  podeEditar(tarefa: TarefaAvulsa): boolean {
    return tarefa.criadoPor === this.operador()?.nome;
  }

  podeConcluir(tarefa: TarefaAvulsa): boolean {
    const nome = this.operador()?.nome;
    return !!nome && (tarefa.criadoPor === nome || tarefa.responsavel === nome);
  }

  formatarData(data: string): string {
    const [ano, mes, dia] = data.slice(0, 10).split('-').map(Number);
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
      .format(new Date(ano, mes - 1, dia, 12));
  }

  formatarHorario(dataHora?: string): string {
    if (!dataHora) return '';
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
      .format(new Date(dataHora));
  }

  private limparFeedback(): void {
    this.erro.set('');
    this.mensagem.set('');
  }

  private mostrarErro(erro: unknown): void {
    this.erro.set(erro instanceof Error ? erro.message : 'Não foi possível realizar a operação.');
  }

  private dataLocal(): string {
    const hoje = new Date();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    return `${hoje.getFullYear()}-${mes}-${dia}`;
  }
}
