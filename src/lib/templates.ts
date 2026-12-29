/**
 * Starter templates — one short, runnable "hello world" per first-class
 * language (see SUPPORTED_LANGUAGES in ./languages).
 *
 * Each file is a few lines and is meant to be created by the "new file" flow
 * and then run straight away: the python, javascript, typescript, react, html,
 * sql and shell templates all produce output (or a preview) with no edits.
 * The json, markdown and css templates are valid, self-contained files rather
 * than programs.
 */
import { SUPPORTED_LANGUAGES, languageById } from './languages';

export interface TemplateFile {
  /** Suggested file name, e.g. `main.py`. */
  name: string;
  /** Canonical language id, e.g. `python`. */
  languageId: string;
  /** File contents. */
  content: string;
}

const PYTHON = [
  '"""main.py — starter file. Press Run to see the output."""',
  '',
  '',
  'def greet(name):',
  '    return "Hello, " + name + "!"',
  '',
  '',
  'print(greet("Mobi Editor"))',
  '',
  'for i in range(1, 4):',
  '    print("Count:", i)',
  '',
].join('\n');

const JAVASCRIPT = [
  '// index.js — starter file. Press Run to see the output.',
  "const name = 'Mobi Editor';",
  '',
  'function greet(who) {',
  '  return "Hello, " + who + "!";',
  '}',
  '',
  'console.log(greet(name));',
  '',
  'for (let i = 1; i <= 3; i++) {',
  '  console.log("Count: " + i);',
  '}',
  '',
].join('\n');

const TYPESCRIPT = [
  '// index.ts — starter file. Press Run to see the output.',
  'interface Greeting {',
  '  name: string;',
  '  count: number;',
  '}',
  '',
  "const greeting: Greeting = { name: 'Mobi Editor', count: 3 };",
  '',
  'function greet({ name, count }: Greeting): string {',
  '  return "Hello, " + name + "! Count: " + count;',
  '}',
  '',
  'console.log(greet(greeting));',
  '',
].join('\n');

// JSX needs React in scope. The runner transforms this with sucrase and
// supplies React; if a build resolves modules instead, the import is a no-op.
const REACT = [
  '// App.tsx — React starter file. Press Run to see the output.',
  "import React from 'react';",
  '',
  'interface AppProps {',
  '  title?: string;',
  '}',
  '',
  'export default function App({ title = "Hello, Mobi Editor!" }: AppProps) {',
  '  return <h1>{title}</h1>;',
  '}',
  '',
  'console.log("Hello from App.tsx");',
  '',
].join('\n');

const HTML = [
  '<!DOCTYPE html>',
  '<html lang="en">',
  '  <head>',
  '    <meta charset="utf-8" />',
  '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
  '    <title>Mobi Editor</title>',
  '    <style>',
  '      body {',
  '        margin: 0;',
  '        padding: 24px;',
  '        font-family: system-ui, sans-serif;',
  '      }',
  '      h1 {',
  '        color: #3178c6;',
  '      }',
  '    </style>',
  '  </head>',
  '  <body>',
  '    <h1>Hello, Mobi Editor!</h1>',
  '    <p>Edit this file and press Run to see the preview update.</p>',
  '    <script>',
  '      console.log("Hello from index.html");',
  '    </script>',
  '  </body>',
  '</html>',
  '',
].join('\n');

const CSS = [
  '/* style.css — starter file. */',
  '',
  ':root {',
  '  --accent: #58a6ff;',
  '  --text: #1f2328;',
  '  --bg: #ffffff;',
  '}',
  '',
  'body {',
  '  margin: 0;',
  '  padding: 24px;',
  '  font-family: system-ui, sans-serif;',
  '  line-height: 1.5;',
  '  color: var(--text);',
  '  background: var(--bg);',
  '}',
  '',
  'h1 {',
  '  color: var(--accent);',
  '}',
  '',
].join('\n');

const SQL = [
  '-- schema.sql — starter file. Press Run to see the result.',
  'CREATE TABLE users (',
  '  id INTEGER PRIMARY KEY,',
  '  name TEXT NOT NULL,',
  '  active INTEGER NOT NULL DEFAULT 1',
  ');',
  '',
  "INSERT INTO users (name, active) VALUES ('Ada', 1), ('Grace', 1);",
  '',
  'SELECT id, name',
  'FROM users',
  'WHERE active = 1',
  'ORDER BY id;',
  '',
].join('\n');

const JSON_TEMPLATE = [
  '{',
  '  "name": "mobi-editor",',
  '  "version": "0.2.0",',
  '  "offline": true,',
  '  "languages": [',
  '    "python",',
  '    "javascript",',
  '    "typescript",',
  '    "react",',
  '    "html",',
  '    "css",',
  '    "sql",',
  '    "json",',
  '    "markdown",',
  '    "shell"',
  '  ]',
  '}',
  '',
].join('\n');

const MARKDOWN = [
  '# Mobi Editor',
  '',
  'A small offline code editor for Android.',
  '',
  '## Getting started',
  '',
  '1. Create a file from the **+** button.',
  '2. Pick a language.',
  '3. Press **Run** to see the output.',
  '',
  '## Example',
  '',
  '```python',
  'print("Hello, Mobi Editor!")',
  '```',
  '',
  '- [x] Snippets',
  '- [x] Starter templates',
  '- [ ] Your next project',
  '',
].join('\n');

const SHELL = [
  '#!/bin/sh',
  '# script.sh — starter file. Press Run to see the output.',
  'set -eu',
  '',
  'greet() {',
  '  echo "Hello, $1!"',
  '}',
  '',
  'greet "Mobi Editor"',
  '',
  'for i in 1 2 3; do',
  '  echo "Count: $i"',
  'done',
  '',
].join('\n');

/** Template contents keyed by canonical language id. */
export const TEMPLATE_CONTENT: Record<string, string> = {
  python: PYTHON,
  javascript: JAVASCRIPT,
  typescript: TYPESCRIPT,
  jsx: REACT,
  html: HTML,
  css: CSS,
  sql: SQL,
  json: JSON_TEMPLATE,
  markdown: MARKDOWN,
  shell: SHELL,
};

/**
 * Every starter file, in the same order as SUPPORTED_LANGUAGES.
 *
 * `name` comes from the language's `templateName` and `languageId` is its
 * canonical id, so the list can drive the "new file" sheet directly.
 */
export const TEMPLATE_FILES: TemplateFile[] = SUPPORTED_LANGUAGES.map((lang) => ({
  name: lang.templateName,
  languageId: lang.id,
  content: TEMPLATE_CONTENT[lang.id] ?? '',
}));

/**
 * Starter file contents for a language.
 *
 * Accepts any id `languageById` understands — a canonical id (`python`,
 * `jsx`), an alias (`tsx`, `react`, `bash`, `md`) or a file extension (`py`).
 * Returns an empty string for a language that is not one of the ten, so the
 * caller can fall back to an empty buffer.
 */
export function getTemplate(languageId: string): string {
  const lang = languageById(languageId);
  if (!lang) return '';
  return TEMPLATE_CONTENT[lang.id] ?? '';
}
