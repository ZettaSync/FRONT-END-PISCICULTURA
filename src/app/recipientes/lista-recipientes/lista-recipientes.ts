import { Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import type { AquarioTanque } from '../../models/aquario-tanque.model';
import { CadastrosApiService } from '../../services/cadastros-api.service';

@Component({
  imports: [RouterLink],
  selector: 'app-lista-recipientes',
  styleUrl: './lista-recipientes.scss',
  templateUrl: './lista-recipientes.html',
})
export class ListaRecipientes {
  private readonly api = inject(CadastrosApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly recipientes = signal<AquarioTanque[]>([]);
  readonly ocupado = signal(false);
  readonly erro = signal('');
  readonly recipienteExcluindoId = signal<number | null>(null);
  readonly erroExclusao = signal('');
  readonly exclusaoBloqueada = signal(false);
  private temporizadorAlerta: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.cancelarTemporizadorAlerta());
    this.carregar();
  }

  carregar(): void {
    if (this.ocupado()) return;
    this.erro.set('');
    this.ocupado.set(true);
    this.api.listarRecipientes().pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.ocupado.set(false)),
    ).subscribe({
      next: (lista) => this.recipientes.set(lista),
      error: () => this.erro.set('Não foi possível carregar os recipientes.'),
    });
  }

  alternarStatus(recipiente: AquarioTanque): void {
    if (this.ocupado() || this.erro() || this.recipienteExcluindoId() !== null) return;
    this.dispensarAlerta();
    this.ocupado.set(true);
    this.api.alterarStatus(recipiente.id, !recipiente.ativo).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.ocupado.set(false)),
    ).subscribe({
      next: (atualizado) => this.recipientes.update(
        (lista) => lista.map((item) => item.id === atualizado.id ? atualizado : item),
      ),
      error: () => this.erro.set('Não foi possível confirmar o status. Atualize a lista antes de tentar novamente.'),
    });
  }

  excluirRecipiente(recipiente: AquarioTanque): void {
    if (this.ocupado() || this.erro() || this.recipienteExcluindoId() !== null) return;
    const confirmado = window.confirm(`Excluir permanentemente ${recipiente.nomeRecipiente}? Esta ação não pode ser desfeita.`);
    if (!confirmado) return;

    this.dispensarAlerta();
    this.recipienteExcluindoId.set(recipiente.id);
    this.api.excluirRecipiente(recipiente.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.recipienteExcluindoId.set(null)),
    ).subscribe({
      next: () => this.recipientes.update((lista) => lista.filter((item) => item.id !== recipiente.id)),
      error: (erro: HttpErrorResponse) => {
        this.exclusaoBloqueada.set(erro.status === 409);
        const mensagemApi = erro.error && typeof erro.error.mensagem === 'string'
          ? erro.error.mensagem
          : '';
        const mensagem = mensagemApi || (erro.status === 404
            ? 'Este recipiente não foi encontrado. Atualize a lista para conferir os dados.'
            : erro.status === 409
              ? 'O aquário/tanque não pode ser excluído porque possui vínculos operacionais.'
              : 'Não foi possível excluir o recipiente. Os dados da lista foram mantidos.');
        this.erroExclusao.set(mensagem);
        if (erro.status === 409) this.iniciarTemporizadorAlerta();
      },
    });
  }

  dispensarAlerta(): void {
    this.cancelarTemporizadorAlerta();
    this.erroExclusao.set('');
    this.exclusaoBloqueada.set(false);
  }

  private iniciarTemporizadorAlerta(): void {
    this.cancelarTemporizadorAlerta();
    this.temporizadorAlerta = setTimeout(() => this.dispensarAlerta(), 3000);
  }

  private cancelarTemporizadorAlerta(): void {
    if (this.temporizadorAlerta !== null) clearTimeout(this.temporizadorAlerta);
    this.temporizadorAlerta = null;
  }
}
