import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_URL } from './api-config';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const sameApi = new URL(request.url, globalThis.location?.origin ?? 'http://localhost').origin === new URL(API_URL).origin;
  const publicRequest = request.url === `${API_URL}/auth/login` ||
    (request.url === `${API_URL}/usuarios` && request.method === 'POST');
  const token = sameApi && !publicRequest ? auth.tokenParaRequisicao() : null;
  const authenticatedRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authenticatedRequest).pipe(catchError((erro: unknown) => {
    if (sameApi && !publicRequest && (erro as { status?: number }).status === 401) {
      auth.expirar('Sua sessão expirou ou não é mais válida. Entre novamente.');
    }
    return throwError(() => erro);
  }));
};
