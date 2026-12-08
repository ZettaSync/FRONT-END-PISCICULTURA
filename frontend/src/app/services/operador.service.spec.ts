import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { OperadorService } from './operador.service';

describe('OperadorService', () => {
  let service: OperadorService;

  beforeEach(() => {
    localStorage.removeItem('piscicultura:operador-ativo');
    TestBed.configureTestingModule({});
    service = TestBed.inject(OperadorService);
  });

  it('should load the documented operator and select a newly registered operator', async () => {
    expect(await firstValueFrom(service.listar())).toEqual([
      { id: 1, nome: 'Débora', ativo: true },
    ]);
    expect(await firstValueFrom(service.consultarSelecionado())).toBeNull();

    const operator = await firstValueFrom(
      service.cadastrar({ nome: ' Ana ' }),
    );
    expect(operator).toEqual({ id: 2, nome: 'Ana', ativo: true });

    await firstValueFrom(service.selecionar(operator.id));

    expect(await firstValueFrom(service.listar())).toEqual([
      { id: 1, nome: 'Débora', ativo: true },
      operator,
    ]);
    expect(await firstValueFrom(service.consultarSelecionado())).toEqual(
      operator,
    );
  });
  it('should restore the operator after restarting the service', async () => {
    await firstValueFrom(service.selecionar(1));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const reiniciado = TestBed.inject(OperadorService);

    expect(await firstValueFrom(reiniciado.consultarSelecionado())).toEqual(
      { id: 1, nome: 'Débora', ativo: true },
    );
  });
});
