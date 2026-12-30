import React, { useRef, useState } from 'react';
import {
  Sparkles,
  Sun,
  Moon,
  Languages,
  Upload,
  HardDrive,
  Cloud,
  MapPin,
  Trash2,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { Language, LocalProfileMeta, ThemeMode, VaultData } from '@shared/types';
import { CITY_PRESETS } from '@shared/themes';
import {
  createAndEnterLocalProfile,
  deleteLocalProfile,
  listLocalProfiles,
  parseBackupJson,
  selectLocalProfile,
} from '../webAdapter';

interface WelcomeOnboardingProps {
  language: Language;
  themeMode: ThemeMode;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onStartVault: (vault: VaultData) => void;
  onOpenCloudSync: () => void;
}

export const WelcomeOnboarding: React.FC<WelcomeOnboardingProps> = ({
  language,
  themeMode,
  onToggleLanguage,
  onToggleTheme,
  onStartVault,
  onOpenCloudSync,
}) => {
  const isAr = language === 'ar';
  const [profiles, setProfiles] = useState<LocalProfileMeta[]>(() => listLocalProfiles());
  const [showCreateForm, setShowCreateForm] = useState<boolean>(() => listLocalProfiles().length === 0);
  const [displayName, setDisplayName] = useState('');
  const [cityIdx, setCityIdx] = useState(1); // Cairo default; user can pick any city
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const vault = await createAndEnterLocalProfile(displayName, cityIdx);
      onStartVault(vault);
    } catch (err: any) {
      setError(err?.message ?? (isAr ? 'تعذر بدء المخطط.' : 'Could not start planner.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSelectProfile = async (id: string) => {
    setError('');
    setBusy(true);
    try {
      const vault = await selectLocalProfile(id);
      onStartVault(vault);
    } catch (err: any) {
      setError(err?.message ?? (isAr ? 'تعذر تحميل الملف.' : 'Could not load profile.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProfile = (p: LocalProfileMeta) => {
    const label = p.name || (isAr ? 'ملف بدون اسم' : 'Unnamed profile');
    const msg = isAr
      ? `هل تريد حذف "${label}" من هذا المتصفح؟ لا يمكن التراجع إلا إذا كان لديك نسخة احتياطية.`
      : `Delete "${label}" from this browser? This cannot be undone unless you exported a backup.`;
    if (!confirm(msg)) return;
    const next = deleteLocalProfile(p.id);
    setProfiles(next);
    if (next.length === 0) setShowCreateForm(true);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    try {
      const raw = await file.text();
      const parsed = parseBackupJson(raw);
      const vault = await createAndEnterLocalProfile(parsed.profile.name, cityIdx, parsed);
      setNotice(isAr ? 'تم استيراد النسخة الاحتياطية بنجاح.' : 'Backup restored into a local profile.');
      onStartVault(vault);
    } catch (err: any) {
      setError(
        err?.message ??
          (isAr ? 'ملف النسخة الاحتياطية غير صالح.' : 'Invalid backup file. Choose a Daylight Planner .json export.')
      );
    }
  };

  return (
    <div className="relative z-20 h-full w-full flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Language & Theme Controls */}
      <div className="fixed top-4 end-4 flex items-center gap-2 z-30">
        <button
          type="button"
          onClick={onToggleLanguage}
          aria-label={language === 'en' ? 'Switch to Arabic' : 'Switch to English'}
          className="glass-pill h-10 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Languages className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>{language === 'en' ? 'العربية' : 'English'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={themeMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className="glass-pill h-10 w-10 rounded-full flex items-center justify-center cursor-pointer"
        >
          {themeMode === 'light' ? (
            <Moon className="w-4 h-4 text-slate-700" />
          ) : (
            <Sun className="w-4 h-4 text-amber-300" />
          )}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[480px] glass-card-strong overflow-hidden shadow-2xl"
      >
        {/* Atmospheric Scenic Header */}
        <div
          className="relative px-6 pt-7 pb-6 text-white overflow-hidden border-b border-white/10"
          style={{
            background:
              'radial-gradient(circle at 82% 22%, rgba(245, 158, 11, 0.22), transparent 48%), radial-gradient(circle at 18% 80%, rgba(16, 185, 129, 0.24), transparent 55%), linear-gradient(165deg, #0b101b 0%, #111a2b 100%)',
          }}
        >
          {/* Mini Harbour Window Lights Motif */}
          <div className="flex items-center justify-between mb-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/12 text-xs font-medium text-amber-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Daylight Planner</span>
            </div>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2 h-2.5 rounded-[2px] bg-amber-300 shadow-[0_0_8px_#fbbf24]" />
              <span className="w-2 h-2.5 rounded-[2px] bg-amber-200/90 shadow-[0_0_6px_#fde68a]" />
              <span className="w-2 h-2.5 rounded-[2px] bg-white/20" />
              <span className="w-2 h-2.5 rounded-[2px] bg-amber-300 shadow-[0_0_8px_#fbbf24]" />
            </div>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight leading-snug">
            {isAr ? 'خطّط يومك بهدوء ووضوح' : 'A calm place to plan your day'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
            {isAr
              ? 'كل مهمة تنجزها تضيء مشهدك الموسمي — مع مواقيت الصلاة، الدراسة، العادات والصحة.'
              : 'Every completed task lights up your seasonal scene, alongside prayers, study, habits, and health.'}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {/* Existing Local Profiles Picker (Shared Device Multi-Profile Support) */}
          {profiles.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'الملفات المحفوظة على هذا الجهاز' : 'Saved profiles on this device'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="text-xs font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'ملف جديد' : 'New profile'}</span>
                </button>
              </div>

              <div className="space-y-2 max-h-[188px] scroll-area pe-0.5">
                {profiles.map((p) => {
                  const title = p.name || (isAr ? 'مخطط شخصي (بدون اسم)' : 'Personal planner (unnamed)');
                  const initial = (p.name.trim()[0] || 'D').toUpperCase();
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] transition"
                    >
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSelectProfile(p.id)}
                        className="flex-1 flex items-center gap-3 text-start min-w-0 cursor-pointer"
                      >
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-slate-950 shrink-0"
                          style={{ background: p.avatarColor || '#10b981' }}
                        >
                          {initial}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold truncate">{title}</span>
                          <span className="block text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                            {p.city}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProfile(p)}
                        aria-label={isAr ? `حذف ${title}` : `Delete ${title}`}
                        className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-rose-500/15 hover:text-rose-400 transition shrink-0 cursor-pointer"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Simple Name-Only Welcome Form */}
          {showCreateForm && (
            <form onSubmit={handleCreate} className="space-y-3.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'اسم العرض (اختياري)' : 'Display name (optional)'}
                </span>
                <input
                  type="text"
                  autoFocus
                  maxLength={48}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اكتب اسمك أو اتركه فارغاً لتحية عامة'
                      : 'Enter your name, or leave blank for a neutral greeting'
                  }
                  className="glass-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold flex items-center gap-1" style={{ color: 'var(--ink-secondary)' }}>
                  <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{isAr ? 'المدينة (لمواقيت الصلاة والطقس)' : 'City for prayer times & weather'}</span>
                </span>
                <select
                  value={cityIdx}
                  onChange={(e) => setCityIdx(Number(e.target.value))}
                  className="glass-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
                >
                  {CITY_PRESETS.map((c, i) => (
                    <option key={c.city} value={i}>
                      {c.city}, {c.country}
                    </option>
                  ))}
                </select>
              </label>

              {error && (
                <div
                  role="alert"
                  className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-500/12 border border-rose-500/25 rounded-xl px-3 py-2"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/25 rounded-xl px-3 py-2 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-xl text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.99] transition disabled:opacity-60 cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                {busy
                  ? isAr
                    ? 'جاري الفتح...'
                    : 'Opening...'
                  : isAr
                  ? 'ابدأ التخطيط'
                  : 'Start Planning'}
              </button>
            </form>
          )}

          {/* Secondary Actions: Import Backup + Optional Cross-Device Cloud Sync */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>{isAr ? 'استيراد نسخة احتياطية' : 'Import backup (.json)'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCloudSync}
              className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 text-sky-400" />
              <span>{isAr ? 'مزامنة سحابية (اختياري)' : 'Cloud sync (optional)'}</span>
            </button>
          </div>

          {/* Honest Local Storage & Non-Identity Explanation */}
          <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-start gap-2.5 text-[11px] leading-relaxed">
            <HardDrive className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div style={{ color: 'var(--ink-secondary)' }}>
              {isAr ? (
                <>
                  <b style={{ color: 'var(--ink-primary)' }}>أين تُحفظ بياناتي؟</b> تُحفظ تغييراتك تلقائياً في متصفح هذا الجهاز فقط ولا تتم مزامنتها بين الأجهزة إلا إذا فعّلت المزامنة السحابية الاختيارية. اسم العرض لتنظيم الملفات المحلية على الجهاز المشترك وليس إثبات هوية أو قفلاً أمنياً — احتفظ بنسخة احتياطية JSON لبياناتك المهمة.
                </>
              ) : (
                <>
                  <b style={{ color: 'var(--ink-primary)' }}>Where data is stored:</b> Changes save automatically in this browser on this device and do not sync across devices unless you connect optional Cloud Sync. A display name separates local profiles on a shared device and is not proof of identity — export a JSON backup anytime for safekeeping.
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
