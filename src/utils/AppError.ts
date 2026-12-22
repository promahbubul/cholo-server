// An error that carries an HTTP status code.
// Throw it anywhere (e.g. `throw new AppError(404, "User not found")`)
// and the global error handler turns it into a proper JSON response.
export class AppError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}
