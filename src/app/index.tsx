import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CodeEditor, type EditorHandle } from '../components/CodeEditor';
import { CommandPalette, type PaletteAction } from '../components/CommandPalette';
import { ExplorerDrawer } from '../components/ExplorerDrawer';
import { KeyBar } from '../components/KeyBar';
import { PromptModal, type PromptChoice } from '../components/PromptModal';
import { StatusBar } from '../components/StatusBar';
import { TabStrip } from '../components/TabStrip';
import { TopBar } from '../components/TopBar';
import { languageById } from '../lib/languages';
import { TEMPLATE_FILES, getTemplate } from '../lib/templates';
import { getSnippets } from '../lib/snippets';
import { colors, radius } from '../lib/theme';
import { useSettings } from '../state/settings';
import { useWorkspace, type TreeNode } from '../state/workspace';

type PromptState =
  | { mode: 'file'; parentUri: string | null }
  | { mode: 'folder'; parentUri: string | null }
  | { mode: 'rename'; node: TreeNode };

/** Id of the "no template" choice in the new-file picker. */
const BLANK_TEMPLATE = 'blank';

/** The new-file starter templates: a blank file, then one per language. */
const TEMPLATE_CHOICES: PromptChoice[] = [
  { id: BLANK_TEMPLATE, label: 'Blank' },
  ...TEMPLATE_FILES.flatMap((template): PromptChoice[] => {
    const lang = languageById(template.languageId);
    return lang
      ? [{ id: template.languageId, label: lang.label, name: template.name, color: lang.color }]
      : [];
  }),
];

