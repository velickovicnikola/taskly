import { contrast, luminance, mixColors } from './colorUtils';
import { api } from './api';

const STORAGE_KEY = 'taskly_theme';
const CUSTOM_KEY = 'taskly_custom_theme';
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const media = window.matchMedia('(prefers-color-scheme: dark)');

// Colored themes, each color has a lighter and a darker version.
//   mode: 'light' or 'dark'
//   h, s: hue and saturation of backgrounds and text
//   d: page lightness (dark themes only)
//   ah, asat, al: hue, saturation and lightness of the accent (buttons, links, highlights)
const PALETTES = [
  {
    key: 'red',
    label: 'Red',
    lighter: { mode: 'light', h: 355, s: 65, ah: 354, asat: 70, al: 42 },
    darker: { mode: 'dark', h: 355, s: 30, d: 9, ah: 354, asat: 68, al: 46 },
  },
  {
    key: 'blue',
    label: 'Blue',
    lighter: { mode: 'light', h: 214, s: 75, ah: 217, asat: 80, al: 44 },
    darker: { mode: 'dark', h: 220, s: 40, d: 10, ah: 217, asat: 80, al: 48 },
  },
  {
    key: 'purple',
    label: 'Purple',
    lighter: { mode: 'light', h: 305, s: 55, ah: 300, asat: 50, al: 42 },
    darker: { mode: 'dark', h: 280, s: 35, d: 10, ah: 280, asat: 55, al: 50 },
  },
  {
    key: 'black',
    label: 'Black',
    lighter: { mode: 'dark', h: 0, s: 0, d: 13, ah: 0, asat: 0, al: 42, note: 'Charcoal' },
    darker: { mode: 'dark', h: 0, s: 0, d: 2, ah: 0, asat: 0, al: 40, note: 'Pure black' },
  },
  {
    key: 'yellow',
    label: 'Yellow',
    lighter: { mode: 'light', h: 48, s: 90, ah: 42, asat: 95, al: 30 },
    darker: { mode: 'dark', h: 45, s: 40, d: 9, ah: 42, asat: 90, al: 32 },
  },
  {
    key: 'green',
    label: 'Green',
    lighter: { mode: 'light', h: 140, s: 45, ah: 152, asat: 62, al: 30 },
    darker: { mode: 'dark', h: 150, s: 30, d: 9, ah: 152, asat: 55, al: 33 },
  },
  {
    key: 'orange',
    label: 'Orange',
    lighter: { mode: 'light', h: 28, s: 90, ah: 24, asat: 90, al: 42 },
    darker: { mode: 'dark', h: 25, s: 40, d: 9, ah: 24, asat: 85, al: 44 },
  },
  {
    key: 'gray',
    label: 'Gray',
    lighter: { mode: 'light', h: 220, s: 8, ah: 220, asat: 12, al: 38 },
    darker: { mode: 'dark', h: 220, s: 6, d: 11, ah: 220, asat: 10, al: 40 },
  },
  {
    key: 'brown',
    label: 'Brown',
    lighter: { mode: 'light', h: 32, s: 40, ah: 25, asat: 50, al: 32 },
    darker: { mode: 'dark', h: 25, s: 28, d: 9, ah: 25, asat: 45, al: 36 },
  },
];

const COLORED = PALETTES.flatMap((palette) =>
  ['lighter', 'darker'].map((variant) => {
    const params = palette[variant];
    return {
      id: `${palette.key}-${variant}`,
      group: palette.key,
      label: palette.label,
      variant: variant === 'lighter' ? 'Lighter' : 'Darker',
      note: params.note,
      mode: params.mode,
      params,
    };
  })
);

export const THEMES = [
  { id: 'light', label: 'Light', mode: 'light', preview: ['#f1f5f9', '#ffffff', '#059669'] },
  { id: 'dark', label: 'Dark', mode: 'dark', preview: ['#0f172a', '#1e293b', '#059669'] },
  ...COLORED,
];

export const COLOR_GROUPS = PALETTES.map((palette) => ({
  key: palette.key,
  label: palette.label,
  themes: COLORED.filter((t) => t.group === palette.key),
}));

// Three colors (page, card, accent) for the preview dots in Settings
export function previewColors(theme) {
  if (!theme.params) return theme.preview;
  const { mode, h, s, d = 0, ah, asat, al } = theme.params;

  if (mode === 'light') {
    return [`hsl(${h} ${s}% 94%)`, `hsl(${h} ${s * 0.4}% 99%)`, `hsl(${ah} ${asat}% ${al}%)`];
  }
  return [`hsl(${h} ${s}% ${d}%)`, `hsl(${h} ${s}% ${d + 6}%)`, `hsl(${ah} ${asat}% ${al}%)`];
}

