import { useRef, useState } from 'react';
import { hexToHsv, hsvToHex } from '../colorUtils';

const clamp = (n) => Math.min(1, Math.max(0, n));

export default function ColorPicker({ label, hint, value, onChange }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hexText, setHexText] = useState(value);
  const areaRef = useRef(null);

  function update(next) {
    setHsv(next);
    const hex = hsvToHex(next);
    setHexText(hex);
    onChange(hex);
  }

  function pickFromPointer(e) {
    const rect = areaRef.current.getBoundingClientRect();
    update({
      h: hsv.h,
      s: clamp((e.clientX - rect.left) / rect.width),
      v: 1 - clamp((e.clientY - rect.top) / rect.height),
    });
  }

  function handleHexChange(e) {
    const text = e.target.value;
    setHexText(text);
    if (/^#[0-9a-fA-F]{6}$/.test(text)) {
      setHsv(hexToHsv(text));
      onChange(text.toLowerCase());
    }
  }

  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm font-medium text-slate-700">{label}</p>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
      </div>

      {/* Saturation (left to right) and brightness (bottom to top) of the chosen hue */}
      <div
        ref={areaRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pickFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) pickFromPointer(e);
        }}
        className="relative h-32 rounded-lg cursor-crosshair touch-none"
        style={{
          backgroundColor: `hsl(${hsv.h} 100% 50%)`,
          backgroundImage:
            'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
        }}
      >
        <span
          className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
        />
      </div>

      {/* Rainbow slider for the hue */}
      <input
        type="range"
        min="0"
        max="360"
        value={Math.round(hsv.h)}
        onChange={(e) => update({ ...hsv, h: Number(e.target.value) })}
        className="hue-slider w-full"
        aria-label={`${label} hue`}
      />

      <div className="flex items-center gap-2">
        <span
          className="h-8 w-8 shrink-0 rounded-lg border border-black/10"
          style={{ backgroundColor: hsvToHex(hsv) }}
        />
        <input
          value={hexText}
          onChange={handleHexChange}
          maxLength={7}
          spellCheck={false}
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
          aria-label={`${label} hex code`}
        />
      </div>
    </div>
  );
}