import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormularioRecipiente } from './formulario-recipiente';

describe('FormularioRecipiente', () => {
  let component: FormularioRecipiente;
  let fixture: ComponentFixture<FormularioRecipiente>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormularioRecipiente],
    }).compileComponents();

    fixture = TestBed.createComponent(FormularioRecipiente);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
