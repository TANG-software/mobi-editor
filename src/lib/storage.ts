/** Tiny JSON-file persistence — no extra dependency, survives app restarts. */
import { Directory, File, Paths } from 'expo-file-system';

const CONFIG_DIR = 'config';

function configFile(name: string): File {
  const dir = new Directory(Paths.document, CONFIG_DIR);
  if (!dir.exists) {
    try {
      dir.create({ intermediates: true, idempotent: true });
    } catch {
      /* ignore */
    }
  }
  return new File(dir, name);
}

export function loadJson<T>(name: string, fallback: T): T {
  try {
    const file = configFile(name);
    if (!file.exists) return fallback;
    const raw = file.textSync();
    if (!raw.trim()) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as object) } as T;
  } catch {
    return fallback;
  }
}

export function saveJson(name: string, value: unknown): void {
  try {
    const file = configFile(name);
    if (!file.exists) file.create({ intermediates: true });
    file.writeSync(JSON.stringify(value, null, 2));
  } catch {
    /* persistence is best-effort */
  }
}
