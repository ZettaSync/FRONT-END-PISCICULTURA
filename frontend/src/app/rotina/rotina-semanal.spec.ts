import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RotinaSemanal } from './rotina-semanal';
import { RotinaService } from '../services/rotina.service';

describe('RotinaSemanal', () => {
  let fixture: ComponentFixture<RotinaSemanal>;
  let component: RotinaSemanal;
  let service: RotinaService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RotinaSemanal] }).compileComponents();
    service = TestBed.inject(RotinaService);
    fixture = TestBed.createComponent(RotinaSemanal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('exibe a rotina inicial de segunda a sexta e suas áreas correspondentes', () => {
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(component.dias().map(({ diaSemana }) => diaSemana)).toEqual(['SEG', 'TER', 'QUA', 'QUI', 'SEX']);
    expect(texto).toContain('Segunda-feira');
    expect(texto).toContain('Aquários');
    expect(texto).toContain('Terça-feira');
    expect(texto).toContain('Plantas');
    expect(texto).toContain('Quarta-feira');
    expect(texto).toContain('Alvenaria');
    expect(texto).toContain('Quinta-feira');
    expect(texto).toContain('Caixas');
    expect(texto).toContain('Sexta-feira');
    expect(texto).toContain('Limpeza');
  });

  it('adiciona e edita atividades e metas do dia selecionado', () => {
    const segunda = component.dias()[0];
    const terca = component.dias()[1];
    const atividadesTerca = [...terca.atividades];
    const indice = component.atividadesDoDia(segunda.id).length;
    component.adicionarAtividade(segunda.id);
    component.atualizarAtividade(segunda.id, indice, 'Meta: limpar todos os aquários');
    component.salvar(segunda);
    fixture.detectChanges();

    expect(service.consultar().find(({ id }) => id === segunda.id)?.atividades).toContain(
      'Meta: limpar todos os aquários',
    );
    expect(service.consultar().find(({ id }) => id === terca.id)?.atividades).toEqual(atividadesTerca);
  });

  it('remove atividades e atualiza o estado exibido ao salvar', () => {
    const segunda = component.dias()[0];
    component.removerAtividade(segunda.id, 0);
    component.salvar(segunda);
    fixture.detectChanges();

    expect(service.consultar()[0].atividades).toEqual(segunda.atividades.slice(1));
    expect(fixture.nativeElement.textContent).toContain('Rotina de Segunda-feira salva.');
  });

  it('ativa e desativa a rotina sem alterar os demais dias', () => {
    const segunda = component.dias()[0];
    const terca = component.dias()[1];
    component.alternarAtivo(segunda, false);
    fixture.detectChanges();

    const atualizadas = service.consultar();
    expect(atualizadas[0].ativo).toBe(false);
    expect(atualizadas[1]).toEqual(terca);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Inativa');
  });
});
