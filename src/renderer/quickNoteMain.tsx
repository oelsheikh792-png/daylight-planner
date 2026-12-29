import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { X, Save, Check } from 'lucide-react';
import type { NoteColor } from '@shared/types';
import './styles/index.css';

const COLORS: { id: NoteColor; bg: string; ink: string }[] = [
  { id: 'butter', bg: '#fef9c3', ink: '#3f3406' },
  { id: 'blush', bg: '#ffe4e6', ink: '#4c111f' },
  { id: 'mint', bg: '#d1fae5', ink: '#064e3b' },
  { id: 'sky', bg: '#e0f2fe', ink: '#0c4a6e' },
  { id: 'lavender', bg: '#ede9fe', ink: '#3b0764' },
  { id: 'sand', bg: '#fef3c7', ink: '#451a03' },
];

const QuickNoteApp: React.FC = () => {
  const [noteId, setNoteId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState<NoteColor>('butter');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    return window.daylight.app.onQuickNotePayload((p) => {
      setNoteId(p.noteId);
      setTitle(p.title ?? '');
      setContent(p.content ?? '');
      setColor(p.color ?? 'butter');
      setSaved(false);
    });
  }, []);

  const palette = COLORS.find((c) => c.id === color) ?? COLORS[0];

  const handleSave = async () => {
    const ok = await window.daylight.app.saveQuickNote({ id: noteId, title, content, color });
    if (ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 1600);
    }
  };

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden transition-colors duration-300"
      style={{ background: palette.bg, color: palette.ink }}
    >
      <div className="drag-region flex items-center justify-between px-3 py-2 border-b border-black/10">
        <div className="no-drag flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c.id}
              onClick={() => setColor(c.id)}
              className={`w-4 h-4 rounded-full border ${
                color === c.id ? 'border-black/70 scale-110' : 'border-black/20'
              }`}
              style={{ background: c.bg }}
            />
          ))}
        </div>
        <span className="text-[11px] font-bold tracking-wide opacity-60">DAYLIGHT NOTE</span>
        <button
          onClick={() => window.daylight.app.closeQuickNote()}
          className="no-drag w-6 h-6 rounded-full hover:bg-black/10 flex items-center justify-center"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title..."
        className="bg-transparent outline-none px-4 pt-3 pb-1 text-base font-bold placeholder:opacity-45"
        autoFocus
      />

      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Jot something down..."
        className="bg-transparent outline-none px-4 py-2 flex-1 text-sm leading-relaxed resize-none placeholder:opacity-45"
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleSave();
        }}
      />

      <div className="px-3 py-2.5 flex items-center justify-between border-t border-black/10">
        <span className="text-[10px] opacity-55">Ctrl+Enter to save</span>
        <button
          onClick={handleSave}
          className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-black/80 text-white hover:bg-black flex items-center gap-1.5 active:scale-95 transition"
        >
          {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
          {saved ? 'Saved!' : 'Save'}
        </button>
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QuickNoteApp />
  </React.StrictMode>
);
