import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

/** Context token to suppress console error logging for expected non-fatal probes (e.g., location lookup 404). */
export const SKIP_HTTP_ERROR_LOG = new HttpContextToken<boolean>(() => false);

export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && !request.context.get(SKIP_HTTP_ERROR_LOG)) {
        console.error('HTTP request failed', {
          status: error.status,
          url: error.url,
          message: error.message,
        });
      }

      return throwError(() => error);
    }),
  );
};
