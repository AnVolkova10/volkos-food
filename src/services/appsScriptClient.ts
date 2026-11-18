import type {
  ApiResponse,
  AppsScriptRequestOptions,
  DataIssue,
} from '@/types';
import { readWriteKey } from './writeKey';

// Apps Script re-reads the whole sheet on each call; writes can take a while.
const REQUEST_TIMEOUT_MS = 30_000;

export async function requestAppsScript<TData, TPayload = unknown>({
  action,
  method = 'GET',
  payload,
  fallbackData,
}: AppsScriptRequestOptions<TData, TPayload>): Promise<ApiResponse<TData>> {
  const appsScriptUrl = getAppsScriptUrl();

  if (!appsScriptUrl) {
    return createErrorResponse({
      action,
      fallbackData,
      code: 'missing_apps_script_url',
      message: 'Falta configurar VITE_APPS_SCRIPT_URL.',
    });
  }

  let requestUrl: string;

  try {
    requestUrl = buildRequestUrl(appsScriptUrl, action, method === 'GET' ? readWriteKey() : '');
  } catch {
    return createErrorResponse({
      action,
      fallbackData,
      code: 'invalid_apps_script_url',
      message: 'VITE_APPS_SCRIPT_URL no es una URL válida.',
    });
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(requestUrl, {
      method,
      body:
        method === 'POST'
          ? JSON.stringify(withWriteKey({ action, payload: payload ?? {} }))
          : undefined,
      headers:
        method === 'POST'
          ? { 'Content-Type': 'text/plain;charset=utf-8' }
          : undefined,
      signal: controller.signal,
    });

    const responseText = await response.text();

    if (!response.ok) {
      return createErrorResponse({
        action,
        fallbackData,
        code: 'http_error',
        message: `Apps Script respondió con estado ${response.status}.`,
      });
    }

    let parsedResponse: unknown;

    try {
      parsedResponse = responseText ? JSON.parse(responseText) : null;
    } catch {
      return createErrorResponse({
        action,
        fallbackData,
        code: 'invalid_json',
        message: 'Apps Script respondió con JSON inválido.',
      });
    }

    return normalizeApiResponse(parsedResponse, fallbackData, action);
  } catch (error) {
    const isTimeout = error instanceof DOMException && error.name === 'AbortError';

    return createErrorResponse({
      action,
      fallbackData,
      code: isTimeout ? 'request_timeout' : 'network_error',
      message: isTimeout
        ? 'La llamada a Apps Script tardó demasiado.'
        : 'No se pudo conectar con Apps Script.',
    });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function getAppsScriptUrl() {
  const configuredUrl = import.meta.env.VITE_APPS_SCRIPT_URL;
  return typeof configuredUrl === 'string' ? configuredUrl.trim() : '';
}

// A read carries the device's key in the address; a save carries it in its body.
function buildRequestUrl(appsScriptUrl: string, action: string, key: string) {
  const url = new URL(appsScriptUrl);
  url.searchParams.set('action', action);
  if (key) url.searchParams.set('key', key);
  return url.toString();
}

function normalizeApiResponse<TData>(
  response: unknown,
  fallbackData: TData,
  action: string,
): ApiResponse<TData> {
  if (!isRecord(response) || typeof response.ok !== 'boolean') {
    return createErrorResponse({
      action,
      fallbackData,
      code: 'invalid_response',
      message: 'Apps Script respondió con un shape inválido.',
    });
  }

  return {
    ok: response.ok,
    // A refusal answers data: null; the fallback keeps callers from reading fields of null.
    data: isRecord(response.data) ? (response.data as TData) : fallbackData,
    errors: normalizeDataIssues(response.errors),
    meta: {
      ...(isRecord(response.meta) ? response.meta : {}),
      action,
    },
  };
}

function normalizeDataIssues(value: unknown): DataIssue[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isDataIssue);
}

function isDataIssue(value: unknown): value is DataIssue {
  return (
    isRecord(value) &&
    (value.severity === 'error' || value.severity === 'warning') &&
    typeof value.code === 'string' &&
    typeof value.message === 'string'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function createErrorResponse<TData>({
  action,
  fallbackData,
  code,
  message,
}: {
  action: string;
  fallbackData: TData;
  code: string;
  message: string;
}): ApiResponse<TData> {
  return {
    ok: false,
    data: fallbackData,
    errors: [
      {
        severity: 'error',
        code,
        message,
      },
    ],
    meta: {
      action,
      timestamp: new Date().toISOString(),
    },
  };
}

// Saves carry the device's key when there is one; without it the body stays as before.
function withWriteKey<TBody extends object>(body: TBody) {
  const key = readWriteKey();
  return key ? { ...body, key } : body;
}
