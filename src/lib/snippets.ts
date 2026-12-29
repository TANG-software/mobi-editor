/**
 * Code snippets for the ten first-class languages (see SUPPORTED_LANGUAGES in
 * ./languages).
 *
 * A snippet is a short trigger `prefix` plus the `body` to insert. Bodies are
 * plain text: no `${1:…}` tabstop markers, because they are inserted verbatim
 * into the document — an editor that wants placeholders can derive them from
 * the body itself. Indentation is two spaces, matching the templates.
 */
import { languageById } from './languages';

export interface Snippet {
  /** Trigger word typed in the editor, e.g. `def`. */
  prefix: string;
  /** Short description shown next to the prefix in a snippet picker. */
  label: string;
  /** Text inserted for the snippet. */
  body: string;
}

/** Snippets keyed by canonical language id. */
export const SNIPPETS: Record<string, Snippet[]> = {
  python: [
    {
      prefix: 'def',
      label: 'Function',
      body: 'def name(args):\n  """Describe what this does."""\n  return args',
    },
    {
      prefix: 'class',
      label: 'Class',
      body:
        'class Name:\n' +
        '  """Describe this class."""\n' +
        '\n' +
        '  def __init__(self, value):\n' +
        '    self.value = value\n' +
        '\n' +
        '  def __repr__(self):\n' +
        "    return f'Name({self.value!r})'",
    },
    {
      prefix: 'for',
      label: 'For loop',
      body: 'for item in items:\n  print(item)',
    },
    {
      prefix: 'fori',
      label: 'Indexed for loop',
      body: 'for i in range(len(items)):\n  print(i, items[i])',
    },
    {
      prefix: 'while',
      label: 'While loop',
      body: 'while condition:\n  break',
    },
    {
      prefix: 'if',
      label: 'If / else',
      body: 'if condition:\n  pass\nelse:\n  pass',
    },
    {
      prefix: 'try',
      label: 'Try / except',
      body: 'try:\n  pass\nexcept Exception as err:\n  print(err)',
    },
    {
      prefix: 'main',
      label: 'Main guard',
      body: "def main():\n  print('Hello, world!')\n\n\nif __name__ == '__main__':\n  main()",
    },
  ],

  javascript: [
    {
      prefix: 'fn',
      label: 'Function',
      body: 'function name(args) {\n  return args;\n}',
    },
    {
      prefix: 'arrow',
      label: 'Arrow function',
      body: 'const name = (args) => {\n  return args;\n};',
    },
    {
      prefix: 'for',
      label: 'For loop',
      body: 'for (let i = 0; i < items.length; i++) {\n  console.log(items[i]);\n}',
    },
    {
      prefix: 'forof',
      label: 'For…of loop',
      body: 'for (const item of items) {\n  console.log(item);\n}',
    },
    {
      prefix: 'log',
      label: 'Console log',
      body: "console.log('value:', value);",
    },
    {
      prefix: 'if',
      label: 'If / else',
      body: 'if (condition) {\n  // then\n} else {\n  // otherwise\n}',
    },
    {
      prefix: 'class',
      label: 'Class',
      body:
        'class Name {\n' +
        '  constructor(value) {\n' +
        '    this.value = value;\n' +
        '  }\n' +
        '\n' +
        '  toString() {\n' +
        '    return `Name(${this.value})`;\n' +
        '  }\n' +
        '}',
    },
    {
      prefix: 'try',
      label: 'Try / catch',
      body: 'try {\n  // work\n} catch (err) {\n  console.error(err);\n}',
    },
  ],

  typescript: [
    {
      prefix: 'iface',
      label: 'Interface',
      body: 'interface Name {\n  id: string;\n  label: string;\n}',
    },
    {
      prefix: 'type',
      label: 'Type alias',
      body: "type Name = 'a' | 'b' | 'c';",
    },
    {
      prefix: 'fn',
      label: 'Typed function',
      body: 'function name(value: string): string {\n  return value;\n}',
    },
    {
      prefix: 'enum',
      label: 'Enum',
      body: 'enum Kind {\n  First = "first",\n  Second = "second",\n}',
    },
    {
      prefix: 'for',
      label: 'For loop',
      body: 'for (let i = 0; i < items.length; i++) {\n  console.log(items[i]);\n}',
    },
    {
      prefix: 'log',
      label: 'Console log',
      body: "console.log('value:', value);",
    },
    {
      prefix: 'class',
      label: 'Class',
      body:
        'class Name {\n' +
        '  constructor(private value: string) {}\n' +
        '\n' +
        '  toString(): string {\n' +
        '    return `Name(${this.value})`;\n' +
        '  }\n' +
        '}',
    },
  ],

  jsx: [
    {
      prefix: 'comp',
      label: 'Function component',
      body:
        "import React from 'react';\n" +
        '\n' +
        'interface NameProps {\n' +
        '  title?: string;\n' +
        '}\n' +
        '\n' +
        'export default function Name({ title = "Name" }: NameProps) {\n' +
        '  return <div className="name">{title}</div>;\n' +
        '}',
    },
    {
      prefix: 'state',
      label: 'useState hook',
      body: 'const [value, setValue] = useState(initial);',
    },
    {
      prefix: 'effect',
      label: 'useEffect hook',
      body: 'useEffect(() => {\n  // runs when deps change\n  return () => {\n    // cleanup\n  };\n}, [deps]);',
    },
    {
      prefix: 'handler',
      label: 'Event handler',
      body: 'function handleClick(event: React.MouseEvent<HTMLButtonElement>) {\n  console.log(event);\n}',
    },
    {
      prefix: 'ctx',
      label: 'Context + provider',
      body:
        "import React, { createContext, useContext } from 'react';\n" +
        '\n' +
        'const NameContext = createContext<string | null>(null);\n' +
        '\n' +
        'export function useName(): string {\n' +
        "  const value = useContext(NameContext);\n" +
        "  if (value === null) throw new Error('useName must be used inside NameContext');\n" +
        '  return value;\n' +
        '}',
    },
  ],

  html: [
    {
      prefix: 'html',
      label: 'HTML5 boilerplate',
      body:
        '<!DOCTYPE html>\n' +
        '<html lang="en">\n' +
        '  <head>\n' +
        '    <meta charset="utf-8" />\n' +
        '    <meta name="viewport" content="width=device-width, initial-scale=1" />\n' +
        '    <title>Document</title>\n' +
        '  </head>\n' +
        '  <body>\n' +
        '    <h1>Hello, world!</h1>\n' +
        '  </body>\n' +
        '</html>',
    },
    {
      prefix: 'div',
      label: 'Div with class',
      body: '<div class="name">\n  <!-- content -->\n</div>',
    },
    {
      prefix: 'img',
      label: 'Image',
      body: '<img src="image.png" alt="Description" />',
    },
    {
      prefix: 'link',
      label: 'Stylesheet link',
      body: '<link rel="stylesheet" href="style.css" />',
    },
    {
      prefix: 'form',
      label: 'Form',
      body:
        '<form action="#" method="post">\n' +
        '  <label for="name">Name</label>\n' +
        '  <input id="name" name="name" type="text" />\n' +
        '  <button type="submit">Submit</button>\n' +
        '</form>',
    },
  ],

  css: [
    {
      prefix: 'flex',
      label: 'Flex container',
      body:
        '.container {\n' +
        '  display: flex;\n' +
        '  align-items: center;\n' +
        '  justify-content: space-between;\n' +
        '  gap: 8px;\n' +
        '}',
    },
    {
      prefix: 'grid',
      label: 'Grid container',
      body:
        '.grid {\n' +
        '  display: grid;\n' +
        '  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));\n' +
        '  gap: 12px;\n' +
        '}',
    },
    {
      prefix: 'center',
      label: 'Centre an element',
      body: '.center {\n  display: grid;\n  place-items: center;\n  min-height: 100vh;\n}',
    },
    {
      prefix: 'media',
      label: 'Media query',
      body: '@media (max-width: 600px) {\n  .container {\n    flex-direction: column;\n  }\n}',
    },
  ],

  sql: [
    {
      prefix: 'select',
      label: 'Select rows',
      body: 'SELECT id, name\nFROM users\nWHERE active = 1\nORDER BY name\nLIMIT 20;',
    },
    {
      prefix: 'create',
      label: 'Create table',
      body:
        'CREATE TABLE users (\n' +
        '  id INTEGER PRIMARY KEY,\n' +
        '  name TEXT NOT NULL,\n' +
        '  active INTEGER NOT NULL DEFAULT 1\n' +
        ');',
    },
    {
      prefix: 'insert',
      label: 'Insert a row',
      body: "INSERT INTO users (name, active) VALUES ('Ada', 1);",
    },
    {
      prefix: 'update',
      label: 'Update rows',
      body: "UPDATE users SET active = 0 WHERE id = 1;",
    },
    {
      prefix: 'delete',
      label: 'Delete rows',
      body: 'DELETE FROM users WHERE id = 1;',
    },
    {
      prefix: 'join',
      label: 'Join two tables',
      body:
        'SELECT u.name, p.title\n' +
        'FROM users AS u\n' +
        'JOIN posts AS p ON p.user_id = u.id\n' +
        'ORDER BY u.name;',
    },
  ],

  json: [
    {
      prefix: 'obj',
      label: 'Object',
      body: '{\n  "name": "value",\n  "count": 0\n}',
    },
    {
      prefix: 'arr',
      label: 'Array',
      body: '[\n  "first",\n  "second"\n]',
    },
    {
      prefix: 'arrObj',
      label: 'Array of objects',
      body: '[\n  { "id": 1, "name": "first" },\n  { "id": 2, "name": "second" }\n]',
    },
  ],

  markdown: [
    {
      prefix: 'h1',
      label: 'Heading',
      body: '# Heading',
    },
    {
      prefix: 'link',
      label: 'Link',
      body: '[label](https://example.com)',
    },
    {
      prefix: 'img',
      label: 'Image',
      body: '![alt text](image.png)',
    },
    {
      prefix: 'code',
      label: 'Fenced code block',
      body: '```js\nconsole.log("Hello, world!");\n```',
    },
    {
      prefix: 'table',
      label: 'Table',
      body: '| Column | Value |\n| --- | --- |\n| Row 1 | 1 |',
    },
    {
      prefix: 'todo',
      label: 'Task list',
      body: '- [ ] First task\n- [x] Done task',
    },
  ],

  shell: [
    {
      prefix: 'shebang',
      label: 'Shebang + strict mode',
      body: '#!/bin/sh\nset -eu',
    },
    {
      prefix: 'for',
      label: 'For loop',
      body: 'for file in *.txt; do\n  echo "$file"\ndone',
    },
    {
      prefix: 'if',
      label: 'If test',
      body: 'if [ -f "$path" ]; then\n  echo "found"\nelse\n  echo "missing"\nfi',
    },
    {
      prefix: 'fn',
      label: 'Function',
      body: 'greet() {\n  echo "Hello, $1!"\n}\ngreet "world"',
    },
    {
      prefix: 'case',
      label: 'Case statement',
      body: 'case "$1" in\n  start) echo "starting" ;;\n  stop) echo "stopping" ;;\n  *) echo "usage: $0 start|stop" ;;\nesac',
    },
  ],
};

/**
 * Snippets for a language.
 *
 * Accepts any id `languageById` understands — a canonical id (`python`,
 * `jsx`), an alias (`tsx`, `react`, `bash`, `md`) or a file extension (`py`).
 * Unknown languages return an empty list, so callers never have to guard.
 */
export function getSnippets(languageId: string): Snippet[] {
  const lang = languageById(languageId);
  if (!lang) return [];
  return SNIPPETS[lang.id] ?? [];
}
