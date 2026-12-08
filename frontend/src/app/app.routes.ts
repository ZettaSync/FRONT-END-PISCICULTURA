import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'rotina',
    loadComponent: () =>
      import('./rotina/rotina-semanal').then((m) => m.RotinaSemanal),
  },
  {
    path: 'checklist',
    loadComponent: () =>
      import('./semana/checklist-semanal/checklist-semanal')
        .then((m) => m.ChecklistSemanal),
  },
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
{
  path: 'tarefas',
  loadComponent: () =>
    import('./tarefas/painel-tarefas/painel-tarefas').then((m) => m.PainelTarefas),
},
{
  path: 'semana/observacoes',
  loadComponent: () =>
    import('./semana/observacoes-semana/observacoes-semana')
      .then((m) => m.ObservacoesSemana),
},
  {
    path: 'semana/historico',
    loadComponent: () => import('./semana/historico-semanal').then((m) => m.HistoricoSemanal),
  },
];
