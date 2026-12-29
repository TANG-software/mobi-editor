/**
 * The run sheet: hosts the runner WebView (src/runner/runnerHtml.ts) and shows
 * the lines it posts back.
 *
 * Contract (src/lib/runner/types.ts):
 *   in : window.__runner.cmd({ type: 'run', id, language, code, fileName })
 *   out: { type: 'ready' } | { type: 'line', id, kind, text } | { type: 'done', id, ok, durationMs }
 *
 * The runner page draws its own output panel, but this panel renders the lines
 * natively instead, so the runner page is only used for the html/css/React
 * preview. Its `#console` element is hidden on `ready`.
 */
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import type { WebViewMessageEvent, WebViewProps } from 'react-native-webview';
import { RUNNER_HTML } from '../runner/runnerHtml';
import type { OutputLine, RunnerCommand, RunnerLanguage } from '../lib/runner/types';
import { colors, monoFont } from '../lib/theme';

/**
 * react-native-webview types its component as `WebView<P = undefined>`, which
 * collapses the props to `never`. Cast to a plain component so the props type
 * stays usable (same trick as CodeEditor.tsx).
 */
const WebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
  reload: () => void;
}

/** Editor language ids (src/lib/languages.ts) → runner languages. */
const RUNNER_LANGUAGE: Record<string, RunnerLanguage> = {
  javascript: 'javascript',
  typescript: 'typescript',
  jsx: 'jsx',
  tsx: 'tsx',
  react: 'jsx',
  html: 'html',
  css: 'css',
  python: 'python',
  sql: 'sql',
};

/** Languages whose run also renders a live preview inside the runner page. */
const PREVIEW_LANGUAGES = new Set<RunnerLanguage>(['html', 'css', 'jsx', 'tsx']);

export const RUNNABLE_LABEL = 'JavaScript, TypeScript, React, HTML, CSS, Python and SQL';

/** The runner language for an editor language id, or null when it cannot run. */
export function runnerLanguageFor(language: string): RunnerLanguage | null {
  return RUNNER_LANGUAGE[language] ?? null;
}

/**
 * The runner page has its own output panel; the native list below replaces it.
 * Only the preview stage (html/css iframe, React root) stays visible.
 */
const HIDE_RUNNER_CONSOLE =
  "(function(){var c=document.getElementById('console');if(c){c.style.display='none';}})();true;";

const LINE_COLORS: Record<OutputLine['kind'], string> = {
  stdout: colors.text,
  stderr: colors.danger,
  result: colors.accent,
  system: colors.textFaint,
};

type Status = 'idle' | 'running' | 'ok' | 'failed';

interface Props {
  /** Editor language id of the active file (e.g. 'python', 'tsx'). */
  language: string;
  code: string;
  fileName: string;
  onClose: () => void;
}

