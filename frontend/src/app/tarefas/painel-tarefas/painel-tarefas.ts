import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { NovaTarefaAvulsa, TarefaAvulsa } from '../../models/tarefa-avulsa.model';
import { OperadorApiService } from '../../services/operador-api.service';
import { CadastrosApiService } from '../../services/cadastros-api.service';

@Component({
  selector: 'app-painel-tarefas',
  imports: [ReactiveFormsModule],
  templateUrl: './painel-tarefas.html',
  styleUrl: './painel-tarefas.scss',
})
export class PainelTarefas {
  private readonly tarefaService = inject(CadastrosApiService);
  private readonly operadorService = inject(OperadorApiService);

  private readonly destroyRef = inject(DestroyRef);
  readonly operador = this.operadorService.operadorAtivo;
  readonly operadores = this.operadorService.operadores;
  readonly operadoresAtivos = computed(() => this.operadores().filter((operador) => operador.ativo));
  readonly tarefas = signal<TarefaAvulsa[]>([]);
  readonly ocupado = signal(false);
  readonly precisaAtualizar = signal(false);
  readonly dataPainel = signal(this.dataLocal());
  readonly formularioAberto = signal(false);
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

  constructor() {
    this.carregar();
  }

  carregar(): void {
    if (this.ocupado()) return;
    this.erro.set('');
    this.ocupado.set(true);
    this.tarefaService.listarTarefas(this.dataPainel()).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.ocupado.set(false)),
    ).subscribe({
      next: (tarefas) => {
        this.tarefas.set(tarefas);
        this.precisaAtualizar.set(false);
      },
      error: () => {
        this.precisaAtualizar.set(true);
        this.erro.set('Não foi possível carregar as tarefas. Tente novamente.');
      },
    });
  }

  selecionarDataPainel(event: Event): void {
    const data = (event.target as HTMLInputElement).value;
    if (!data || this.ocupado()) return;
    this.dataPainel.set(data);
    this.tarefas.set([]);
    this.carregar();
  }

  abrirFormulario(): void {
    this.limparFeedback();
    this.formulario.reset({
      titulo: '',
      descricao: '',
      dataPrevista: this.dataPainel(),
      responsavel: '',
    });
    this.formularioAberto.set(true);
  }

  fecharFormulario(): void {
    this.formularioAberto.set(false);
    this.formulario.reset({
      titulo: '',
      descricao: '',
      dataPrevista: this.dataPainel(),
      responsavel: '',
    });
    this.limparFeedback();
  }

  salvar(): void {
    if (this.ocupado() || this.precisaAtualizar()) return;
    this.limparFeedback();
    const operador = this.operador();
    if (!operador) {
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
    this.ocupado.set(true);
    let recarregar = false;
    this.tarefaService.criarTarefa(tarefa, operador.nome).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => {
        this.ocupado.set(false);
        if (recarregar) this.carregar();
      }),
    ).subscribe({
      next: (salva) => {
        this.formularioAberto.set(false);
        this.mensagem.set('Tarefa criada.');
        this.dataPainel.set(salva.dataPrevista.slice(0, 10));
        this.tarefas.set([salva]);
        recarregar = true;
      },
      error: () => {
        this.dataPainel.set(tarefa.dataPrevista);
        this.tarefas.set([]);
        this.falhaAoSalvar();
      },
    });
  }

  concluirTarefa(tarefa: TarefaAvulsa): void {
    const operador = this.operador();
    if (!operador || !this.podeConcluir(tarefa) || this.ocupado() || this.precisaAtualizar()) return;
    this.limparFeedback();
    this.ocupado.set(true);
    this.tarefaService.concluirTarefa(tarefa.id, operador.nome).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.ocupado.set(false)),
    ).subscribe({
      next: (concluida) => {
        this.tarefas.update((lista) => lista.map((item) => item.id === concluida.id ? concluida : item));
        this.mensagem.set('Tarefa concluída.');
      },
      error: () => this.falhaAoSalvar(),
    });
  }

  private falhaAoSalvar(): void {
    this.precisaAtualizar.set(true);
    this.erro.set('Não foi possível confirmar a alteração. Atualize a lista e confira se a operação foi aplicada antes de repetir.');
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

  private dataLocal(): string {
    const hoje = new Date();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    return `${hoje.getFullYear()}-${mes}-${dia}`;
  }
}
