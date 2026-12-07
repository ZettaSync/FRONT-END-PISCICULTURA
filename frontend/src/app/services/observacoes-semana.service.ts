import { Injectable, signal } from '@angular/core';

interface DadosSemana {
  responsaveis: string[];
  observacoes: Record<number, string>;
}

@Injectable({ providedIn: 'root' })
export class ObservacoesSemanaService {
  private readonly semanas = signal<Record<string, DadosSemana>>({});

  consultar(inicioSemana: string): DadosSemana {
    return this.semanas()[inicioSemana] ?? {
      responsaveis: [],
      observacoes: {},
    };
  }

  salvarResponsaveis(inicioSemana: string, responsaveis: string[]): void {
    const semana = this.consultar(inicioSemana);

    this.semanas.update((semanas) => ({
      ...semanas,
      [inicioSemana]: { ...semana, responsaveis: [...responsaveis] },
    }));
  }

  salvarObservacao(inicioSemana: string, recipienteId: number, texto: string): void {
    const semana = this.consultar(inicioSemana);

    this.semanas.update((semanas) => ({
      ...semanas,
      [inicioSemana]: {
        ...semana,
        observacoes: {
          ...semana.observacoes,
          [recipienteId]: texto.trim(),
        },
      },
    }));
  }
}