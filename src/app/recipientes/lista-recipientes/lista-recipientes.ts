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

  readonly aviso = signal('');
  excluir(item: AquarioTanque) {
    if (
      this.ocupado() ||
      this.erro() ||
      !confirm(
        'Excluir “' +
          item.nomeRecipiente +
          '”? O histórico e os registros vinculados podem ser apagados definitivamente. Para preservá-los, use Desativar.',
      )
    )
      return;
    this.ocupado.set(true);
    this.aviso.set('');
    this.api
      .excluir(item.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.ocupado.set(false)),
      )
      .subscribe({
        next: () => {
          this.recipientes.update((lista) => lista.filter((r) => r.id !== item.id));
          this.aviso.set(item.nomeRecipiente + ' excluído com sucesso.');
        },
        error: (e) =>
          this.aviso.set(
            e.status === 409 || /vínculo|vinculad/i.test(e.error?.mensagem ?? '')
              ? item.nomeRecipiente +
                  ' possui vínculos. ' +
                  (item.ativo ? 'Use Desativar.' : 'O recipiente já está desativado.')
              : e.status === 0
                ? 'Falha de rede. Atualize a lista para verificar a exclusão.'
                : 'Não foi possível excluir. Atualize a lista.',
          ),
      });
  }
  constructor() {
    this.carregar();
  }

  carregar(): void {
    if (this.ocupado()) return;
    this.erro.set('');
    this.aviso.set('');
    this.ocupado.set(true);
    this.api
      .listarRecipientes()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.ocupado.set(false)),
      )
      .subscribe({
        next: (lista) => this.recipientes.set(lista),
        error: () => this.erro.set('Não foi possível carregar os recipientes.'),
      });
  }

  alternarStatus(recipiente: AquarioTanque): void {
    if (this.ocupado() || this.erro()) return;
    this.aviso.set('');
    this.ocupado.set(true);
    this.api
      .alterarStatus(recipiente.id, !recipiente.ativo)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.ocupado.set(false)),
      )
      .subscribe({
        next: (atualizado) =>
          this.recipientes.update((lista) =>
            lista.map((item) => (item.id === atualizado.id ? atualizado : item)),
          ),
        error: () =>
          this.erro.set(
            'Não foi possível confirmar o status. Atualize a lista antes de tentar novamente.',
          ),
      });
  }
}
