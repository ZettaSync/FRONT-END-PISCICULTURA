import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { EdicaoTarefaAvulsa, NovaTarefaAvulsa, TarefaAvulsa } from '../../models/tarefa-avulsa.model';
import { CadastrosApiService } from '../../services/cadastros-api.service';
import { OperadorApiService } from '../../services/operador-api.service';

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
  readonly tarefaEmEdicao = signal<TarefaAvulsa | null>(null);
  readonly erro = signal('');
  readonly mensagem = signal('');

  readonly painel = computed(() => {
    const tarefasDoDia = this.tarefas().filter(
      (tarefa) => tarefa.ativo && tarefa.dataPrevista.slice(0, 10) === this.dataPainel(),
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
        this.tarefas.set(tarefas.filter((tarefa) => tarefa.ativo));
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
    this.tarefaEmEdicao.set(null);
    this.formulario.controls.responsavel.setValidators([Validators.required]);
    this.formulario.controls.responsavel.updateValueAndValidity();
    this.formulario.reset({ titulo: '', descricao: '', dataPrevista: this.dataPainel(), responsavel: '' });
    this.formularioAberto.set(true);
  }

  editarTarefa(tarefa: TarefaAvulsa): void {
    if (this.ocupado() || this.precisaAtualizar() || tarefa.concluida || !tarefa.ativo) return;
    this.limparFeedback();
    this.tarefaEmEdicao.set(tarefa);
    this.formulario.controls.responsavel.clearValidators();
    this.formulario.controls.responsavel.updateValueAndValidity();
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
    this.tarefaEmEdicao.set(null);
    this.formulario.controls.responsavel.setValidators([Validators.required]);
    this.formulario.controls.responsavel.updateValueAndValidity();
    this.formulario.reset({ titulo: '', descricao: '', dataPrevista: this.dataPainel(), responsavel: '' });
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
    const editando = this.tarefaEmEdicao();
    if (!titulo || (!editando && !responsavel) || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.erro.set('Informe o título, a data prevista e um responsável ativo.');
      return;
    }

    const descricao = dados.descricao.trim();
    const alteracoes: EdicaoTarefaAvulsa = {
      titulo,
      descricao,
      dataPrevista: dados.dataPrevista,
      ...(responsavel ? { responsavel } : {}),
    };
    if (editando) {
      this.salvarEdicao(editando, alteracoes);
      return;
    }

    const novaTarefa: NovaTarefaAvulsa = {
      titulo,
      dataPrevista: dados.dataPrevista,
      responsavel,
      ...(descricao ? { descricao } : {}),
    };
    this.ocupado.set(true);
    let recarregar = false;
    this.tarefaService.criarTarefa(novaTarefa, operador.nome).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => {
        this.ocupado.set(false);
        if (recarregar) this.carregar();
      }),
    ).subscribe({
      next: (salva) => {
        this.formularioAberto.set(false);
        this.tarefaEmEdicao.set(null);
        this.mensagem.set('Tarefa criada.');
        this.dataPainel.set(salva.dataPrevista.slice(0, 10));
        this.tarefas.set([salva]);
        recarregar = true;
      },
      error: () => {
        this.dataPainel.set(novaTarefa.dataPrevista);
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

  desativarTarefa(tarefa: TarefaAvulsa): void {
    if (this.ocupado() || this.precisaAtualizar() || !tarefa.ativo) return;
    this.limparFeedback();
    this.ocupado.set(true);
    this.tarefaService.alterarStatusTarefa(tarefa.id, false).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.ocupado.set(false)),
    ).subscribe({
      next: () => {
        this.tarefas.update((lista) => lista.filter((item) => item.id !== tarefa.id));
        this.mensagem.set('Tarefa desativada.');
      },
      error: () => this.falhaAoSalvar('Não foi possível desativar a tarefa. Atualize a lista antes de tentar novamente.'),
    });
  }

  private salvarEdicao(original: TarefaAvulsa, dados: EdicaoTarefaAvulsa): void {
    this.ocupado.set(true);
    let recarregar = false;
    this.tarefaService.editarTarefa(original.id, dados).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => {
        this.ocupado.set(false);
        if (recarregar) this.carregar();
      }),
    ).subscribe({
      next: (atualizada) => {
        this.formularioAberto.set(false);
        this.tarefaEmEdicao.set(null);
        this.dataPainel.set(dados.dataPrevista ?? this.dataPainel());
        this.tarefas.update((lista) => lista.map((item) => item.id === atualizada.id
          ? { ...item, ...atualizada, ativo: atualizada.ativo ?? true }
          : item));
        this.mensagem.set('Tarefa atualizada.');
        recarregar = true;
      },
      error: (erro: unknown) => {
        this.precisaAtualizar.set(true);
        const detalhe = erro instanceof HttpErrorResponse && erro.status === 400
          ? this.detalheErro(erro) || 'Tarefa concluída ou desativada não pode ser editada.'
          : 'Não foi possível confirmar a edição. Atualize a lista antes de tentar novamente.';
        this.erro.set(detalhe);
      },
    });
  }

  podeConcluir(tarefa: TarefaAvulsa): boolean {
    const nome = this.operador()?.nome;
    return !!nome && tarefa.ativo && !tarefa.concluida &&
      (tarefa.criadoPor === nome || tarefa.responsavel === nome);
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

  private falhaAoSalvar(mensagem = 'Não foi possível confirmar a alteração. Atualize a lista e confira se a operação foi aplicada antes de repetir.'): void {
    this.precisaAtualizar.set(true);
    this.erro.set(mensagem);
  }

  private detalheErro(erro: HttpErrorResponse): string {
    const corpo: unknown = erro.error;
    if (typeof corpo === 'string') return corpo;
    if (corpo && typeof corpo === 'object') {
      const detalhe = (corpo as { mensagem?: unknown; message?: unknown }).mensagem ??
        (corpo as { message?: unknown }).message;
      return typeof detalhe === 'string' ? detalhe : '';
    }
    return '';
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
