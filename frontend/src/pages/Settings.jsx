import { useState } from 'react';
import { useSelector } from 'react-redux';
import Navbar from '../components/Navbar';
import { COLOR_GROUPS, getTheme, previewColors, setTheme } from '../theme';

const BASIC = [
  { id: 'light', label: 'Light', description: 'Bright background', colors: ['#f1f5f9', '#ffffff', '#059669'] },
  { id: 'dark', label: 'Dark', description: 'Easier on the eyes at night', colors: ['#0f172a', '#1e293b', '#059669'] },
  { id: 'system', label: 'System', description: 'Follow your device setting', colors: null },
];

function ThemeTile({ active, onClick, title, subtitle, colors }) {
  return (
    <button
      onClick={onClick}
      className={`text-left rounded-xl border-2 p-3 ${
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

  function choose(id) {
    setTheme(id);
    setThemeState(id);
  }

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