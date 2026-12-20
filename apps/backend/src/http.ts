export interface ApiErrorPayload {
  code: string;
  message: string;
}

export interface ApiErrorBody {
  error: ApiErrorPayload;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: ApiErrorPayload };

export const errorBody = (code: string, message: string): ApiErrorBody => ({
  error: { code, message },
});

export const invalid = <T>(code: string, message: string): ParseResult<T> => ({
  ok: false,
  error: { code, message },
});

export const parseBodyObject = (body: unknown): ParseResult<Record<string, unknown>> => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return invalid('INVALID_BODY', 'Тело запроса должно быть объектом');
  }

  return { ok: true, value: body as Record<string, unknown> };
};

export const parseIdParam = (rawId: unknown): number | null => {
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) {
    return null;
  }

  return Number(rawId);
};
