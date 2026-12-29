/**
 * SQL via sql.js — SQLite compiled to WebAssembly. The .wasm binary is inlined
 * into this page by esbuild (binary loader → base64), so `initSqlJs` never
 * fetches anything; we hand it the bytes directly.
 *
 * Each run gets a fresh in-memory database, so a snippet can create tables and
 * query them in one go, and nothing leaks between runs.
 */
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
import type { SqlJsResultSet, SqlJsStatic } from 'sql.js/dist/sql-wasm-browser.js';
import wasmBinary from 'sql.js/dist/sql-wasm-browser.wasm';
import type { Emit } from './console';
import { formatError } from './inspect';

const MAX_ROWS = 200;

let sqlPromise: Promise<SqlJsStatic> | null = null;

function loadEngine(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({ wasmBinary }).catch((err) => {
      sqlPromise = null; // allow a retry next run
      throw err;
    });
  }
  return sqlPromise;
}

function cell(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (value instanceof Uint8Array) {
    let hex = '';
    for (let i = 0; i < value.length && i < 32; i++) {
      hex += value[i].toString(16).padStart(2, '0');
    }
    return `x'${hex}${value.length > 32 ? '…' : ''}'`;
  }
  return String(value);
}

/** Render a result set as a plain-text table (the app shows text, not HTML). */
export function formatTable(columns: string[], rows: unknown[][]): string {
  const width = columns.length;
  if (width === 0) return '';

  const shown = rows.slice(0, MAX_ROWS);
  const grid: string[][] = [columns.map((c) => cell(c))];
  for (const row of shown) {
    const cells: string[] = [];
    for (let i = 0; i < width; i++) cells.push(cell(row[i]));
    grid.push(cells);
  }

  const widths: number[] = new Array<number>(width).fill(0);
  for (const row of grid) {
    for (let i = 0; i < width; i++) {
      widths[i] = Math.max(widths[i] ?? 0, (row[i] ?? '').length);
    }
  }

  const line = (row: string[]): string =>
    row.map((text, i) => text.padEnd(widths[i] ?? 0)).join(' | ').trimEnd();

  const out: string[] = [line(grid[0] ?? [])];
  out.push(widths.map((w) => '-'.repeat(w)).join('-+-'));
  for (let r = 1; r < grid.length; r++) out.push(line(grid[r] ?? []));

  const count = rows.length;
  if (count > MAX_ROWS) out.push(`… ${count - MAX_ROWS} more rows`);
  out.push(`(${count} row${count === 1 ? '' : 's'})`);
  return out.join('\n');
}

export async function runSql(source: string, emit: Emit): Promise<boolean> {
  let SQL: SqlJsStatic;
  try {
    SQL = await loadEngine();
  } catch (err) {
    emit('stderr', `Could not start the SQL engine: ${formatError(err)}`);
    return false;
  }

  const db = new SQL.Database();
  try {
    const results: SqlJsResultSet[] = db.exec(source);
    if (results.length === 0) {
      emit('result', 'OK');
      return true;
    }
    for (const result of results) {
      emit('result', formatTable(result.columns, result.values));
    }
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : formatError(err);
    emit('stderr', `SQL error: ${message}`);
    return false;
  } finally {
    try {
      db.close();
    } catch {
      /* ignore */
    }
  }
}