export function RunPanel({ language, code, fileName, onClose }: Props) {
  const runnerLanguage = useMemo(() => runnerLanguageFor(language), [language]);
  const showPreview = runnerLanguage !== null && PREVIEW_LANGUAGES.has(runnerLanguage);

  const webRef = useRef<WebViewHandle | null>(null);
  const readyRef = useRef(false);
  const seqRef = useRef(0);
  /** Id of the run whose lines we are collecting; messages for other ids are dropped. */
  const activeIdRef = useRef<string | null>(null);

  // Lines arrive one postMessage per line. Buffer them and flush on a timer so a
  // print loop does not re-render the list once per line.
  const linesRef = useRef<OutputLine[]>([]);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const [lines, setLines] = useState<OutputLine[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [durationMs, setDurationMs] = useState<number | null>(null);

  const propsRef = useRef({ language, code, fileName });
  propsRef.current = { language, code, fileName };

  useEffect(
    () => () => {
      if (flushTimer.current) clearTimeout(flushTimer.current);
    },
    []
  );

  const flush = useCallback(() => {
    flushTimer.current = null;
    setLines(linesRef.current.slice());
  }, []);

  const pushLine = useCallback(
    (line: OutputLine) => {
      linesRef.current.push(line);
      if (flushTimer.current) return;
      flushTimer.current = setTimeout(flush, 60);
    },
    [flush]
  );

  const startRun = useCallback(() => {
    const target = runnerLanguageFor(propsRef.current.language);
    if (!target) return;
    if (!readyRef.current) return;

    const id = `run-${Date.now()}-${++seqRef.current}`;
    activeIdRef.current = id;

    linesRef.current = [];
    if (flushTimer.current) {
      clearTimeout(flushTimer.current);
      flushTimer.current = null;
    }
    setLines([]);
    setDurationMs(null);
    setStatus('running');

    const command: RunnerCommand = {
      type: 'run',
      id,
      language: target,
      code: propsRef.current.code,
      fileName: propsRef.current.fileName,
    };
    webRef.current?.injectJavaScript(
      `try{window.__runner&&window.__runner.cmd(${JSON.stringify(command)});}catch(e){};true;`
    );
  }, []);

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      let message: { type?: string; [key: string]: unknown };
      try {
        message = JSON.parse(event.nativeEvent.data);
      } catch {
        return;
      }

      switch (message.type) {
        case 'ready': {
          readyRef.current = true;
          // The runner page's own console is redundant here.
          webRef.current?.injectJavaScript(HIDE_RUNNER_CONSOLE);
          startRun();
          break;
        }
        case 'line': {
          if (message.id !== activeIdRef.current) return;
          pushLine({
            kind: (message.kind as OutputLine['kind']) ?? 'stdout',
            text: String(message.text ?? ''),
          });
          break;
        }
        case 'done': {
          if (message.id !== activeIdRef.current) return;
          activeIdRef.current = null;
          setStatus(message.ok ? 'ok' : 'failed');
          setDurationMs(Number(message.durationMs ?? 0));
          if (flushTimer.current) {
            clearTimeout(flushTimer.current);
            flushTimer.current = null;
          }
          flush();
          break;
        }
        default:
          break;
      }
    },
    [flush, pushLine, startRun]
  );

  const statusText =
    status === 'running'
      ? 'running…'
      : status === 'ok' && durationMs !== null
        ? `done in ${durationMs} ms`
        : status === 'failed' && durationMs !== null
          ? `failed in ${durationMs} ms`
          : runnerLanguage
            ? 'ready'
            : 'not runnable';

  const statusColor =
    status === 'running'
      ? colors.warning
      : status === 'ok'
        ? colors.success
        : status === 'failed'
          ? colors.danger
          : colors.textFaint;

  const visibleLines: OutputLine[] =
    runnerLanguage === null
      ? [
          {
            kind: 'system',
            text: `Cannot run ${fileName}: the runner supports ${RUNNABLE_LABEL}.`,
          },
        ]
      : lines;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel="Close run sheet"
          style={styles.icon}
        >
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>

        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {fileName}
          </Text>
          <Text style={[styles.status, { color: statusColor }]} numberOfLines={1}>
            {statusText}
          </Text>
        </View>

        <Pressable
          onPress={startRun}
          hitSlop={10}
          disabled={!runnerLanguage || status === 'running'}
          accessibilityLabel="Run again"
          style={({ pressed }) => [
            styles.runButton,
            pressed && styles.runButtonPressed,
            (!runnerLanguage || status === 'running') && styles.runButtonDisabled,
          ]}
        >
          <Ionicons name="play" size={14} color={colors.accent} />
          <Text style={styles.runText}>Run</Text>
        </Pressable>
      </View>

      {/* With no preview to show the WebView still has to stay mounted (and
          laid out — not display:none) to run the code, so it is parked off the
          visible area instead. */}
      <View style={showPreview ? styles.preview : styles.webParked} pointerEvents={showPreview ? 'auto' : 'none'}>
        <WebView
          ref={webRef}
          source={{ html: RUNNER_HTML }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          allowFileAccess
          allowFileAccessFromFileURLs
          allowUniversalAccessFromFileURLs
          hideKeyboardAccessoryView
          bounces={false}
          overScrollMode="never"
          setSupportMultipleWindows={false}
          androidLayerType="hardware"
          textZoom={100}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          style={styles.web}
          onMessage={handleMessage}
          onContentProcessDidTerminate={() => {
            readyRef.current = false;
            webRef.current?.reload();
          }}
        />
      </View>

      <View style={[styles.output, showPreview && styles.outputCapped]}>
        <ScrollView
          style={styles.outputScroll}
          contentContainerStyle={styles.outputContent}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (status === 'running') scrollRef.current?.scrollToEnd({ animated: false });
          }}
          ref={scrollRef}
        >
          {visibleLines.length === 0 ? (
            <Text style={styles.empty}>
              {status === 'running' ? 'Running…' : 'No output.'}
            </Text>
          ) : (
            visibleLines.map((line, index) => (
              <Text
                key={index}
                style={[
                  styles.line,
                  { color: LINE_COLORS[line.kind] ?? colors.text },
                  line.kind === 'system' && styles.lineSystem,
                ]}
                selectable
              >
                {line.text.length > 0 ? line.text : ' '}
              </Text>
            ))
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: colors.panel,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  icon: { padding: 6, borderRadius: 6 },
  titleWrap: { flex: 1, paddingHorizontal: 2 },
  title: { color: colors.text, fontSize: 14, fontWeight: '700' },
  status: { fontSize: 10.5, marginTop: 1, fontFamily: monoFont },
  runButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.panelAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSoft,
  },
  runButtonPressed: { opacity: 0.6 },
  runButtonDisabled: { opacity: 0.4 },
  runText: { color: colors.accent, fontSize: 12.5, fontWeight: '700' },

  preview: { flex: 1, minHeight: 0, backgroundColor: '#ffffff' },
  /** Parked 1×1 with zero opacity: laid out, but invisible and untouchable. */
  webParked: { position: 'absolute', width: 1, height: 1, opacity: 0, left: 0, top: 0 },
  web: { flex: 1, backgroundColor: 'transparent' },

  output: {
    flex: 1,
    minHeight: 0,
    backgroundColor: colors.bgDeep,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  /** With a preview above, the output keeps to the lower part of the sheet. */
  outputCapped: { maxHeight: '55%' },
  outputScroll: { flex: 1 },
  outputContent: { paddingHorizontal: 12, paddingVertical: 10 },
  line: { fontFamily: monoFont, fontSize: 12.5, lineHeight: 18 },
  lineSystem: { fontStyle: 'italic' },
  empty: { color: colors.textFaint, fontSize: 12, fontFamily: monoFont },
});
