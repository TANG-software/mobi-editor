import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import type { WebViewMessageEvent, WebViewProps } from 'react-native-webview';
import { EDITOR_HTML } from '../editor/editorHtml';

export interface EditorCommand {
  type: string;
  [key: string]: unknown;
}

export interface CursorInfo {
  line: number;
  col: number;
  lines: number;
  selected: number;
}

export interface EditorHandle {
  send: (command: EditorCommand) => void;
}

/**
 * react-native-webview types its component as `WebView<P = undefined>`, which
 * collapses the props to `never`. Cast to a plain component so the props type
 * stays usable.
 */
const WebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
  reload: () => void;
}

interface Props {
  /** Changing this loads a new document into the editor. */
  documentKey: string | null;
  content: string;
  language: string;
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  theme: 'dark' | 'light';
  /** Snippets for the active language — offered as full-format completions. */
  snippets: { prefix: string; label: string; body: string }[];
  /** Fires with the id of the document the text belongs to. */
  onChange: (docId: string, text: string) => void;
  onCursor: (docId: string, info: CursorInfo) => void;
  onReady?: () => void;
}

/**
 * Hosts the CodeMirror engine in a WebView.
 *
 * The WebView is mounted once and never remounted, so undo history, folds and
 * scroll position survive tab switches. Native → editor traffic goes through
 * `injectJavaScript`; editor → native traffic through `postMessage`.
 */
export const CodeEditor = forwardRef<EditorHandle, Props>(function CodeEditor(props, ref) {
  const webRef = useRef<WebViewHandle | null>(null);
  const readyRef = useRef(false);
  const loadedKeyRef = useRef<string | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const send = useCallback((command: EditorCommand) => {
    const payload = JSON.stringify(command);
    webRef.current?.injectJavaScript(
      `try{window.__vice&&window.__vice.cmd(${payload});}catch(e){};true;`
    );
  }, []);

  useImperativeHandle(ref, () => ({ send }), [send]);

  const pushDocument = useCallback(() => {
    const { documentKey, content, language } = propsRef.current;
    if (!documentKey) return;
    send({ type: 'setDoc', text: content, language, docId: documentKey });
    loadedKeyRef.current = documentKey;
  }, [send]);

  // Load a document when the active file changes (or on first ready).
  useEffect(() => {
    if (!readyRef.current) return;
    if (!props.documentKey) return;
    if (loadedKeyRef.current === props.documentKey) return;
    pushDocument();
  }, [props.documentKey, pushDocument]);

  // Live settings.
  useEffect(() => {
    if (!readyRef.current) return;
    send({ type: 'setFontSize', px: props.fontSize });
  }, [props.fontSize, send]);

  useEffect(() => {
    if (!readyRef.current) return;
    send({ type: 'setWrap', on: props.wordWrap });
  }, [props.wordWrap, send]);

  useEffect(() => {
    if (!readyRef.current) return;
    send({ type: 'setTabSize', size: props.tabSize });
  }, [props.tabSize, send]);

  useEffect(() => {
    if (!readyRef.current) return;
    send({ type: 'setTheme', mode: props.theme });
  }, [props.theme, send]);

  // Prediction: the snippet set follows the language of the open file.
  useEffect(() => {
    if (!readyRef.current) return;
    send({ type: 'setSnippets', snippets: props.snippets });
  }, [props.snippets, send]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    let message: { type?: string; [key: string]: unknown };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    const current = propsRef.current;
    switch (message.type) {
      case 'ready': {
        readyRef.current = true;
        send({ type: 'setTheme', mode: current.theme });
        send({ type: 'setFontSize', px: current.fontSize });
        send({ type: 'setTabSize', size: current.tabSize });
        send({ type: 'setWrap', on: current.wordWrap });
        send({ type: 'setSnippets', snippets: current.snippets });
        pushDocument();
        current.onReady?.();
        break;
      }
      case 'change': {
        const docId =
          typeof message.docId === 'string' ? message.docId : current.documentKey;
        if (docId) current.onChange(docId, String(message.text ?? ''));
        break;
      }
      case 'cursor': {
        const docId =
          typeof message.docId === 'string' ? message.docId : current.documentKey;
        if (docId) {
          current.onCursor(docId, {
            line: Number(message.line ?? 1),
            col: Number(message.col ?? 1),
            lines: Number(message.lines ?? 1),
            selected: Number(message.selected ?? 0),
          });
        }
        break;
      }
      default:
        break;
    }
  }, [pushDocument, send]);

  return (
    <View style={styles.container}>
      <WebView
        ref={webRef}
        source={{ html: EDITOR_HTML }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        allowFileAccess
        allowFileAccessFromFileURLs
        allowUniversalAccessFromFileURLs
        keyboardDisplayRequiresUserAction={false}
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
          loadedKeyRef.current = null;
          webRef.current?.reload();
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d1117' },
  web: { flex: 1, backgroundColor: 'transparent' },
});
