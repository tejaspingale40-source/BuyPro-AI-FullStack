import { HttpErrorResponse } from '@angular/common/http';

export function getApiErrorMessage(error: HttpErrorResponse, action: string): string {
  if (error.status === 0) {
    return 'Could not reach the BuyPro API. Start it with npm.cmd run server and check the MySQL configuration.';
  }

  const responseBody: unknown = error.error;
  if (typeof responseBody === 'object' && responseBody !== null
    && 'message' in responseBody && typeof responseBody.message === 'string') {
    return responseBody.message;
  }

  return `${action} failed (HTTP ${error.status}). Please try again.`;
}
