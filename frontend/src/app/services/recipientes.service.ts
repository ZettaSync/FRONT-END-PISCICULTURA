import { Injectable, effect, signal } from '@angular/core';
import type { AquarioTanque } from '../models/aquario-tanque.model';

@Injectable({ providedIn: 'root' })
export class RecipientesService {
 private readonly chave = 'piscicultura:recipientes';

readonly recipientes = signal<AquarioTanque[]>(this.carregar());
constructor() {
  effect(() => {
    const lista = this.recipientes();

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(this.chave, JSON.stringify(lista));
    }
  });
}

private carregar(): AquarioTanque[] {
  const iniciais: AquarioTanque[] = [
    {
      id: 1,
      nomeRecipiente: 'Tanque 01',
      setor: 'Engorda',
      especies: ['Tilápia'],
      ativo: true,
    },
  ];

  if (typeof window === 'undefined') {
    return iniciais;
  }

  try {
    const dados = window.localStorage.getItem(this.chave);
    if (dados !== null) {
      const lista = JSON.parse(dados);
      if (Array.isArray(lista)) {
        return lista;
      }
    }
  } catch {
    // Usa os dados iniciais se o armazenamento não puder ser lido.
  }

  return iniciais;
}
  cadastrar(nomeRecipiente: string, setor: string, especies: string[]): void {
  this.recipientes.update((lista) => [
    ...lista,
    {
      id: Math.max(0, ...lista.map((recipiente) => recipiente.id)) + 1,
      nomeRecipiente,
      setor,
      especies,
      ativo: true,
      historico: [
  {
    data: new Date().toISOString(),
    descricao: `Recipiente cadastrado no setor ${setor}.`,
  },
],
    },
  ]);
}

editar(id: number, nomeRecipiente: string, setor: string, especies: string[]): void {
  this.recipientes.update((lista) =>
    lista.map((recipiente) => {
      if (recipiente.id !== id) {
        return recipiente;
      }

      const descricao = recipiente.setor === setor
        ? 'Dados do recipiente editados.'
        : `Setor alterado de ${recipiente.setor || 'Sem setor'} para ${setor}.`;

      return this.registrarEvento(
        { ...recipiente, nomeRecipiente, setor, especies },
        descricao,
      );
    }),
  );
}

alternarStatus(id: number): void {
  this.recipientes.update((lista) =>
    lista.map((recipiente) =>
      recipiente.id === id
        ? this.registrarEvento(
            { ...recipiente, ativo: !recipiente.ativo },
            recipiente.ativo ? 'Recipiente desativado.' : 'Recipiente ativado.',
          )
        : recipiente,
    ),
  );
}

private registrarEvento(recipiente: AquarioTanque, descricao: string): AquarioTanque {
  return {
    ...recipiente,
    historico: [
      { data: new Date().toISOString(), descricao },
      ...(recipiente.historico ?? []),
    ],
  };
}
}