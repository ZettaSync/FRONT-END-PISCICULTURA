import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { CadastrosApiService } from '../../services/cadastros-api.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { mockData } from '../../mock-data';

@Component({
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  selector: 'app-formulario-recipiente',
  styleUrl: './formulario-recipiente.scss',
  templateUrl: './formulario-recipiente.html',
})
export class FormularioRecipiente {
  private readonly servico = inject(CadastrosApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly carregando = signal(false);
  readonly salvando = signal(false);
  readonly erro = signal('');
  readonly pronto = signal(false);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  readonly idEdicao = this.rota.snapshot.paramMap.get('id');
  readonly setoresDisponiveis = signal([...mockData.setores]);
  readonly especiesDisponiveis = signal([...mockData.especies]);

  readonly formulario = new FormGroup({
    nomeRecipiente: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    setor: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    especies: new FormControl<string[]>([], {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  constructor() {
    this.carregar();
  }

  carregar(): void {
    if (this.carregando() || this.pronto()) return;
    if (this.idEdicao === null) {
      this.pronto.set(true);
      return;
    }
    this.erro.set('');
    this.carregando.set(true);
    this.servico.consultarRecipiente(Number(this.idEdicao)).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: (recipiente) => {
        const setor = recipiente.setor ?? '';
        this.setoresDisponiveis.update((opcoes) => [...new Set([...opcoes, ...(setor ? [setor] : [])])]);
        this.especiesDisponiveis.update((opcoes) => [...new Set([...opcoes, ...recipiente.especies])]);
        this.formulario.setValue({ nomeRecipiente: recipiente.nomeRecipiente, setor, especies: [...recipiente.especies] });
        this.pronto.set(true);
      },
      error: () => this.erro.set('Não foi possível carregar o recipiente. Tente novamente.'),
    });
  }

  salvar(): void {
    if (!this.pronto() || this.salvando()) return;
    const { nomeRecipiente, setor, especies } = this.formulario.getRawValue();
    const nome = nomeRecipiente.trim();

    if (!nome) {
      this.formulario.controls.nomeRecipiente.setValue('');
    }

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.erro.set('');
    this.salvando.set(true);
    this.servico.salvarRecipiente(this.idEdicao === null ? null : Number(this.idEdicao), {
      nomeRecipiente: nome, setor, especies,
    }).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.salvando.set(false)),
    ).subscribe({
      next: () => void this.router.navigate(['/recipientes']),
      error: () => this.erro.set('Não foi possível confirmar o salvamento. Seus dados continuam na tela. Confira a lista antes de repetir um cadastro.'),
    });
  }
}
