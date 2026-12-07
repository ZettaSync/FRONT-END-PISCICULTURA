import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ObservacoesSemanaService } from '../../services/observacoes-semana.service';
import { OperadorService } from '../../services/operador.service';
import { RecipientesService } from '../../services/recipientes.service';

@Component({
  selector: 'app-observacoes-semana',
  imports: [DatePipe],
  templateUrl: './observacoes-semana.html',
  styleUrl: './observacoes-semana.scss',
})
export class ObservacoesSemana {
  private readonly servico = inject(ObservacoesSemanaService);
  private readonly recipientesService = inject(RecipientesService);
  private readonly operadorService = inject(OperadorService);

  readonly inicioSemana = this.segundaFeira();
  readonly fimSemana = new Date(
    this.inicioSemana.getFullYear(),
    this.inicioSemana.getMonth(),
    this.inicioSemana.getDate() + 4,
    12,
  );

  private readonly chaveSemana = this.dataLocal(this.inicioSemana);

  readonly dados = computed(() => this.servico.consultar(this.chaveSemana));
  readonly responsaveisSelecionados = signal([...this.dados().responsaveis]);
  readonly feedback = signal('');

  private readonly operadores = toSignal(this.operadorService.listar(), {
    initialValue: [],
  });

  readonly operadoresAtivos = computed(() =>
    this.operadores().filter((operador) => operador.ativo),
  );

  readonly recipientes = computed(() =>
    this.recipientesService.recipientes().filter(
      (recipiente) =>
        recipiente.ativo || Object.hasOwn(this.dados().observacoes, recipiente.id),
    ),
  );

  selecionarResponsavel(nome: string, selecionado: boolean): void {
    this.responsaveisSelecionados.update((nomes) =>
      selecionado ? [...nomes, nome] : nomes.filter((item) => item !== nome),
    );
  }

  salvarResponsaveis(): void {
    this.servico.salvarResponsaveis(this.chaveSemana, this.responsaveisSelecionados());
    this.feedback.set('Responsáveis da semana atualizados.');
  }

  salvarObservacao(id: number, nome: string, texto: string): void {
    this.servico.salvarObservacao(this.chaveSemana, id, texto);
    this.feedback.set(`Observação atualizada para ${nome}.`);
  }

  private segundaFeira(): Date {
    const hoje = new Date();
    const diasDesdeSegunda = (hoje.getDay() + 6) % 7;
    return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - diasDesdeSegunda, 12);
  }

  private dataLocal(data: Date): string {
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${data.getFullYear()}-${mes}-${dia}`;
  }
}