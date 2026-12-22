let inFlightRefreshPromise: Promise<boolean> | null = null;

/**
 * Returns the base URL of @vitrina/api.
 * Uses API_INTERNAL_URL on the server (for Docker/SSR) and NEXT_PUBLIC_API_URL in the browser.
 */
export function getApiBaseUrl(): string {
  const raw =
    typeof window === "undefined"
      ? process.env.API_INTERNAL_URL ||
        process.env.NEXT_PUBLIC_API_URL ||
        "http://localhost:4000"
      : process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  if (
    typeof window !== "undefined" &&
    window.location.hostname === "127.0.0.1" &&
    raw === "http://localhost:4000"
  )
    return "http://127.0.0.1:4000";
  return raw.replace(/\/+$/, "");
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Credentials are held by HttpOnly cookies. Clear persisted tokens from older clients.
export function clearAuthTokens() {
  try {
    localStorage.removeItem("vitrina_access_token");
    localStorage.removeItem("vitrina_refresh_token");
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
}

function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    if (new URL(path).origin !== new URL(getApiBaseUrl()).origin)
      throw new Error("Недопустимый адрес API");
    return path;
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let code = "API_ERROR";
  let message =
    response.status >= 500
      ? "Внутренняя ошибка сервера. Попробуйте повторить запрос позже."
      : `Ошибка запроса (${response.status}).`;
  let details: unknown = undefined;

  const contentType = response.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const payload = (await response.json()) as Record<string, unknown>;
      if (typeof payload.error === "string" && payload.error.trim()) {
        message = payload.error;
      } else if (
        typeof payload.message === "string" &&
        payload.message.trim()
      ) {
        message = payload.message;
      }
      if (typeof payload.code === "string" && payload.code.trim()) {
        code = payload.code;
      }
      if (payload.details !== undefined) {
        details = payload.details;
      }
    } else {
      const text = await response.text();
      if (text.trim()) {
        message = text.trim().slice(0, 300);
      }
    }
  } catch {
    // Keep default message
  }

  return new ApiError(response.status, code, message, details);
}

async function attemptSessionRefresh(): Promise<boolean> {
  if (typeof window === "undefined") {
    return false;
  }

  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  inFlightRefreshPromise = (async () => {
    try {
      const response = await fetch(resolveApiUrl("/api/auth/refresh"), {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: "{}",
      });

      if (!response.ok) {
        clearAuthTokens();
        return false;
      }

      return true;
    } catch {
      return false;
    } finally {
      inFlightRefreshPromise = null;
    }
  })();

  return inFlightRefreshPromise;
}

export type ApiRequestOptions = RequestInit & {
  skipAuthRefresh?: boolean;
};

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    skipAuthRefresh = false,
    headers: rawHeaders,
    ...restOptions
  } = options;

  const buildHeaders = (): Headers => {
    const headers = new Headers(rawHeaders);
    const isFormData =
      typeof FormData !== "undefined" && restOptions.body instanceof FormData;

    if (
      restOptions.body !== undefined &&
      !isFormData &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }

    return headers;
  };

  const url = resolveApiUrl(path);

  const execute = async (): Promise<Response> => {
    try {
      return await fetch(url, {
        ...restOptions,
        credentials: "include",
        headers: buildHeaders(),
      });
    } catch (err) {
      throw new ApiError(
        0,
        "NETWORK_ERROR",
        "Не удалось подключиться к серверу Витрина API. Проверьте соединение.",
        err,
      );
    }
  };

  let response = await execute();

  const isAuthBypassPath =
    path.includes("/api/auth/refresh") ||
    path.includes("/api/auth/login") ||
    path.includes("/api/auth/register");

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !isAuthBypassPath &&
    typeof window !== "undefined"
  ) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      response = await execute();
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

export function apiGet<T>(
  path: string,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "GET" });
}

export function apiPost<T>(
  path: string,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    method: "POST",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function apiPut<T>(
  path: string,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    method: "PUT",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function apiPatch<T>(
  path: string,
  body?: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    method: "PATCH",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function apiDelete<T>(
  path: string,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "DELETE" });
}

export function apiUpload<T>(
  path: string,
  formData: FormData,
  options?: ApiRequestOptions,
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    method: "POST",
    body: formData,
  });
}
