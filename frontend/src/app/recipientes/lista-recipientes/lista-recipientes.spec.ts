import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../services/api-config';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListaRecipientes } from './lista-recipientes';

describe('ListaRecipientes', () => {
  let component: ListaRecipientes;
  let fixture: ComponentFixture<ListaRecipientes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaRecipientes],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaRecipientes);
    component = fixture.componentInstance;
    TestBed.inject(HttpTestingController).expectOne(API_URL + '/aquarios-tanques').flush([]);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
