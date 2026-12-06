import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'recipientes',
    loadComponent: () =>
      import('./recipientes/lista-recipientes/lista-recipientes')
        .then((m) => m.ListaRecipientes),
  },
];