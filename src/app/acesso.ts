import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { OperadorApiService } from './services/operador-api.service';

@Component({
  selector: 'app-acesso',
  imports: [ReactiveFormsModule],
  template: ` <form [formGroup]="form" (ngSubmit)="enviar()">
    <small>LABORATÓRIO DE PISCICULTURA</small>
    <h1>{{ cadastro() ? 'Cadastrar operador' : 'Entrar' }}</h1>
    @if (!api.pendente()) {
      <label>Nome<input formControlName="nome" autocomplete="username" required /></label>
      @if (cadastro()) {
        <label
          >Cargo<input formControlName="cargo" autocomplete="organization-title" required
        /></label>
      }
      <label
        >Senha da equipe<input
          type="password"
          formControlName="senhaEquipe"
          autocomplete="current-password"
          required
      /></label>
    }
    @if (api.aviso()) {
      <p role="alert">{{ api.aviso() }}</p>
    }
    @if (api.ocupado()) {
      <span role="status">Aguarde…</span>
    }
    <button [disabled]="api.ocupado()">
      {{ api.pendente() ? 'Consultar sessão novamente' : cadastro() ? 'Cadastrar' : 'Entrar' }}
    </button>
    <button type="button" class="alternar" [disabled]="api.ocupado()" (click)="alternar()">
      {{
        api.pendente() ? 'Voltar ao login' : cadastro() ? 'Já tenho cadastro' : 'Cadastrar operador'
      }}
    </button>
  </form>`,
  styles: `
    form {
      display: grid;
      gap: 16px;
      max-width: 24rem;
      margin: 4vh auto;
      background: white;
      padding: clamp(16px, 5vw, 32px);
      border: 1px solid #cbdedb;
      border-radius: 20px;
      color: #123e39;
      box-shadow: 0 12px 36px #1349410d;
    }
    small {
      letter-spacing: 0.08em;
      font-weight: 700;
    }
    h1,
    p {
      margin: 0;
    }
    label {
      display: grid;
      gap: 6px;
      font-weight: 600;
      min-width: 0;
    }
    input,
    button {
      font: inherit;
      min-height: 46px;
      border-radius: 10px;
      box-sizing: border-box;
    }
    input {
      width: 100%;
      min-width: 0;
      border: 1px solid #678380;
      padding: 10px;
      font-size: 16px;
    }
    button {
      background: #006658;
      color: white;
      border: 0;
      cursor: pointer;
      font-weight: 600;
    }
    .alternar {
      background: #e6f4f1;
      color: #12483e;
    }
    p {
      color: #802b17;
    }
    :focus-visible {
      outline: 3px solid #1464ac;
      outline-offset: 2px;
    }
  `,
})
export class Acesso {
  readonly api = inject(OperadorApiService);
  readonly cadastro = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({ nome: '', cargo: '', senhaEquipe: '' });
  alternar() {
    if (this.api.pendente()) {
      this.api.encerrar('');
      return;
    }
    this.cadastro.update((v) => !v);
    this.form.controls.senhaEquipe.reset();
    this.api.aviso.set('');
  }
  enviar() {
    if (this.api.pendente()) {
      this.api.consultar();
      return;
    }
    const dados = this.form.getRawValue();
    const nome = dados.nome.trim(),
      cargo = dados.cargo.trim();
    const criando = this.cadastro();
    if (!nome || !dados.senhaEquipe.trim() || (criando && !cargo)) {
      this.api.aviso.set('Preencha todos os campos.');
      return;
    }
    this.api.enviar(nome, dados.senhaEquipe, criando ? cargo : undefined)?.subscribe({
      next: () => {
        if (criando) {
          this.alternar();
          this.api.aviso.set('Cadastro concluído. Entre com a senha da equipe.');
        }
      },
      error: (e) => {
        const msg = String(e.error?.mensagem ?? '');
        this.api.aviso.set(
          e.status === 0
            ? 'Falha de conexão. Verifique a rede e tente novamente.'
            : e.status === 409 || /já existe|duplicado/i.test(msg)
              ? 'Este nome já está cadastrado.'
              : /senha/i.test(msg)
                ? 'Senha da equipe incorreta.'
                : e.status === 401
                  ? 'Nome ou senha incorretos, ou operador inativo.'
                  : 'Não foi possível concluir. Tente novamente.',
        );
      },
    });
  }
}
