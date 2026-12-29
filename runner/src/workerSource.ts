/**
 * The Web Worker that executes plain JavaScript / TypeScript off the main
 * thread, so a runaway loop can be stopped with `worker.terminate()`.
 *
 * It is a string (not a module) on purpose: the runner is one self-contained
 * HTML page, so the worker is created from a Blob URL — no file, no network.
 *
 * String.raw keeps the backslashes intact, so the worker parses `\n` itself.
 * Do not put backticks or `${` in here.
 */
export const WORKER_SOURCE = String.raw`
self.onmessage = function (ev) {
  var msg = ev.data || {};

  if (msg.type === 'ping') {
    self.postMessage({ type: 'pong' });
    return;
  }
  if (msg.type !== 'exec') return;

  function quote(s) {
    s = String(s);
    if (s.length > 2000) s = s.slice(0, 2000) + '\u2026';
    return "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\t/g, '\\t') + "'";
  }

  function inspect(v, depth, seen) {
    depth = depth || 0;
    seen = seen || [];
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    var t = typeof v;
    if (t === 'string') return depth === 0 ? v : quote(v);
    if (t === 'number') return (v === 0 && 1 / v < 0) ? '-0' : String(v);
    if (t === 'bigint') return String(v) + 'n';
    if (t === 'boolean') return String(v);
    if (t === 'symbol') return String(v);
    if (t === 'function') return v.name ? '[Function: ' + v.name + ']' : '[Function (anonymous)]';
    if (seen.indexOf(v) >= 0) return '[Circular]';
    if (depth > 3) return '[Object]';
    seen.push(v);
    try {
      if (Array.isArray(v)) {
        var out = [];
        var n = Math.min(v.length, 100);
        for (var i = 0; i < n; i++) out.push(inspect(v[i], depth + 1, seen));
        if (v.length > n) out.push('\u2026 ' + (v.length - n) + ' more');
        return out.length ? '[ ' + out.join(', ') + ' ]' : '[]';
      }
      if (v instanceof Error) return String(v.stack || (v.name + ': ' + v.message));
      if (v instanceof Date) return v.toISOString();
      if (v instanceof RegExp) return String(v);
      if (typeof v === 'object' && typeof v.nodeType === 'number') return '<dom>';
      if (v instanceof ArrayBuffer) return 'ArrayBuffer(' + v.byteLength + ')';
      if (ArrayBuffer.isView(v)) return v.constructor.name + '(' + (v.length || v.byteLength) + ')';
      var keys = Object.keys(v);
      if (!keys.length) return '{}';
      var parts = [];
      var m = Math.min(keys.length, 40);
      for (var j = 0; j < m; j++) parts.push(keys[j] + ': ' + inspect(v[keys[j]], depth + 1, seen));
      if (keys.length > m) parts.push('\u2026 ' + (keys.length - m) + ' more');
      return '{ ' + parts.join(', ') + ' }';
    } catch (e) {
      return String(v);
    } finally {
      seen.pop();
    }
  }

  function emit(kind, args) {
    var parts = [];
    for (var i = 0; i < args.length; i++) parts.push(inspect(args[i], 0, []));
    self.postMessage({ type: 'line', kind: kind, text: parts.join(' ') });
  }

  var timers = {};
  var counts = {};
  var shim = {
    log: function () { emit('stdout', arguments); },
    info: function () { emit('stdout', arguments); },
    debug: function () { emit('stdout', arguments); },
    dir: function () { emit('stdout', arguments); },
    dirxml: function () { emit('stdout', arguments); },
    table: function () { emit('stdout', arguments); },
    trace: function () { emit('stdout', arguments); },
    group: function () { emit('stdout', arguments); },
    groupCollapsed: function () { emit('stdout', arguments); },
    groupEnd: function () {},
    warn: function () { emit('stderr', arguments); },
    error: function () { emit('stderr', arguments); },
    assert: function (cond) {
      if (cond) return;
      var rest = Array.prototype.slice.call(arguments, 1);
      emit('stderr', ['Assertion failed' + (rest.length ? ': ' + rest.map(function (a) { return inspect(a, 0, []); }).join(' ') : '')]);
    },
    count: function (label) {
      var key = label === undefined ? 'default' : String(label);
      counts[key] = (counts[key] || 0) + 1;
      self.postMessage({ type: 'line', kind: 'stdout', text: key + ': ' + counts[key] });
    },
    time: function (label) { timers[label === undefined ? 'default' : String(label)] = Date.now(); },
    timeEnd: function (label) {
      var key = label === undefined ? 'default' : String(label);
      if (timers[key] === undefined) {
        self.postMessage({ type: 'line', kind: 'stdout', text: "Timer '" + key + "' does not exist" });
        return;
      }
      var dt = Date.now() - timers[key];
      delete timers[key];
      self.postMessage({ type: 'line', kind: 'stdout', text: key + ': ' + dt + ' ms' });
    },
    clear: function () {}
  };

  try {
    Object.defineProperty(self, 'console', {
      value: shim,
      writable: true,
      configurable: true,
      enumerable: false
    });
  } catch (e) {
    try { self.console = shim; } catch (e2) {}
  }

  // sucrase rewrites ESM to CommonJS; give it a module system that explains
  // why nothing can actually be imported here.
  self.exports = {};
  self.module = { exports: self.exports };
  self.require = function (id) {
    throw new Error("Cannot import '" + id + "' - the offline runner has no module loader.");
  };

  // A worker has no DOM; say so when the code trips over that.
  function domHint(err) {
    var m = err && err.message ? String(err.message) : '';
    if (/^(document|window|alert|confirm|prompt|localStorage|sessionStorage|navigator|location|history)\b/.test(m)) {
      self.postMessage({
        type: 'line',
        kind: 'system',
        text: 'Note: JavaScript runs in a background worker so infinite loops can be stopped — it has no DOM. Use JSX/TSX or HTML for DOM work.'
      });
    }
  }

  try {
    var fn = new Function(msg.code);
    Promise.resolve(fn()).then(
      function () { self.postMessage({ type: 'done', ok: true }); },
      function (err) { emit('stderr', [err]); domHint(err); self.postMessage({ type: 'done', ok: false }); }
    );
  } catch (err) {
    emit('stderr', [err]);
    domHint(err);
    self.postMessage({ type: 'done', ok: false });
  }
};
`;
