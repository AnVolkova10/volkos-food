import type {
  ApiResponse,
  AppsScriptRequestOptions,
  DataIssue,
} from '@/types';
import { DEMO } from './mode';
import { readWriteKey } from './writeKey';

// Apps Script re-reads the whole sheet on each call; writes can take a while.
const REQUEST_TIMEOUT_MS = 30_000;

export async function requestAppsScript<TData, TPayload = unknown>({
  action,
  method = 'GET',
  payload,
  fallbackData,
}: AppsScriptRequestOptions<TData, TPayload>): Promise<ApiResponse<TData>> {
  // A visitor's device asks the prueba, in its own browser: nothing goes out.
  if (DEMO) return requestPrueba({ action, method, payload, fallbackData });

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

// The prueba's backend, the same code as the sheet's, loaded the first time it is needed (src/demo/browser.ts).
async function requestPrueba<TData, TPayload>({ action, method = 'GET', payload, fallbackData }: AppsScriptRequestOptions<TData, TPayload>): Promise<ApiResponse<TData>> {
  try {
    const { requestPrueba: request } = await import('@/demo/browser');
    return normalizeApiResponse(request(action, method === 'POST' ? 'POST' : 'GET', payload), fallbackData, action);
  } catch {
    return createErrorResponse({ action, fallbackData, code: 'prueba_unavailable', message: 'No pudimos abrir la prueba. Probá otra vez.' });
  }
}

// Whether the sheet takes this key. Always the real sheet, also from the prueba, where any key would read the copy.
export async function checkKey(key: string): Promise<'open' | 'wrong' | 'unreachable'> {
  const appsScriptUrl = getAppsScriptUrl();
  if (!appsScriptUrl) return 'unreachable';
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(buildRequestUrl(appsScriptUrl, 'getBootstrap', key), { signal: controller.signal });
    const parsed: unknown = JSON.parse(await response.text());
    if (isRecord(parsed) && parsed.ok === true) return 'open';
    const refused = isRecord(parsed) && normalizeDataIssues(parsed.errors).some(entry => entry.code === 'unauthorized');
    return refused ? 'wrong' : 'unreachable';
  } catch {
    return 'unreachable';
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
