/** Vice Editor design tokens — VS Code "dark+" family, tuned for phones. */
export const colors = {
  bg: '#0d1117',
  bgDeep: '#010409',
  panel: '#161b22',
  panelAlt: '#1c2128',
  border: '#21262d',
  borderSoft: '#30363d',
  text: '#e6edf3',
  textDim: '#8b949e',
  textFaint: '#6e7681',
  accent: '#58a6ff',
  accentDim: '#1f6feb',
  danger: '#f85149',
  success: '#3fb950',
  warning: '#d29922',
  purple: '#bc8cff',
} as const;

export const lightColors = {
  ...colors,
  bg: '#ffffff',
  bgDeep: '#f6f8fa',
  panel: '#f6f8fa',
  panelAlt: '#eef1f4',
  border: '#d0d7de',
  borderSoft: '#d8dee4',
  text: '#1f2328',
  textDim: '#59636e',
  textFaint: '#818b98',
} as const;

export type Palette = typeof colors;

export const radius = { sm: 6, md: 10, lg: 14, xl: 20 } as const;

export const monoFont = 'monospace';
