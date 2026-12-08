import { Component, DestroyRef, inject, signal } from '@angular/core';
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

  constructor() {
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
    if (this.ocupado() || this.erro()) return;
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
}
