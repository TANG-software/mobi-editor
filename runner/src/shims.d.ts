/** Minimal typings for the vendored, untyped runtimes we bundle. */

declare module 'skulpt' {
  /** Skulpt's global `Sk` object. Only the parts the runner touches. */
  const Sk: any;
  export default Sk;
}

declare module 'sql.js/dist/sql-wasm-browser.js' {
  export interface SqlJsStatement {
    bind(values?: unknown[]): boolean;
    step(): boolean;
    getAsObject(): Record<string, unknown>;
    free(): boolean;
  }
  export interface SqlJsResultSet {
    columns: string[];
    values: unknown[][];
  }
  export interface SqlJsDatabase {
    run(sql: string): SqlJsDatabase;
    exec(sql: string): SqlJsResultSet[];
    close(): void;
  }
  export interface SqlJsStatic {
    Database: new (data?: Uint8Array) => SqlJsDatabase;
  }
  export default function initSqlJs(config?: {
    wasmBinary?: Uint8Array;
    locateFile?: (file: string) => string;
  }): Promise<SqlJsStatic>;
}

declare module '*.wasm' {
  const binary: Uint8Array;
  export default binary;
}
