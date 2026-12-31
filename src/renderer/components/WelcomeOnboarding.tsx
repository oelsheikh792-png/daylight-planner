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
  Lock,
  PlayCircle,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { Language, LocalProfileMeta, ThemeMode, VaultData } from '@shared/types';
import { CITY_PRESETS } from '@shared/themes';
import {
  createAndEnterLocalProfile,
  deleteLocalProfile,
  enterDemoWorkspace,
  listLocalProfiles,
  parseBackupJson,
  selectLocalProfile,
  unlockEncryptedLocalProfile,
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
  const [cityIdx, setCityIdx] = useState(0); // Cairo default
  const [unlockTarget, setUnlockTarget] = useState<LocalProfileMeta | null>(null);
  const [unlockPassphrase, setUnlockPassphrase] = useState('');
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

  const handleSelectProfile = async (p: LocalProfileMeta) => {
    setError('');
    if (p.encrypted) {
      setUnlockTarget(p);
      setUnlockPassphrase('');
      return;
    }
    setBusy(true);
    try {
      const vault = await selectLocalProfile(p.id);
      onStartVault(vault);
    } catch (err: any) {
      if (String(err?.message).includes('ENCRYPTED_PROFILE_REQUIRES_PASSPHRASE')) {
        setUnlockTarget(p);
      } else {
        setError(err?.message ?? (isAr ? 'تعذر تحميل الملف.' : 'Could not load profile.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockEncrypted = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget) return;
    setError('');
    setBusy(true);
    try {
      const vault = await unlockEncryptedLocalProfile(unlockTarget.id, unlockPassphrase);
      setUnlockTarget(null);
      setUnlockPassphrase('');
      onStartVault(vault);
    } catch {
      setError(isAr ? 'كلمة المرور غير صحيحة لفك تشفير الملف.' : 'Incorrect passphrase for encrypted profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnterDemo = async () => {
    setError('');
    setBusy(true);
    try {
      const demo = await enterDemoWorkspace();
      onStartVault({
        ...demo,
        settings: { ...demo.settings, language: isAr ? 'ar' : 'en' },
      });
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
    if (unlockTarget?.id === p.id) setUnlockTarget(null);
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
          <Languages className="w-4 h-4" strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
          <span>{language === 'en' ? 'العربية' : 'English'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={themeMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className="glass-pill h-10 w-10 rounded-full flex items-center justify-center cursor-pointer"
        >
          {themeMode === 'light' ? (
            <Moon className="w-4 h-4 text-slate-700" strokeWidth={1.9} />
          ) : (
            <Sun className="w-4 h-4 text-amber-300" strokeWidth={1.9} />
          )}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[496px] glass-card-strong overflow-hidden shadow-2xl my-auto"
      >
        {/* Atmospheric Scenic Header */}
        <div
          className="relative px-6 pt-7 pb-6 text-white overflow-hidden border-b border-white/10"
          style={{
            background:
              'radial-gradient(circle at 82% 22%, rgba(245, 158, 11, 0.22), transparent 48%), radial-gradient(circle at 18% 80%, rgba(16, 185, 129, 0.24), transparent 55%), linear-gradient(165deg, #090d16 0%, #10192b 100%)',
          }}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/12 text-xs font-medium text-emerald-200">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.9} />
              <span>Daylight Planner · MY LIFE OS</span>
            </div>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2 h-2.5 rounded-[2px] bg-amber-300 shadow-[0_0_8px_#fbbf24]" />
              <span className="w-2 h-2.5 rounded-[2px] bg-amber-200/90 shadow-[0_0_6px_#fde68a]" />
              <span className="w-2 h-2.5 rounded-[2px] bg-white/20" />
              <span className="w-2 h-2.5 rounded-[2px] bg-emerald-400 shadow-[0_0_8px_#10b981]" />
            </div>
          </div>

          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight leading-snug">
            {isAr ? 'مساحتك الشخصية لتنظيم يومك وحياتك' : 'A calm, clean workspace for your daily life'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
            {isAr
              ? 'ابدأ بملف نظيف تماماً بدون بيانات وهمية — للمهام، الدراسة، القرآن والأذكار، الصحة والمباريات.'
              : 'Start with a completely clean personal profile — tasks, university study, Quran & Azkar, health, and football.'}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {/* Encrypted Profile Passphrase Unlock Prompt */}
          {unlockTarget && (
            <form
              onSubmit={handleUnlockEncrypted}
              className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <Lock className="w-3.5 h-3.5" strokeWidth={1.9} />
                  {isAr
                    ? `فك تشفير ملف: ${unlockTarget.name || 'ملف مشفر'}`
                    : `Unlock encrypted profile: ${unlockTarget.name || 'Encrypted profile'}`}
                </span>
                <button
                  type="button"
                  onClick={() => setUnlockTarget(null)}
                  className="text-xs opacity-75 hover:opacity-100 cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
              <input
                type="password"
                autoFocus
                required
                value={unlockPassphrase}
                onChange={(e) => setUnlockPassphrase(e.target.value)}
                placeholder={isAr ? 'كلمة مرور التشفير (AES-GCM-256)' : 'Enter AES-GCM-256 vault passphrase'}
                className="glass-input w-full px-3.5 py-2.5 text-sm min-h-[44px]"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                {isAr ? 'فتح الملف المشفر' : 'Decrypt & Open Profile'}
              </button>
              {error && (
                <div
                  role="alert"
                  className="text-xs font-medium text-rose-300 bg-rose-500/15 rounded-xl px-3 py-2"
                >
                  {error}
                </div>
              )}
            </form>
          )}

          {/* Existing Local Profiles Picker */}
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
                  <UserPlus className="w-3.5 h-3.5" strokeWidth={1.9} />
                  <span>{isAr ? 'ملف جديد نظيف' : 'New clean profile'}</span>
                </button>
              </div>

              <div className="space-y-2">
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
                        onClick={() => handleSelectProfile(p)}
                        className="flex-1 flex items-center gap-3 text-start min-w-0 cursor-pointer"
                      >
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-slate-950 shrink-0"
                          style={{ background: p.avatarColor || '#10b981' }}
                        >
                          {initial}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-sm font-semibold break-words flex items-center gap-1.5">
                            <span>{title}</span>
                            {p.encrypted && <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          </span>
                          <span className="block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            {p.city} {p.encrypted ? (isAr ? '· مشفر AES-256' : '· AES-256 Encrypted') : ''}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProfile(p)}
                        aria-label={isAr ? `حذف ${title}` : `Delete ${title}`}
                        className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-rose-500/15 hover:text-rose-400 transition shrink-0 cursor-pointer"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.9} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Clean Name-Only Welcome Form */}
          {showCreateForm && (
            <form onSubmit={handleCreate} className="space-y-3.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'اسم العرض (اختياري)' : 'Display name (optional)'}
                </span>
                <input
                  type="text"
                  autoFocus
                  maxLength={64}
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
                  <MapPin className="w-3.5 h-3.5" strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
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
                  ? 'ابدأ بملف نظيف'
                  : 'Start Planning'}
              </button>
            </form>
          )}

          {/* Secondary Actions: Import Backup, Isolated Demo Mode, Optional Cloud Sync */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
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
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
              <span>{isAr ? 'استيراد JSON' : 'Import backup'}</span>
            </button>

            <button
              type="button"
              onClick={handleEnterDemo}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] flex items-center justify-center gap-1.5 transition cursor-pointer"
              title={
                isAr
                  ? 'فتح مساحة تجريبية منفصلة تماماً عن بياناتك الحقيقية'
                  : 'Explore an isolated sample workspace without mixing demo data into your real profiles'
              }
            >
              <PlayCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" strokeWidth={1.9} />
              <span>{isAr ? 'وضع تجريبي منفصل' : 'Try Demo Mode'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCloudSync}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 shrink-0 text-sky-400" strokeWidth={1.9} />
              <span>{isAr ? 'مزامنة سحابية' : 'Cloud Sync'}</span>
            </button>
          </div>

          {/* Security & Local Storage Disclosure */}
          <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-start gap-2.5 text-[11px] leading-relaxed">
            <HardDrive className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.9} style={{ color: 'var(--accent)' }} />
            <div style={{ color: 'var(--ink-secondary)' }}>
              {isAr ? (
                <>
                  <b style={{ color: 'var(--ink-primary)' }}>الخصوصية والتخزين:</b> تبدأ الملفات الجديدة فارغة ونظيفة وتُحفظ محلياً في متصفح جهازك فقط. اسم العرض ليس قفلاً أمنياً — يمكنك تفعيل تشفير AES-GCM-256 بكلمة مرور من الإعدادات أو ربط حساب المزامنة السحابية المحمي بـ Postgres RLS.
                </>
              ) : (
                <>
                  <b style={{ color: 'var(--ink-primary)' }}>Storage & security:</b> New profiles start empty and save locally in this browser on this device. Display names are not proof of identity — you can enable AES-GCM-256 passphrase encryption in Settings or sign in to optional Postgres-RLS Cloud Sync.
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
