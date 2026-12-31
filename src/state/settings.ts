import { create } from 'zustand';
import { loadJson, saveJson } from '../lib/storage';

export interface SettingsData {
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  theme: 'dark' | 'light';
  autoSave: boolean;
  showLineNumbers: boolean;
}

export const DEFAULT_SETTINGS: SettingsData = {
  fontSize: 13,
  tabSize: 4,
  wordWrap: false,
  theme: 'dark',
  autoSave: true,
  showLineNumbers: true,
};

interface SettingsState extends SettingsData {
  hydrated: boolean;
  hydrate: () => void;
  set: <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => void;
  reset: () => void;
}

const STORAGE_KEY = 'settings.json';

/**
 * Settings schema version. v2 turns auto-save on for everyone who was on the
 * old default — without it, text typed before a kill never reached the disk.
 */
const SETTINGS_VERSION = 2;

type StoredSettings = SettingsData & { settingsVersion?: number };

export const useSettings = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  hydrated: false,

  hydrate: () => {
    if (get().hydrated) return;
    const stored = loadJson<StoredSettings>(STORAGE_KEY, DEFAULT_SETTINGS as StoredSettings);
    const migrated: StoredSettings =
      stored.settingsVersion === SETTINGS_VERSION
        ? stored
        : { ...stored, autoSave: true, settingsVersion: SETTINGS_VERSION };
    set({ ...migrated, hydrated: true });
    saveJson(STORAGE_KEY, migrated);
  },

  set: (key, value) => {
    set({ [key]: value } as Pick<SettingsState, typeof key>);
    const { fontSize, tabSize, wordWrap, theme, autoSave, showLineNumbers } = get();
    saveJson(STORAGE_KEY, {
      fontSize, tabSize, wordWrap, theme, autoSave, showLineNumbers, settingsVersion: SETTINGS_VERSION,
    });
  },

  reset: () => {
    set({ ...DEFAULT_SETTINGS });
    saveJson(STORAGE_KEY, DEFAULT_SETTINGS);
  },
}));
