import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Pin,
  Plus,
  Search,
  StickyNote,
  Tag,
  Trash2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { NoteColor, NoteItem, VaultData } from '@shared/types';
import { getT } from '@shared/i18n';
import { uid } from '@shared/defaults';

interface NotesViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

const NOTE_COLORS: NoteColor[] = [
  'butter',
  'blush',
  'mint',
  'sky',
  'lavender',
  'sand',
];

export const NotesView: React.FC<NotesViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);

  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newTagsText, setNewTagsText] = useState('');
  const [newColor, setNewColor] = useState<NoteColor>('butter');

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of vault.notes) {
      for (const tg of n.tags ?? []) {
        if (tg.trim()) set.add(tg.trim().toLowerCase());
      }
    }
    return [...set].sort();
  }, [vault.notes]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...vault.notes]
      .filter((n) => {
        if (
          activeTag !== 'all' &&
          !(n.tags ?? []).some((tg) => tg.toLowerCase() === activeTag)
        ) {
          return false;
        }
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          (n.tags ?? []).some((tg) => tg.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [vault.notes, query, activeTag]);

  const journalEntries = useMemo(
    () =>
      Object.entries(vault.journal)
        .filter(([, text]) => text.trim().length > 0)
        .sort(([a], [b]) => b.localeCompare(a)),
    [vault.journal]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() && !newContent.trim()) return;
    const tags = newTagsText
      .split(/[,#\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 8);
    const item: NoteItem = {
      id: uid('note'),
      title: newTitle.trim() || (isAr ? 'ملاحظة' : 'Note'),
      content: newContent.trim(),
      color: newColor,
      pinned: false,
      tags,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    onUpdate((prev) => ({ ...prev, notes: [item, ...prev.notes] }));
    setNewTitle('');
    setNewContent('');
    setNewTagsText('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            {t.notes.title}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            {/Electron/i.test(navigator.userAgent) ? t.notes.shortcutTip : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 opacity-50" />
            <input
              type="search"
              className="glass-input ps-8 pe-3 py-1.5 text-xs w-48 sm:w-56 min-h-[38px]"
              placeholder={t.common.search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            onClick={() =>
              window.daylight.app.openQuickNote({
                title: '',
                content: '',
                color: newColor,
              })
            }
            className="min-h-[38px] px-4 py-2 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t.notes.popOut}</span>
          </button>
        </div>
      </div>

      {/* Tag Filter Strip */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 opacity-60 me-1" />
          <button
            type="button"
            onClick={() => setActiveTag('all')}
            className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
              activeTag === 'all' ? 'bg-[var(--accent)] text-white' : 'glass-pill'
            }`}
          >
            {t.common.all}
          </button>
          {allTags.map((tg) => (
            <button
              key={tg}
              type="button"
              onClick={() => setActiveTag(tg)}
              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                activeTag === tg ? 'bg-[var(--accent)] text-white' : 'glass-pill'
              }`}
            >
              #{tg}
            </button>
          ))}
        </div>
      )}

      {/* Create Smart Sticky Note */}
      <form onSubmit={handleAdd} className="glass-card p-4 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            className="glass-input flex-1 min-w-[200px] px-3 py-2 text-sm font-semibold"
            placeholder={isAr ? 'عنوان الملاحظة...' : 'Note title...'}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <input
            type="text"
            className="glass-input w-48 px-3 py-2 text-xs"
            placeholder={isAr ? 'وسوم: #مذاكرة #فكرة' : 'Tags: #study #ideas'}
            value={newTagsText}
            onChange={(e) => setNewTagsText(e.target.value)}
          />
          <div className="flex items-center gap-1.5">
            {NOTE_COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setNewColor(c)}
                aria-label={`Color ${c}`}
                className={`w-6 h-6 rounded-full note-${c} border-2 transition cursor-pointer ${
                  newColor === c
                    ? 'border-slate-900 dark:border-white scale-110'
                    : 'border-transparent'
                }`}
              />
            ))}
          </div>
        </div>
        <textarea
          rows={3}
          className="glass-input w-full p-3 text-sm resize-y"
          placeholder={isAr ? 'اكتب ملاحظاتك هنا...' : 'Jot down anything...'}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.notes.newNote}</span>
          </button>
        </div>
      </form>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="glass-card p-8 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
          {t.common.noItems}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredNotes.map((n) => (
            <motion.div
              key={n.id}
              layout
              className={`note-${n.color} rounded-2xl p-4 shadow-md border border-white/40 dark:border-white/10 flex flex-col gap-2 min-h-[180px]`}
            >
              <div className="flex items-start justify-between gap-2">
                <input
                  type="text"
                  value={n.title}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      notes: prev.notes.map((x) =>
                        x.id === n.id
                          ? { ...x, title: e.target.value, updatedAt: Date.now() }
                          : x
                      ),
                    }))
                  }
                  className="bg-transparent outline-none font-bold text-sm flex-1 min-w-0"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        notes: prev.notes.map((x) =>
                          x.id === n.id ? { ...x, pinned: !x.pinned } : x
                        ),
                      }))
                    }
                    className={`p-1 rounded-lg cursor-pointer ${
                      n.pinned ? 'bg-black/15' : 'opacity-60 hover:opacity-100'
                    }`}
                    title={t.notes.pin}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      window.daylight.app.openQuickNote({
                        noteId: n.id,
                        title: n.title,
                        content: n.content,
                        color: n.color,
                      })
                    }
                    className="p-1 rounded-lg opacity-60 hover:opacity-100 cursor-pointer"
                    title={t.notes.popOut}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        notes: prev.notes.filter((x) => x.id !== n.id),
                      }))
                    }
                    aria-label="Delete note"
                    className="p-1 rounded-lg opacity-60 hover:opacity-100 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                value={n.content}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    notes: prev.notes.map((x) =>
                      x.id === n.id
                        ? { ...x, content: e.target.value, updatedAt: Date.now() }
                        : x
                    ),
                  }))
                }
                className="bg-transparent outline-none text-xs leading-relaxed resize-none flex-1"
              />

              {(n.tags ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {n.tags.map((tg) => (
                    <span
                      key={tg}
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/10"
                    >
                      #{tg}
                    </span>
                  ))}
                </div>
              )}

              <div className="text-[10px] opacity-60 tabular">
                {new Date(n.updatedAt).toLocaleString()}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* One Line a Day History */}
      {journalEntries.length > 0 && (
        <div className="glass-card p-4 space-y-2.5">
          <div
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--ink-muted)' }}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>{t.notes.journal}</span>
          </div>
          <div className="space-y-1.5 max-h-[240px] scroll-area">
            {journalEntries.map(([date, line]) => (
              <div
                key={date}
                className="p-2.5 rounded-xl bg-[var(--surface-subtle)] flex items-baseline gap-3 text-xs"
              >
                <span className="tabular font-bold shrink-0 opacity-70">
                  {date}
                </span>
                <span>{line}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};
