export type ValidationErrorDetails = Record<string, string[] | undefined>;

export interface BackendErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: ValidationErrorDetails;
  };
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ValidationErrorDetails;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ValidationErrorDetails
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
