import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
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

  readonly operador = toSignal(this.operadorService.operadorAtivo$, {
    initialValue: null,
  });
  readonly operadores = toSignal(this.operadorService.listar(), {
    initialValue: [],
  });
  readonly operadoresAtivos = computed(() =>
    this.operadores().filter((operador) => operador.ativo),
  );

  private readonly tarefas = toSignal(this.tarefaService.listar(), {
    initialValue: [],
  });

  readonly dataPainel = signal(this.dataLocal());
  readonly formularioAberto = signal(false);
  readonly erro = signal('');
  readonly mensagem = signal('');

  readonly painel = computed(() => {
    const tarefasDoDia = this.tarefas().filter(
      (tarefa) => tarefa.dataPrevista?.slice(0, 10) === this.dataPainel(),
    );

    return {
      pendentes: tarefasDoDia.filter((tarefa) => !tarefa.concluida),
      concluidas: tarefasDoDia.filter((tarefa) => tarefa.concluida),
    };
  });

  readonly formulario = new FormGroup({
    titulo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    descricao: new FormControl('', { nonNullable: true }),
    dataPrevista: new FormControl(this.dataPainel(), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    responsavel: new FormControl('', { nonNullable: true }),
  });

  selecionarOperador(valor: string): void {
    if (!valor) {
      return;
    }

    this.limparFeedback();

    this.operadorService.selecionar(Number(valor)).subscribe({
      error: (erro: unknown) => this.mostrarErro(erro),
    });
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
    this.limparFeedback();
  }

  salvar(): void {
    this.limparFeedback();

    const dados = this.formulario.getRawValue();
    const titulo = dados.titulo.trim();

    if (!titulo || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.erro.set('Informe o título e a data prevista.');
      return;
    }

    this.tarefaService.criar({ ...dados, titulo }).subscribe({
      next: () => {
        this.dataPainel.set(dados.dataPrevista);
        this.formularioAberto.set(false);
        this.mensagem.set('Tarefa criada.');
      },
      error: (erro: unknown) => this.mostrarErro(erro),
    });
  }

  concluir(id: number): void {
    this.limparFeedback();

    this.tarefaService.marcarComoConcluida(id).subscribe({
      next: () => this.mensagem.set('Tarefa concluída.'),
      error: (erro: unknown) => this.mostrarErro(erro),
    });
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