export default function WorkspaceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const editorRef = useRef<EditorHandle | null>(null);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  /** Landscape: less vertical room, so the chrome gets compact. */
  const isLandscape = windowWidth > windowHeight;
  /**
   * Android no longer resizes the window for the keyboard (edge-to-edge), so
   * the bottom bar is drawn behind the IME in landscape. Lift it ourselves —
   * unless the window did shrink (older Android with adjustResize), in which
   * case padding would count the keyboard twice.
   */
  const [keyboardPad, setKeyboardPad] = useState(0);

  const tabs = useWorkspace((s) => s.tabs);
  const activeUri = useWorkspace((s) => s.activeUri);
  const tree = useWorkspace((s) => s.tree);
  const error = useWorkspace((s) => s.error);
  const openFile = useWorkspace((s) => s.openFile);
  const closeTab = useWorkspace((s) => s.closeTab);
  const setActive = useWorkspace((s) => s.setActive);
  const updateContent = useWorkspace((s) => s.updateContent);
  const setCursor = useWorkspace((s) => s.setCursor);
  const save = useWorkspace((s) => s.save);
  const createNode = useWorkspace((s) => s.createNode);
  const removeNode = useWorkspace((s) => s.remove);
  const renameNode = useWorkspace((s) => s.rename);
  const refresh = useWorkspace((s) => s.refresh);

  const fontSize = useSettings((s) => s.fontSize);
  const tabSize = useSettings((s) => s.tabSize);
  const wordWrap = useSettings((s) => s.wordWrap);
  const theme = useSettings((s) => s.theme);
  const autoSave = useSettings((s) => s.autoSave);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [prompt, setPrompt] = useState<PromptState | null>(null);
  const [saving, setSaving] = useState(false);

  const tab = useMemo(() => tabs.find((t) => t.uri === activeUri) ?? null, [tabs, activeUri]);

  const snippets = useMemo(() => getSnippets(tab?.language ?? 'plaintext'), [tab?.language]);

  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const hiddenHeight = { current: Dimensions.get('window').height };
    let shown = false;

    const onShow = (event: { endCoordinates: { height: number } }) => {
      shown = true;
      const shrunk = hiddenHeight.current - Dimensions.get('window').height;
      setKeyboardPad(shrunk > 60 ? 0 : event.endCoordinates.height);
    };
    const onHide = () => {
      shown = false;
      setKeyboardPad(0);
      setTimeout(() => {
        hiddenHeight.current = Dimensions.get('window').height;
      }, 80);
    };

    const showSub = Keyboard.addListener('keyboardDidShow', onShow);
    const hideSub = Keyboard.addListener('keyboardDidHide', onHide);
    const dimSub = Dimensions.addEventListener('change', ({ window }: { window: { height: number } }) => {
      if (!shown) hiddenHeight.current = window.height;
    });
    return () => {
      showSub.remove();
      hideSub.remove();
      dimSub.remove();
    };
  }, []);

  // Android can kill a backgrounded app at any moment: write every dirty tab
  // to disk the instant we lose focus, so the next launch finds the text.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        void useWorkspace.getState().saveAll();
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (error) {
      Alert.alert('Something went wrong', error);
    }
  }, [error]);

  const handleSave = useCallback(async () => {
    if (!tab) return;
    setSaving(true);
    await save(tab.uri);
    setSaving(false);
  }, [tab, save]);

  // `docId` is the uri of the document the text belongs to, which may not be the
  // active tab by the time the message lands — so route by id, never by focus.
  const handleChange = useCallback(
    (docId: string, text: string) => {
      updateContent(docId, text);
      if (autoSave) {
        if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
        autoSaveTimer.current = setTimeout(() => {
          void save(docId);
        }, 1200);
      }
    },
    [updateContent, autoSave, save]
  );

  const handleCursor = useCallback(
    (docId: string, info: { line: number; col: number; lines: number }) => {
      setCursor(docId, info.line, info.col, info.lines);
    },
    [setCursor]
  );

  const openNode = useCallback(
    (node: TreeNode) => {
      void openFile(node.uri, node.name);
    },
    [openFile]
  );

  const nodeActions = useCallback(
    (node: TreeNode) => {
      const buttons: {
        text: string;
        style?: 'cancel' | 'destructive' | 'default';
        onPress?: () => void;
      }[] = [];

      if (node.isDir) {
        buttons.push({
          text: 'New file here',
          onPress: () => setPrompt({ mode: 'file', parentUri: node.uri }),
        });
      }
      buttons.push({
        text: 'Rename',
        onPress: () => setPrompt({ mode: 'rename', node }),
      });
      buttons.push({
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          Alert.alert(
            'Delete',
            `Delete “${node.name}”? This cannot be undone.`,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => {
                  void removeNode(node.uri, node.isDir);
                },
              },
            ]
          );
        },
      });
      buttons.push({ text: 'Cancel', style: 'cancel' });

      Alert.alert(node.name, node.isDir ? 'Folder' : 'File', buttons);
    },
    [removeNode]
  );

  const submitPrompt = useCallback(
    async (value: string, choiceId?: string) => {
      const current = prompt;
      setPrompt(null);
      if (!current) return;
      if (current.mode === 'rename') {
        await renameNode(current.node.uri, current.node.isDir, value);
        return;
      }
      if (current.mode === 'folder') {
        await createNode(current.parentUri, value, true);
        return;
      }
      const uri = await createNode(current.parentUri, value, false);
      if (!uri || !choiceId || choiceId === BLANK_TEMPLATE) return;
      const lang = languageById(choiceId);
      const content = getTemplate(choiceId);
      if (!lang || !content) return;
      // The file was created empty and opened; swap in the starter text and
      // give the tab the template's language rather than whatever the
      // extension resolved to.
      updateContent(uri, content);
      useWorkspace.setState((s) => ({
        tabs: s.tabs.map((t) =>
          t.uri === uri ? { ...t, language: lang.id, label: lang.label } : t
        ),
      }));
      editorRef.current?.send({ type: 'setDoc', text: content, language: lang.id, docId: uri });
      await save(uri);
    },
    [prompt, createNode, renameNode, updateContent, save]
  );

  /** Set the language of the active tab (language picker in the palette). */
  const handleSetLanguage = useCallback(
    (languageId: string) => {
      const lang = languageById(languageId);
      if (!lang || !tab) return;
      useWorkspace.setState((s) => ({
        tabs: s.tabs.map((t) =>
          t.uri === tab.uri ? { ...t, language: lang.id, label: lang.label } : t
        ),
      }));
      editorRef.current?.send({ type: 'setLanguage', language: lang.id });
    },
    [tab]
  );

  /** Insert a snippet into the active editor at the cursor. */
  const handleInsertSnippet = useCallback((text: string) => {
    editorRef.current?.send({ type: 'insert', text });
  }, []);

  const actions: PaletteAction[] = useMemo(
    () => [
      {
        id: 'save',
        label: 'Save File',
        hint: tab?.dirty ? 'Unsaved changes' : undefined,
        icon: 'download-outline',
        run: () => void handleSave(),
      },
      {
        id: 'new-file',
        label: 'New File',
        icon: 'document-outline',
        run: () => setPrompt({ mode: 'file', parentUri: null }),
      },
      {
        id: 'new-folder',
        label: 'New Folder',
        icon: 'folder-outline',
        run: () => setPrompt({ mode: 'folder', parentUri: null }),
      },
      {
        id: 'find',
        label: 'Find in File',
        icon: 'search-outline',
        run: () => editorRef.current?.send({ type: 'find' }),
      },
      {
        id: 'comment',
        label: 'Toggle Line Comment',
        icon: 'code-slash-outline',
        run: () => editorRef.current?.send({ type: 'toggleComment' }),
      },
      {
        id: 'wrap',
        label: 'Toggle Word Wrap',
        icon: 'swap-horizontal-outline',
        run: () => useSettings.getState().set('wordWrap', !wordWrap),
      },
      {
        id: 'close-tab',
        label: 'Close Current Tab',
        icon: 'close-circle-outline',
        run: () => tab && closeTab(tab.uri),
      },
      {
        id: 'refresh',
        label: 'Refresh Explorer',
        icon: 'refresh-outline',
        run: () => void refresh(),
      },
      {
        id: 'settings',
        label: 'Open Settings',
        icon: 'settings-outline',
        run: () => router.push('/settings'),
      },
      {
        id: 'terminal',
        label: 'Open Terminal',
        icon: 'terminal-outline',
        run: () => router.push('/terminal'),
      },
    ],
    [tab, handleSave, closeTab, refresh, router, wordWrap]
  );

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          paddingBottom: keyboardPad,
        },
      ]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <TopBar
          compact={isLandscape}
          tab={tab}
          onMenu={() => setDrawerOpen(true)}
          onSave={() => void handleSave()}
          onPalette={() => setPaletteOpen(true)}
          onRun={() => router.push('/terminal')}
        />
        <TabStrip
          tabs={tabs}
          activeUri={activeUri}
          onSelect={setActive}
          onClose={closeTab}
        />

        <View style={styles.editorArea}>
          <CodeEditor
            ref={editorRef}
            documentKey={tab?.uri ?? null}
            content={tab?.content ?? ''}
            language={tab?.language ?? 'plaintext'}
            fontSize={fontSize}
            tabSize={tabSize}
            wordWrap={wordWrap}
            theme={theme}
            snippets={snippets}
            onChange={handleChange}
            onCursor={handleCursor}
          />

          {!tab ? (
            <View style={styles.welcome}>
              <Ionicons name="code-slash" size={44} color={colors.accent} />
              <Text style={styles.welcomeTitle}>Mobi Editor</Text>
              <Text style={styles.welcomeText}>
                {tree.length === 0
                  ? 'Your workspace is empty. Create a file to start coding.'
                  : 'Pick a file from the explorer, or create a new one.'}
              </Text>
              <View style={styles.welcomeButtons}>
                <Pressable
                  style={[styles.welcomeButton, styles.welcomePrimary]}
                  onPress={() => setPrompt({ mode: 'file', parentUri: null })}
                >
                  <Ionicons name="add" size={16} color="#ffffff" />
                  <Text style={styles.welcomePrimaryText}>New file</Text>
                </Pressable>
                <Pressable
                  style={styles.welcomeButton}
                  onPress={() => setDrawerOpen(true)}
                >
                  <Ionicons name="folder-open-outline" size={16} color={colors.text} />
                  <Text style={styles.welcomeButtonText}>Browse</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>

        <StatusBar
          compact={isLandscape}
          tab={tab}
          tabSize={tabSize}
          saving={saving}
          onPress={() => setPaletteOpen(true)}
        />
        <View style={{ paddingBottom: Math.max(insets.bottom - 4, 0) }}>
          <KeyBar
            compact={isLandscape}
            editor={editorRef}
            tab={tab}
            tabSize={tabSize}
            onSave={() => void handleSave()}
          />
        </View>
      </KeyboardAvoidingView>

      <ExplorerDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onFilePress={openNode}
        onFileLongPress={nodeActions}
        onNewFile={() => setPrompt({ mode: 'file', parentUri: null })}
        onNewFolder={() => setPrompt({ mode: 'folder', parentUri: null })}
        onRefresh={() => void refresh()}
        activeUri={activeUri}
      />

      <CommandPalette
        visible={paletteOpen}
        actions={actions}
        onClose={() => setPaletteOpen(false)}
        onInsertSnippet={handleInsertSnippet}
        onSelectLanguage={handleSetLanguage}
      />

      <PromptModal
        visible={prompt !== null}
        title={
          prompt?.mode === 'rename'
            ? 'Rename'
            : prompt?.mode === 'folder'
              ? 'New folder'
              : 'New file'
        }
        placeholder={prompt?.mode === 'folder' ? 'src' : 'main.py'}
        initialValue={prompt?.mode === 'rename' ? prompt.node.name : ''}
        confirmLabel={prompt?.mode === 'rename' ? 'Rename' : 'Create'}
        choices={prompt?.mode === 'file' ? TEMPLATE_CHOICES : undefined}
        initialChoiceId={prompt?.mode === 'file' ? BLANK_TEMPLATE : undefined}
        onSubmit={(value, choiceId) => void submitPrompt(value, choiceId)}
        onCancel={() => setPrompt(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  editorArea: { flex: 1, position: 'relative' },
  welcome: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 8,
  },
  welcomeTitle: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 },
  welcomeText: {
    color: colors.textDim,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 300,
  },
  welcomeButtons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  welcomeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  welcomePrimary: { backgroundColor: colors.accentDim, borderColor: colors.accent },
  welcomeButtonText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  welcomePrimaryText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
});
