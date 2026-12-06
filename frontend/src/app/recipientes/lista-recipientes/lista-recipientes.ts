import type { AquarioTanque } from '../../models/aquario-tanque.model';
import { Component } from '@angular/core';


@Component({
  imports: [],
  selector: 'app-lista-recipientes',
  styleUrl: './lista-recipientes.scss',
  templateUrl: './lista-recipientes.html',
})
export class ListaRecipientes {

readonly recipientes: AquarioTanque[] = [
  {
    id: 1,
    nomeRecipiente: 'Tanque 01',
    setor: 'Engorda',
    especies: ['Tilápia'],
    ativo: true,
  },

];
}
