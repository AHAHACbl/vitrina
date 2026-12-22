import { z } from "zod";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function badRequest(message: string, details?: unknown): AppError {
  return new AppError(400, "BAD_REQUEST", message, details);
}

export function unauthorized(
  message = "Требуется авторизация. Войдите в аккаунт.",
): AppError {
  return new AppError(401, "UNAUTHORIZED", message);
}

export function forbidden(
  message = "Недостаточно прав для выполнения этого действия.",
): AppError {
  return new AppError(403, "FORBIDDEN", message);
}

export function notFound(message = "Запрашиваемый ресурс не найден."): AppError {
  return new AppError(404, "NOT_FOUND", message);
}

export function conflict(message: string, details?: unknown): AppError {
  return new AppError(409, "CONFLICT", message, details);
}

export function paymentRequired(message: string, details?: unknown): AppError {
  return new AppError(402, "PAYMENT_REQUIRED", message, details);
}

export interface FormattedValidationIssue {
  field: string;
  message: string;
  code: string;
}

function translateZodIssue(issue: z.ZodIssue): string {
  // Keep explicit Russian messages defined in schemas as-is
  if (/[а-яёА-ЯЁ]/.test(issue.message)) {
    return issue.message;
  }

  switch (issue.code) {
    case z.ZodIssueCode.invalid_type:
      if (issue.received === "undefined" || issue.received === "null") {
        return "Обязательное поле не заполнено";
      }
      return `Ожидается тип «${issue.expected}», получено «${issue.received}»`;
    case z.ZodIssueCode.invalid_string:
      if (issue.validation === "email") {
        return "Укажите корректный адрес электронной почты";
      }
      if (issue.validation === "url") {
        return "Укажите корректный URL";
      }
      if (issue.validation === "uuid") {
        return "Некорректный идентификатор UUID";
      }
      return "Некорректный формат строки";
    case z.ZodIssueCode.too_small:
      if (issue.type === "string") {
        return `Минимальная длина — ${issue.minimum} симв.`;
      }
      if (issue.type === "array") {
        return `Минимальное количество элементов — ${issue.minimum}`;
      }
      return `Значение должно быть не меньше ${issue.minimum}`;
    case z.ZodIssueCode.too_big:
      if (issue.type === "string") {
        return `Максимальная длина — ${issue.maximum} симв.`;
      }
      if (issue.type === "array") {
        return `Максимальное количество элементов — ${issue.maximum}`;
      }
      return `Значение должно быть не больше ${issue.maximum}`;
    case z.ZodIssueCode.invalid_enum_value:
      return `Недопустимое значение. Допустимо: ${issue.options.join(", ")}`;
    case z.ZodIssueCode.invalid_literal:
      return `Некорректное значение поля`;
    case z.ZodIssueCode.unrecognized_keys:
      return `Неизвестные поля: ${issue.keys.join(", ")}`;
    default:
      return issue.message || "Некорректное значение поля";
  }
}

export function formatZodError(error: z.ZodError): {
  message: string;
  issues: FormattedValidationIssue[];
} {
  const issues: FormattedValidationIssue[] = error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "_root",
    message: translateZodIssue(issue),
    code: issue.code,
  }));

  const first = issues[0];
  const message = first
    ? first.field !== "_root"
      ? `Ошибка валидации поля «${first.field}»: ${first.message}`
      : `Ошибка валидации: ${first.message}`
    : "Ошибка валидации входных данных";

  return { message, issues };
}

/**
 * Validates and parses input against a Zod schema, throwing a 400 AppError
 * with clean Russian validation messages on failure.
 */
export function parseBody<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  input: unknown,
): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const formatted = formatZodError(result.error);
    throw new AppError(400, "VALIDATION_ERROR", formatted.message, {
      issues: formatted.issues,
    });
  }
  return result.data;
}
