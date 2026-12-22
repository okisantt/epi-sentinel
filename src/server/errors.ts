/** Erro esperado de regra de negócio: a mensagem pode ser mostrada para a pessoa. */
export class DomainError extends Error {
  constructor(
    message: string,
    readonly status = 422,
    readonly field?: string,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new DomainError(`${what} não encontrado.`, 404);
