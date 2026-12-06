import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecipientesService } from '../../services/recipientes.service';
@Component({
  imports: [RouterLink , DatePipe],
  selector: 'app-lista-recipientes',
  styleUrl: './lista-recipientes.scss',
  templateUrl: './lista-recipientes.html',
})
export class ListaRecipientes {
  private readonly servico = inject(RecipientesService);
  readonly recipientes = this.servico.recipientes;

  alternarStatus(id: number): void {
    this.servico.alternarStatus(id);
  }
}