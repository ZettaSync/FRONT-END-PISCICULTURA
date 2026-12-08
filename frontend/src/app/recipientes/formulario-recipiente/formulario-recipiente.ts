import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { CadastrosApiService } from '../../services/cadastros-api.service';

@Component({
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  selector: 'app-formulario-recipiente',
  styleUrl: './formulario-recipiente.scss',
  templateUrl: './formulario-recipiente.html',
})
export class FormularioRecipiente {
  private readonly servico = inject(CadastrosApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  readonly carregando = signal(false);
  readonly salvando = signal(false);
  readonly erro = signal('');
  readonly pronto = signal(false);
  readonly idEdicao = this.rota.snapshot.paramMap.get('id');
  readonly setoresDisponiveis = signal<string[]>([]);
  readonly especiesDisponiveis = signal<string[]>([]);

  readonly formulario = new FormGroup({
    nomeRecipiente: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    setor: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    especies: new FormControl<string[]>([], { nonNullable: true, validators: [Validators.required] }),
  });

  constructor() {
    this.carregar();
  }

  carregar(): void {
    if (this.carregando() || this.pronto()) return;
    this.erro.set('');
    this.carregando.set(true);
    forkJoin({
      recipientes: this.servico.listarRecipientes(),
      recipiente: this.idEdicao === null
        ? of(null)
        : this.servico.consultarRecipiente(Number(this.idEdicao)),
    }).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.carregando.set(false)),
    ).subscribe({
      next: ({ recipientes, recipiente }) => {
        const setores = recipientes.map(({ setor }) => setor?.trim()).filter((setor): setor is string => !!setor);
        const especies = recipientes.flatMap(({ especies: lista }) => lista ?? [])
          .map((especie) => especie.trim()).filter(Boolean);
        if (recipiente?.setor) setores.push(recipiente.setor.trim());
        if (recipiente) especies.push(...recipiente.especies);
        this.setoresDisponiveis.set([...new Set(setores)].sort((a, b) => a.localeCompare(b, 'pt-BR')));
        this.especiesDisponiveis.set([...new Set(especies)].sort((a, b) => a.localeCompare(b, 'pt-BR')));
        if (recipiente) {
          this.formulario.setValue({
            nomeRecipiente: recipiente.nomeRecipiente,
            setor: recipiente.setor ?? '',
            especies: [...recipiente.especies],
          });
        }
        this.pronto.set(true);
      },
      error: () => this.erro.set(this.idEdicao === null
        ? 'Não foi possível carregar setores e espécies dos recipientes. Tente novamente.'
        : 'Não foi possível carregar o recipiente, setores e espécies. Tente novamente.'),
    });
  }

  salvar(): void {
    if (!this.pronto() || this.salvando()) return;
    const { nomeRecipiente, setor, especies } = this.formulario.getRawValue();
    const nome = nomeRecipiente.trim();
    if (!nome) this.formulario.controls.nomeRecipiente.setValue('');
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