// The colors of the active custom theme are cached here, so it can be applied before login/API calls
function loadCustomCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_KEY));
    if (
      saved &&
      HEX_COLOR.test(saved.primary) &&
      HEX_COLOR.test(saved.secondary) &&
      HEX_COLOR.test(saved.text)
    ) {
      return saved;
    }
  } catch {
    // no valid cache
  }
  return null;
}

// A theme id ('light', 'dark', 'red-lighter', 'custom:12', ...) or 'system' to follow the device
export function getTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'system' || THEMES.some((t) => t.id === saved)) return saved;
    if (saved && saved.startsWith('custom:') && loadCustomCache()) return saved;
  } catch {
    // storage not available, fall back to the default
  }
  return 'light';
}

const VARIABLES = [
  '--h',
  '--s',
  '--d',
  '--ah',
  '--asat',
  '--al',
  '--c-page',
  '--c-surface',
  '--c-field',
  '--c-text',
  '--c-primary',
  '--c-on-primary',
  '--c-accent-text',
];

function resetRoot(root) {
  VARIABLES.forEach((name) => root.style.removeProperty(name));
  delete root.dataset.gen;
  delete root.dataset.custom;
}

// Applies colors picked by the user: primary (buttons, links), secondary (backgrounds), text
export function previewCustomTheme({ primary, secondary, text }) {
  if (![primary, secondary, text].every((color) => HEX_COLOR.test(color))) return;

  const root = document.documentElement;
  resetRoot(root);

  // Text darker than the background means a light theme, otherwise a dark one
  const dark = luminance(secondary) < luminance(text);
  const surface = mixColors(secondary, '#ffffff', dark ? 0.07 : 0.6);
  const field = dark ? secondary : surface;
  const onPrimary = luminance(primary) > 0.45 ? '#111827' : '#ffffff';

  // Accent text sits on cards: move it toward the text color until it is readable
  let accentText = primary;
  for (let i = 0; i < 10 && contrast(accentText, surface) < 3.5; i++) {
    accentText = mixColors(accentText, text, 0.15);
  }

  root.dataset.theme = 'custom';
  root.dataset.mode = dark ? 'dark' : 'light';
  root.dataset.custom = '';
  root.style.setProperty('--c-page', secondary);
  root.style.setProperty('--c-surface', surface);
  root.style.setProperty('--c-field', field);
  root.style.setProperty('--c-text', text);
  root.style.setProperty('--c-primary', primary);
  root.style.setProperty('--c-on-primary', onPrimary);
  root.style.setProperty('--c-accent-text', accentText);
}

export function applyTheme(id) {
  let key = id;

  if (key.startsWith('custom:')) {
    const custom = loadCustomCache();
    if (custom) {
      previewCustomTheme(custom);
      return;
    }
    key = 'light';
  }

  const resolved = key === 'system' ? (media.matches ? 'dark' : 'light') : key;
  const theme = THEMES.find((t) => t.id === resolved) || THEMES[0];
  const root = document.documentElement;

  resetRoot(root);
  root.dataset.theme = theme.id;
  root.dataset.mode = theme.mode;

  if (theme.params) {
    const p = theme.params;
    root.dataset.gen = '';
    root.style.setProperty('--h', String(p.h));
    root.style.setProperty('--s', `${p.s}%`);
    root.style.setProperty('--d', `${p.d ?? 0}%`);
    root.style.setProperty('--ah', String(p.ah));
    root.style.setProperty('--asat', `${p.asat}%`);
    root.style.setProperty('--al', `${p.al}%`);
  }
}

// For custom themes pass the theme object ({ primary, secondary, text }) as the second argument
export function setTheme(id, customTheme) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
    if (customTheme) {
      localStorage.setItem(
        CUSTOM_KEY,
        JSON.stringify({
          id: customTheme.id,
          primary: customTheme.primary,
          secondary: customTheme.secondary,
          text: customTheme.text,
        })
      );
    } else if (!id.startsWith('custom:')) {
      localStorage.removeItem(CUSTOM_KEY);
    }
  } catch {
    // storage not available, the theme just won't be remembered
  }
  applyTheme(id);
}

// Custom themes belong to the account that created them, so logging out switches back to Light
// On logout the app goes back to the default theme (the account keeps its own theme on the server)
export function resetTheme() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(CUSTOM_KEY);
  } catch {
    // storage not available, ignore
  }
  applyTheme('light');
}

// Remembers the chosen theme in the logged-in account (it is restored after the next login)
export function saveActiveTheme(id) {
  api('/themes/active', { method: 'PUT', body: { theme: id } }).catch((err) =>
    console.error('Could not save the theme:', err.message)
  );
}

// While "system" is selected, follow the device when it switches between light and dark
media.addEventListener('change', () => {
  if (getTheme() === 'system') applyTheme('system');
});