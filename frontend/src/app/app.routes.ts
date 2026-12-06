import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'recipientes',
    loadComponent: () =>
      import('./recipientes/lista-recipientes/lista-recipientes')
        .then((m) => m.ListaRecipientes),
  },
  {
  path: 'recipientes/novo',
  loadComponent: () =>
    import('./recipientes/formulario-recipiente/formulario-recipiente')
      .then((m) => m.FormularioRecipiente),
},
{
  path: 'recipientes/:id/editar',
  loadComponent: () =>
    import('./recipientes/formulario-recipiente/formulario-recipiente')
      .then((m) => m.FormularioRecipiente),
},
];