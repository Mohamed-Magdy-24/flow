export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields?: {[key: string]: string},
  ) {
    super(code);
  }
}
