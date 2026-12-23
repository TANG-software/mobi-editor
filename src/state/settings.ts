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
  autoSave: false,
  showLineNumbers: true,
};

interface SettingsState extends SettingsData {
  hydrated: boolean;
  hydrate: () => void;
  set: <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => void;
  reset: () => void;
}

const STORAGE_KEY = 'settings.json';

export const useSettings = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  hydrated: false,

  hydrate: () => {
    if (get().hydrated) return;
    const stored = loadJson<SettingsData>(STORAGE_KEY, DEFAULT_SETTINGS);
    set({ ...stored, hydrated: true });
  },

  set: (key, value) => {
    set({ [key]: value } as Pick<SettingsState, typeof key>);
    const { fontSize, tabSize, wordWrap, theme, autoSave, showLineNumbers } = get();
    saveJson(STORAGE_KEY, { fontSize, tabSize, wordWrap, theme, autoSave, showLineNumbers });
  },

  reset: () => {
    set({ ...DEFAULT_SETTINGS });
    saveJson(STORAGE_KEY, DEFAULT_SETTINGS);
  },
}));
