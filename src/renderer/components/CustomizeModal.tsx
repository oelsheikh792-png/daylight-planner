import React from 'react';
import { Sparkles, Check, User, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import type { EnabledModules, VaultData } from '@shared/types';
import {
  ACCENT_PALETTES,
  CITY_PRESETS,
  DEFAULT_MODULES,
  MODULE_CATALOG,
} from '@shared/themes';
import { Modal } from './Modal';

interface CustomizeModalProps {
  open: boolean;
  onClose: () => void;
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

const PRESETS: { id: string; labelEn: string; labelAr: string; modules: EnabledModules }[] = [
  {
    id: 'full',
    labelEn: 'All-in-One',
    labelAr: 'الكل شامل',
    modules: { ...DEFAULT_MODULES },
  },
  {
    id: 'student',
    labelEn: 'Student & Finals',
    labelAr: 'طالب وامتحانات',
    modules: {
      week: true,
      exams: true,
      courses: true,
      gym: true,
      hydrationSleep: true,
      supplements: false,
      prayers: true,
      quran: false,
      football: true,
      notes: true,
      analytics: true,
    },
  },
  {
    id: 'fitness',
    labelEn: 'Health & Gym',
    labelAr: 'صحة وجيم',
    modules: {
      week: true,
      exams: false,
      courses: false,
      gym: true,
      hydrationSleep: true,
      supplements: true,
      prayers: false,
      quran: false,
      football: true,
      notes: true,
      analytics: true,
    },
  },
  {
    id: 'minimal',
    labelEn: 'Minimal Focus',
    labelAr: 'بسيط ومركز',
    modules: {
      week: true,
      exams: false,
      courses: false,
      gym: false,
      hydrationSleep: true,
      supplements: false,
      prayers: false,
      quran: false,
      football: false,
      notes: true,
      analytics: true,
    },
  },
];

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  open,
  onClose,
  vault,
  onUpdate,
}) => {
  const isAr = vault.settings.language === 'ar';
  const modules: EnabledModules = { ...DEFAULT_MODULES, ...(vault.settings.modules ?? {}) };

  const toggleModule = (key: keyof EnabledModules) => {
    onUpdate((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        modules: {
          ...DEFAULT_MODULES,
          ...(prev.settings.modules ?? {}),
          [key]: !(prev.settings.modules?.[key] ?? true),
        },
      },
    }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isAr ? 'خصّص لوحتك على مزاجك' : 'Customize Your Dashboard'}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {isAr
            ? 'الداشبورد عام ويناسب أي شخص — فعّل أو أخفِ أي قسم حسب استخدامك أنت أو صاحبك، وغيّر الاسم والمدينة والألوان فوراً.'
            : 'Built for anyone — toggle sections ON or OFF so every person (you, a friend, a student, or an athlete) sees only the tools they actually use.'}
        </p>

        {/* Name & City */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs space-y-1 block">
            <span className="font-semibold flex items-center gap-1" style={{ color: 'var(--ink-secondary)' }}>
              <User className="w-3.5 h-3.5" />
              {isAr ? 'الاسم المعروض' : 'Display Name'}
            </span>
            <input
              type="text"
              className="glass-input w-full px-3 py-2 text-sm font-semibold"
              value={vault.profile.name}
              onChange={(e) =>
                onUpdate((prev) => ({ ...prev, profile: { ...prev.profile, name: e.target.value } }))
              }
            />
          </label>
          <label className="text-xs space-y-1 block">
            <span className="font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
              {isAr ? 'المدينة' : 'City'}
            </span>
            <select
              className="glass-input w-full px-3 py-2 text-sm"
              value={CITY_PRESETS.findIndex((c) => c.city === vault.profile.city)}
              onChange={(e) => {
                const c = CITY_PRESETS[Number(e.target.value)];
                if (!c) return;
                onUpdate((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, city: c.city, country: c.country, latitude: c.lat, longitude: c.lon, prayerMethod: c.method },
                }));
              }}
            >
              {CITY_PRESETS.map((c, i) => (
                <option key={c.city} value={i}>
                  {c.city}, {c.country}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Color Theme Picker */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            {isAr ? 'ثيم الألوان (بما فيه العنابي V63)' : 'Accent Theme'}
          </div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ACCENT_PALETTES) as (keyof typeof ACCENT_PALETTES)[]).map((k) => {
              const p = ACCENT_PALETTES[k];
              const active = vault.settings.accentColor === k;
              return (
                <motion.button
                  key={k}
                  whileTap={{ scale: 0.94 }}
                  onClick={() =>
                    onUpdate((prev) => ({ ...prev, settings: { ...prev.settings, accentColor: k } }))
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition ${
                    active ? 'border-[var(--ink-primary)] bg-[var(--surface-hover)] shadow-sm' : 'border-transparent bg-[var(--surface-subtle)]'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full shadow-inner" style={{ background: p.light }} />
                  {isAr ? p.labelAr : p.labelEn}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* One-Click Profile Presets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              {isAr ? 'قوالب سريعة جاهزة' : 'Quick Layout Presets'}
            </span>
            <button
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, modules: { ...DEFAULT_MODULES } },
                }))
              }
              className="text-[11px] font-semibold inline-flex items-center gap-1 opacity-75 hover:opacity-100"
            >
              <RotateCcw className="w-3 h-3" /> {isAr ? 'إعادة الكل' : 'Reset'}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PRESETS.map((pr) => (
              <motion.button
                key={pr.id}
                whileTap={{ scale: 0.95 }}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, modules: { ...pr.modules } },
                  }))
                }
                className="p-2.5 rounded-2xl text-xs font-bold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] transition"
              >
                <Sparkles className="w-3.5 h-3.5 mx-auto mb-1" style={{ color: 'var(--accent)' }} />
                {isAr ? pr.labelAr : pr.labelEn}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Individual Module Switches */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            {isAr ? 'الأقسام الظاهرة في قائمتك' : 'Active Modules'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {MODULE_CATALOG.map((m) => {
              const enabled = modules[m.key];
              return (
                <motion.button
                  key={m.key}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => toggleModule(m.key)}
                  className={`p-3 rounded-2xl border text-start flex items-center justify-between gap-2 transition ${
                    enabled
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                      : 'bg-[var(--surface-subtle)] border-transparent opacity-65'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{isAr ? m.labelAr : m.labelEn}</div>
                    <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                      {isAr ? m.descAr : m.descEn}
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition ${
                      enabled ? 'text-white' : 'bg-slate-400/25'
                    }`}
                    style={enabled ? { background: 'var(--accent)' } : undefined}
                  >
                    {enabled && <Check className="w-3 h-3" strokeWidth={3} />}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-2xl text-xs font-bold text-white shadow-md"
          style={{ background: 'var(--accent)' }}
        >
          {isAr ? 'تم — احفظ الشكل الجديد' : 'Done — Apply My Layout'}
        </button>
      </div>
    </Modal>
  );
};
