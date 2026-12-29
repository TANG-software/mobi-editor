/**
 * Command-line parser for the terminal shell.
 *
 * Understands:
 *   - whitespace-separated words
 *   - single quotes `'...'` (fully literal)
 *   - double quotes `"..."` (literal, except `\"`, `\\`, `\$`, `` \` ``, `\<newline>`)
 *   - backslash escapes outside quotes (`\ `, `\>`, `\|`, `\<newline>` continuation)
 *   - output redirection `>` and `>>` (as separate words or glued: `>file`, `>>file`)
 *   - simple pipelines `a | b | c`
 *
 * Nothing here throws: a malformed line comes back as `error` so the shell can
 * print it as a plain error line.
 */

/** One lexed word plus whether any part of it came from a quote/escape. */
export interface Token {
  value: string;
  /** True when the word contained quotes or escapes (so `>` inside it is literal). */
  quoted: boolean;
}

export interface TokenizeResult {
  tokens: Token[];
  error?: string;
}

export interface Redirect {
  op: '>' | '>>';
  target: string;
}

/** One stage of a pipeline: an argv plus any redirections attached to it. */
export interface Stage {
  argv: string[];
  redirects: Redirect[];
}

export interface ParsedCommandLine {
  stages: Stage[];
  error?: string;
}

/** Lexes a line into words, keeping quote information. Never throws. */
export function tokenizeLine(input: string): TokenizeResult {
  const tokens: Token[] = [];
  let current = '';
  let inToken = false;
  let quoted = false;
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (quote === "'") {
      if (ch === "'") {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (quote === '"') {
      if (ch === '"') {
        quote = null;
        continue;
      }
      if (ch === '\\') {
        const next = input[i + 1];
        if (next !== undefined && '"\\$`'.includes(next)) {
          current += next;
          i++;
          continue;
        }
        if (next === '\n') {
          i++;
          continue;
        }
        current += ch;
        continue;
      }
      current += ch;
      continue;
    }

    if (ch === '\\') {
      const next = input[i + 1];
      if (next === '\n') {
        i++;
        continue;
      }
      if (next !== undefined) {
        current += next;
        i++;
        inToken = true;
        quoted = true;
        continue;
      }
      current += ch;
      inToken = true;
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      inToken = true;
      quoted = true;
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      if (inToken) {
        tokens.push({ value: current, quoted });
        current = '';
        inToken = false;
        quoted = false;
      }
      continue;
    }

    current += ch;
    inToken = true;
  }

  if (inToken) tokens.push({ value: current, quoted });

  if (quote !== null) {
    return {
      tokens,
      error: "unexpected EOF while looking for matching quote",
    };
  }
  return { tokens };
}

/** Lexes a line into plain word strings (quotes and escapes already applied). */
export function tokenize(input: string): string[] {
  return tokenizeLine(input).tokens.map((token) => token.value);
}

/** Splits a line into argv words. Lenient: an unterminated quote just ends. */
export function splitArgs(input: string): string[] {
  return tokenize(input);
}

/**
 * Parses a full command line into pipeline stages, pulling out redirections.
 * A redirect target is taken from the next word when it is not glued to the
 * operator (`> out.txt`), or from the rest of the same word (`>out.txt`).
 */
export function parseCommandLine(input: string): ParsedCommandLine {
  const lexed = tokenizeLine(input ?? '');
  if (lexed.error) return { stages: [], error: lexed.error };

  const stages: Stage[] = [];
  let argv: string[] = [];
  let redirects: Redirect[] = [];

  const flush = (): void => {
    stages.push({ argv, redirects });
    argv = [];
    redirects = [];
  };

  for (let i = 0; i < lexed.tokens.length; i++) {
    const token = lexed.tokens[i];

    if (!token.quoted && token.value === '|') {
      flush();
      continue;
    }

    if (!token.quoted && (token.value === '>' || token.value === '>>')) {
      const next = lexed.tokens[i + 1];
      if (!next) {
        return { stages: [], error: `syntax error near unexpected token \`${token.value}'` };
      }
      redirects.push({ op: token.value === '>>' ? '>>' : '>', target: next.value });
      i++;
      continue;
    }

    if (!token.quoted && (token.value.startsWith('>>') || token.value.startsWith('>'))) {
      const op: Redirect['op'] = token.value.startsWith('>>') ? '>>' : '>';
      const glued = token.value.slice(op.length);
      if (glued.length > 0) {
        redirects.push({ op, target: glued });
      } else {
        const next = lexed.tokens[i + 1];
        if (!next) {
          return { stages: [], error: `syntax error near unexpected token \`${op}'` };
        }
        redirects.push({ op, target: next.value });
        i++;
      }
      continue;
    }

    argv.push(token.value);
  }

  flush();

  // Drop stages that are completely empty (e.g. a leading or trailing `|`).
  const cleaned = stages.filter((stage) => stage.argv.length > 0 || stage.redirects.length > 0);
  return { stages: cleaned };
}

/** Convenience: the argv of the first stage (no pipes). */
export function parseArgv(input: string): string[] {
  const parsed = parseCommandLine(input);
  return parsed.stages.length > 0 ? parsed.stages[0].argv : [];
}
