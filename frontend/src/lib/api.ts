import type { ApiEnvelope, AuthTokens } from "@/types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "http://127.0.0.1:8000/api/v1";

const ACCESS_KEY = "bh_access_token";
const REFRESH_KEY = "bh_refresh_token";
const USER_KEY = "bh_user";

export class ApiError extends Error {
  status: number;
  errors?: unknown;

  constructor(message: string, status = 500, errors?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function setStoredTokens(tokens: AuthTokens): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_KEY, tokens.access);
  localStorage.setItem(REFRESH_KEY, tokens.refresh);
}

export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export function setStoredUserJson(userJson: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_KEY, userJson);
}

export function getStoredUserJson(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(USER_KEY);
}

let refreshPromise: Promise<string | null> | null = null;

async function tryRefreshAccessToken(): Promise<string | null> {
  const refresh = getStoredRefreshToken();
  if (!refresh) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh }),
        });
        if (!res.ok) {
          clearStoredAuth();
          return null;
        }
        const json = (await res.json()) as ApiEnvelope<AuthTokens>;
        if (json.success && json.data?.access) {
          setStoredTokens(json.data);
          return json.data.access;
        }
        clearStoredAuth();
        return null;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
  retryOn401?: boolean;
}

export async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const { method = "GET", body, auth = true, retryOn401 = true } = options;
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const token = getStoredAccessToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "Không thể kết nối đến máy chủ Backend. Vui lòng thử lại sau.",
      0
    );
  }

  if (response.status === 401 && auth && retryOn401 && getStoredRefreshToken()) {
    const newAccess = await tryRefreshAccessToken();
    if (newAccess) {
      return apiRequest<T>(endpoint, { method, body, auth, retryOn401: false });
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("bh:auth-expired"));
    }
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    const msg =
      payload?.message ||
      (response.status === 401
        ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
        : response.status === 403
          ? "Bạn không có quyền thực hiện thao tác này."
          : `Yêu cầu thất bại (HTTP ${response.status}).`);
    throw new ApiError(msg, response.status, payload?.errors);
  }

  return payload;
}

export async function apiUploadForm<T>(
  endpoint: string,
  formData: FormData,
  auth = true,
  retryOn401 = true
): Promise<ApiEnvelope<T>> {
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (auth) {
    const token = getStoredAccessToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: formData,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Không thể kết nối đến máy chủ Backend.", 0);
  }

  if (response.status === 401 && auth && retryOn401 && getStoredRefreshToken()) {
    const newAccess = await tryRefreshAccessToken();
    if (newAccess) {
      return apiUploadForm<T>(endpoint, formData, auth, false);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("bh:auth-expired"));
    }
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    throw new ApiError(
      payload?.message || `Tải tệp thất bại (HTTP ${response.status}).`,
      response.status,
      payload?.errors
    );
  }
  return payload;
}

export async function apiDownloadFile(
  endpoint: string,
  fallbackFilename: string,
  auth = true,
  retryOn401 = true
): Promise<void> {
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const headers: Record<string, string> = {};
  if (auth) {
    const token = getStoredAccessToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, { method: "GET", headers, cache: "no-store" });
  } catch {
    throw new ApiError("Không thể kết nối đến máy chủ Backend.", 0);
  }

  if (response.status === 401 && auth && retryOn401 && getStoredRefreshToken()) {
    const newAccess = await tryRefreshAccessToken();
    if (newAccess) {
      return apiDownloadFile(endpoint, fallbackFilename, auth, false);
    }
  }

  if (!response.ok) {
    throw new ApiError(`Không thể tải file (HTTP ${response.status}).`, response.status);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}

export const api = {
  get: <T>(endpoint: string, auth = true) => apiRequest<T>(endpoint, { method: "GET", auth }),
  post: <T>(endpoint: string, body?: unknown, auth = true) =>
    apiRequest<T>(endpoint, { method: "POST", body, auth }),
  put: <T>(endpoint: string, body?: unknown, auth = true) =>
    apiRequest<T>(endpoint, { method: "PUT", body, auth }),
  patch: <T>(endpoint: string, body?: unknown, auth = true) =>
    apiRequest<T>(endpoint, { method: "PATCH", body, auth }),
  delete: <T>(endpoint: string, auth = true) => apiRequest<T>(endpoint, { method: "DELETE", auth }),
  postForm: <T>(endpoint: string, formData: FormData, auth = true) =>
    apiUploadForm<T>(endpoint, formData, auth),
  downloadFile: (endpoint: string, fallbackFilename: string, auth = true) =>
    apiDownloadFile(endpoint, fallbackFilename, auth),
};
