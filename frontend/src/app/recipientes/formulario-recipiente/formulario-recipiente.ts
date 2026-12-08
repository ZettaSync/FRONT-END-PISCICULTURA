import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { RecipientesService } from '../../services/recipientes.service';
import { mockData } from '../../mock-data';

@Component({
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  selector: 'app-formulario-recipiente',
  styleUrl: './formulario-recipiente.scss',
  templateUrl: './formulario-recipiente.html',
})
export class FormularioRecipiente {
  private readonly servico = inject(RecipientesService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  readonly idEdicao = this.rota.snapshot.paramMap.get('id');
  readonly setoresDisponiveis = mockData.setores;
  readonly especiesDisponiveis = mockData.especies;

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
    if (this.idEdicao === null) {
      return;
    }

    const recipiente = this.servico.recipientes().find(
      (item) => item.id === Number(this.idEdicao),
    );

    if (!recipiente) {
      void this.router.navigate(['/recipientes']);
      return;
    }

    this.formulario.setValue({
      nomeRecipiente: recipiente.nomeRecipiente,
      setor: recipiente.setor ?? '',
      especies: [...recipiente.especies],
    });
  }

  salvar(): void {
    const { nomeRecipiente, setor, especies } = this.formulario.getRawValue();
    const nome = nomeRecipiente.trim();

    if (!nome) {
      this.formulario.controls.nomeRecipiente.setValue('');
    }

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    if (this.idEdicao === null) {
      this.servico.cadastrar(nome, setor, especies);
    } else {
      this.servico.editar(Number(this.idEdicao), nome, setor, especies);
    }

    void this.router.navigate(['/recipientes']);
  }
}