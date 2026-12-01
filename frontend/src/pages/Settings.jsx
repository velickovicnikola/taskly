import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../api';
import Navbar from '../components/Navbar';
import ColorPicker from '../components/ColorPicker';
import { contrast } from '../colorUtils';
import {
  COLOR_GROUPS,
  applyTheme,
  getTheme,
  previewColors,
  previewCustomTheme,
  saveActiveTheme,
  setTheme,
} from '../theme';

const BASIC = [
  { id: 'light', label: 'Light', description: 'Bright background', colors: ['#f1f5f9', '#ffffff', '#059669'] },
  { id: 'dark', label: 'Dark', description: 'Easier on the eyes at night', colors: ['#0f172a', '#1e293b', '#059669'] },
  { id: 'system', label: 'System', description: 'Follow your device setting', colors: null },
];

const NEW_THEME = { id: null, name: '', primary: '#7c3aed', secondary: '#f5f3ff', text: '#1e1b4b' };

const fromApi = (t) => ({
  id: t.id,
  name: t.name,
  primary: t.primary_color,
  secondary: t.secondary_color,
  text: t.text_color,
});

function ThemeTile({ active, onClick, title, subtitle, colors }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-xl border-2 p-3 ${
        active ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:bg-slate-50'
      }`}
    >
      {colors && (
        <span className="flex gap-1 mb-2">
          {colors.map((color, index) => (
            <span
              key={index}
              className="h-5 w-5 rounded-full border border-black/10"
              style={{ backgroundColor: color }}
            />
          ))}
        </span>
      )}
      <span className="block text-sm font-medium text-slate-800">{title}</span>
      {subtitle && <span className="block text-xs text-slate-500">{subtitle}</span>}
    </button>
  );
}

export default function Settings() {
  const user = useSelector((state) => state.auth.user);
  const [theme, setThemeState] = useState(getTheme());
  const [customThemes, setCustomThemes] = useState([]);
  const [editing, setEditing] = useState(null); // { id, name, primary, secondary, text, key }
  const [error, setError] = useState(null);

  // Loads the custom themes of this account and keeps the active one in sync
  const loadCustom = useCallback(async () => {
    try {
      const data = await api('/themes');
      const list = data.themes.map(fromApi);
      setCustomThemes(list);

      const active = getTheme();
      if (active.startsWith('custom:')) {
        const found = list.find((t) => `custom:${t.id}` === active);
        if (found) {
          setTheme(active, found);
        } else {
          setTheme('light');
          setThemeState('light');
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadCustom();
  }, [loadCustom]);

  function choose(id, custom) {
    setTheme(id, custom);
    setThemeState(id);
    saveActiveTheme(id); // remembered for this account
  }

  function startEditor(source) {
    const next = { ...source, key: Date.now() };
    setEditing(next);
    setError(null);
    previewCustomTheme(next);
  }

  // Every change is shown live on the whole app
  function updateEditing(changes) {
    const next = { ...editing, ...changes };
    setEditing(next);
    previewCustomTheme(next);
  }

  function cancelEditor() {
    setEditing(null);
    applyTheme(getTheme());
  }

  async function saveTheme() {
    if (!editing.name.trim()) {
      setError('Give your theme a name');
      return;
    }

    const body = {
      name: editing.name.trim(),
      primary_color: editing.primary,
      secondary_color: editing.secondary,
      text_color: editing.text,
    };

    try {
      const data = editing.id
        ? await api(`/themes/${editing.id}`, { method: 'PUT', body })
        : await api('/themes', { method: 'POST', body });

      const saved = fromApi(data.theme);
      setEditing(null);
      setError(null);
      choose(`custom:${saved.id}`, saved); // the saved theme becomes the active one
      await loadCustom();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTheme(t) {
    if (!window.confirm(`Delete the theme "${t.name}"?`)) return;

    try {
      await api(`/themes/${t.id}`, { method: 'DELETE' });
      if (theme === `custom:${t.id}`) choose('light');
      await loadCustom();
    } catch (err) {
      setError(err.message);
    }
  }

  const lowContrast = editing && contrast(editing.text, editing.secondary) < 4.5;

  return (
    <div className="min-h-screen bg-slate-100">
      <Navbar />
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        <h1 className="text-2xl font-bold text-slate-800">Settings</h1>

        <section className="bg-white rounded-2xl shadow-sm p-5">
          <h2 className="font-semibold text-slate-800 mb-1">Appearance</h2>
          <p className="text-sm text-slate-500 mb-4">
            Choose how Taskly looks. This is remembered in this browser.
          </p>

          <div className="grid sm:grid-cols-3 gap-3 mb-6">
            {BASIC.map((option) => (
              <ThemeTile
                key={option.id}
                active={theme === option.id}
                onClick={() => choose(option.id)}
                title={option.label}
                subtitle={option.description}
                colors={option.colors}
              />
            ))}
          </div>

          <h3 className="text-sm font-semibold text-slate-700 mb-3">Color themes</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {COLOR_GROUPS.map((group) => (
              <div key={group.key} className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-700 mb-2">{group.label}</p>
                <div className="grid grid-cols-2 gap-2">
                  {group.themes.map((t) => (
                    <ThemeTile
                      key={t.id}
                      active={theme === t.id}
                      onClick={() => choose(t.id)}
                      title={t.variant}
                      subtitle={t.note}
                      colors={previewColors(t)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-2xl shadow-sm p-5">
          <h2 className="font-semibold text-slate-800 mb-1">Your custom themes</h2>
          <p className="text-sm text-slate-500 mb-4">
            Pick your own colors. Saved themes are kept in your account, so you can choose them again
            any time.
          </p>

          {error && (
            <div className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2 mb-4">{error}</div>
          )}

          {customThemes.length === 0 && !editing && (
            <p className="text-sm text-slate-400 mb-4">You have not created a custom theme yet.</p>
          )}

          {customThemes.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
              {customThemes.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <ThemeTile
                    active={theme === `custom:${t.id}`}
                    onClick={() => choose(`custom:${t.id}`, t)}
                    title={t.name}
                    colors={[t.secondary, t.primary, t.text]}
                  />
                  <div className="flex gap-4 text-xs">
                    <button
                      onClick={() => startEditor(t)}
                      className="text-slate-500 hover:text-emerald-600"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteTheme(t)}
                      className="text-slate-500 hover:text-red-500"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!editing && (
            <button
              onClick={() => startEditor(NEW_THEME)}
              className="rounded-lg bg-emerald-600 text-white px-4 py-2 text-sm font-medium hover:bg-emerald-700"
            >
              + Create custom theme
            </button>
          )}

                    {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault(); // Enter in any text field saves the theme
                saveTheme();
              }}
              className="rounded-xl border border-slate-200 p-4 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Theme name</label>
                <input
                  value={editing.name}
                  onChange={(e) => updateEditing({ name: e.target.value })}
                  maxLength={40}
                  placeholder="e.g. Sunset"
                  className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid md:grid-cols-3 gap-6">
                <ColorPicker
                  key={`${editing.key}-primary`}
                  label="Primary color"
                  hint="Strong color: buttons, links, highlights"
                  value={editing.primary}
                  onChange={(hex) => updateEditing({ primary: hex })}
                />
                <ColorPicker
                  key={`${editing.key}-secondary`}
                  label="Secondary color"
                  hint="Soft color: backgrounds"
                  value={editing.secondary}
                  onChange={(hex) => updateEditing({ secondary: hex })}
                />
                <ColorPicker
                  key={`${editing.key}-text`}
                  label="Text color"
                  hint="Letters and numbers"
                  value={editing.text}
                  onChange={(hex) => updateEditing({ text: hex })}
                />
              </div>

              {lowContrast && (
                <p className="text-sm text-amber-700">
                  The text and background colors are very close, so the text may be hard to read.
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 text-white px-4 py-2 text-sm font-medium hover:bg-emerald-700"
                >
                  {editing.id ? 'Save changes' : 'Save theme'}
                </button>
                <button
                  type="button"
                  onClick={cancelEditor}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="bg-white rounded-2xl shadow-sm p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Account</h2>
          <dl className="text-sm space-y-2">
            <div className="flex gap-4">
              <dt className="w-16 text-slate-500">Name</dt>
              <dd className="text-slate-800">{user.name}</dd>
            </div>
            <div className="flex gap-4">
              <dt className="w-16 text-slate-500">Email</dt>
              <dd className="text-slate-800">{user.email}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}