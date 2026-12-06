import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListaRecipientes } from './lista-recipientes';

describe('ListaRecipientes', () => {
  let component: ListaRecipientes;
  let fixture: ComponentFixture<ListaRecipientes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaRecipientes],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaRecipientes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
