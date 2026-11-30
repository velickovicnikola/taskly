const STORAGE_KEY = 'taskly_theme';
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

// A theme id, or 'system' to follow the device
export function getTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'system' || THEMES.some((t) => t.id === saved)) return saved;
  } catch {
    // storage not available, fall back to the default
  }
  return 'light';
}

const VARIABLES = ['--h', '--s', '--d', '--ah', '--asat', '--al'];

export function applyTheme(id) {
  const resolved = id === 'system' ? (media.matches ? 'dark' : 'light') : id;
  const theme = THEMES.find((t) => t.id === resolved) || THEMES[0];
  const root = document.documentElement;

  root.dataset.theme = theme.id;
  root.dataset.mode = theme.mode;
  VARIABLES.forEach((name) => root.style.removeProperty(name));

  if (theme.params) {
    const p = theme.params;
    root.dataset.gen = '';
    root.style.setProperty('--h', String(p.h));
    root.style.setProperty('--s', `${p.s}%`);
    root.style.setProperty('--d', `${p.d ?? 0}%`);
    root.style.setProperty('--ah', String(p.ah));
    root.style.setProperty('--asat', `${p.asat}%`);
    root.style.setProperty('--al', `${p.al}%`);
  } else {
    delete root.dataset.gen;
  }
}

export function setTheme(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // storage not available, the theme just won't be remembered
  }
  applyTheme(id);
}

// While "system" is selected, follow the device when it switches between light and dark
media.addEventListener('change', () => {
  if (getTheme() === 'system') applyTheme('system');
});