/**
 * HTML and CSS previews.
 *
 * Both render into a sandboxed <iframe> via `srcdoc` — the iframe gets its own
 * document, so user CSS cannot leak into the runner UI and user scripts cannot
 * touch the runner's globals (no allow-same-origin).
 */
import type { Emit } from './console';
import { renderFrame, setStage } from './ui';

/** The page a stylesheet is previewed against. Neutral on purpose. */
const SAMPLE_BODY = `<header class="site-header">
  <h1>Heading 1</h1>
  <p class="subtitle">A subtitle paragraph.</p>
</header>
<main class="content">
  <section class="card">
    <h2>Card heading</h2>
    <p>Body text with a <a href="#">link</a>, some <strong>bold</strong> and <em>italic</em> text.</p>
    <button class="btn">Button</button>
    <button class="btn btn-secondary" disabled>Disabled</button>
  </section>
  <ul class="list">
    <li>First item</li>
    <li>Second item</li>
    <li>Third item</li>
  </ul>
  <form class="form">
    <label for="sample-input">Input label</label>
    <input id="sample-input" type="text" placeholder="Type here" />
    <select><option>Option one</option><option>Option two</option></select>
    <textarea rows="2">Textarea</textarea>
  </form>
  <table class="table">
    <thead><tr><th>Name</th><th>Value</th></tr></thead>
    <tbody>
      <tr><td>Alpha</td><td>1</td></tr>
      <tr><td>Beta</td><td>2</td></tr>
    </tbody>
  </table>
  <pre class="code"><code>const greeting = "hello";</code></pre>
</main>`;

function cssSample(css: string): string {
  // A stray </style> in the stylesheet must not close the style element.
  const safeCss = css.replace(/<\/style/gi, '<\\/style');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  html { -webkit-text-size-adjust: 100%; }
  body { margin: 0; padding: 16px; font: 16px/1.5 -apple-system, "Segoe UI", Roboto, sans-serif; color: #1f2328; background: #ffffff; }
</style>
<style>
${safeCss}
</style>
</head>
<body>
${SAMPLE_BODY}
</body>
</html>`;
}

export function runHtml(source: string, emit: Emit): boolean {
  setStage('frame');
  renderFrame(source);
  emit('system', `Rendered HTML preview (${source.length} characters)`);
  return true;
}

export function runCss(source: string, emit: Emit): boolean {
  setStage('frame');
  renderFrame(cssSample(source));
  emit('system', 'Previewed the stylesheet against a sample page (header, card, list, form, table).');
  return true;
}
