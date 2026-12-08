import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { mockData } from '../mock-data';
import { RotinaService } from './rotina.service';

describe('RotinaService', () => {
  let service: RotinaService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(RotinaService);
  });

  it('fornece os cinco dias com a escala inicial definida no mock oficial', async () => {
    const rotinas = await firstValueFrom(service.listar());
    expect(rotinas.map(({ diaSemana }) => diaSemana)).toEqual(['SEG', 'TER', 'QUA', 'QUI', 'SEX']);
    expect(rotinas.map(({ atividades }) => atividades[0])).toEqual(
      mockData.rotinas.map(({ atividades }) => atividades[0]),
    );
    expect(rotinas.every(({ ativo }) => ativo)).toBe(true);
  });

  it('salva atividade/meta e status apenas no dia editado', async () => {
    const segunda = service.consultar().find(({ diaSemana }) => diaSemana === 'SEG')!;
    const antesTerca = service.consultar().find(({ diaSemana }) => diaSemana === 'TER')!;

    await firstValueFrom(service.salvar(segunda.id, {
      atividades: ['Limpar aquários', 'Meta: concluir todos os aquários'],
      ativo: false,
    }));

    const atualizadas = service.consultar();
    expect(atualizadas.find(({ id }) => id === segunda.id)).toMatchObject({
      atividades: ['Limpar aquários', 'Meta: concluir todos os aquários'],
      ativo: false,
    });
    expect(atualizadas.find(({ id }) => id === antesTerca.id)).toEqual(antesTerca);
  });

  it('remove entradas vazias no salvamento', async () => {
    const segunda = service.consultar()[0];
    const salva = await firstValueFrom(service.salvar(segunda.id, {
      atividades: ['Atividade atualizada', '   '],
      ativo: segunda.ativo,
    }));

    expect(salva.atividades).toEqual(['Atividade atualizada']);
  });
});
