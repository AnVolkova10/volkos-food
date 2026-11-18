// The key that lets this device read and save, when the backend asks for one (script property WRITE_KEY).
// It lives only on the device. The names are from when it only guarded saves; devices already hold it under them.
const STORAGE_KEY = 'volkos-food:write-key';

export function readWriteKey() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveWriteKey(key: string) {
  try {
    const trimmed = key.trim();
    if (trimmed) localStorage.setItem(STORAGE_KEY, trimmed);
    else localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
