import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Languages,
  Sun,
  Moon,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { EnabledModules, Language, ThemeMode } from '@shared/types';
import { CITY_PRESETS, DEFAULT_MODULES } from '@shared/themes';

interface CloudAuthScreenProps {
  language: Language;
  themeMode: ThemeMode;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (payload: {
    email: string;
    password: string;
    name: string;
    cityIdx: number;
    modules: EnabledModules;
  }) => Promise<{ needsEmailConfirm: boolean }>;
  onContinueGuest: () => Promise<void>;
  onBackToLocal?: () => void;
}

const PRESETS: { id: string; labelEn: string; labelAr: string; modules: EnabledModules }[] = [
  { id: 'full', labelEn: 'All-in-One', labelAr: 'الكل شامل', modules: { ...DEFAULT_MODULES } },
  {
    id: 'student',
    labelEn: 'Student & Finals',
    labelAr: 'طالب وفاينال',
    modules: {
      week: true, exams: true, courses: true, gym: true, hydrationSleep: true,
      supplements: false, prayers: true, quran: false, football: true, notes: true,
    },
  },
  {
    id: 'fitness',
    labelEn: 'Health & Gym',
    labelAr: 'صحة وجيم',
    modules: {
      week: true, exams: false, courses: false, gym: true, hydrationSleep: true,
      supplements: true, prayers: false, quran: false, football: true, notes: true,
    },
  },
  {
    id: 'minimal',
    labelEn: 'Minimal',
    labelAr: 'بسيط',
    modules: {
      week: true, exams: false, courses: false, gym: false, hydrationSleep: true,
      supplements: false, prayers: false, quran: false, football: false, notes: true,
    },
  },
];

export const CloudAuthScreen: React.FC<CloudAuthScreenProps> = ({
  language,
  themeMode,
  onToggleLanguage,
  onToggleTheme,
  onSignIn,
  onSignUp,
  onContinueGuest,
  onBackToLocal,
}) => {
  const isAr = language === 'ar';
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [cityIdx, setCityIdx] = useState(1); // Cairo default
  const [presetId, setPresetId] = useState('full');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim().includes('@')) {
      setError(isAr ? 'أدخل بريداً إلكترونياً صحيحاً.' : 'Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError(isAr ? 'كلمة المرور 6 أحرف على الأقل.' : 'Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (tab === 'login') {
        await onSignIn(email.trim(), password);
      } else {
        const chosen = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
        const res = await onSignUp({
          email: email.trim(),
          password,
          name: name.trim(),
          cityIdx,
          modules: chosen.modules,
        });
        if (res.needsEmailConfirm) {
          setNotice(
            isAr
              ? 'تم إنشاء حسابك! افتح بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.'
              : 'Account created! Check your email inbox to confirm your account, then sign in.'
          );
          setTab('login');
        }
      }
    } catch (err: any) {
      setError(err?.message ?? (isAr ? 'حدث خطأ أثناء تسجيل الدخول.' : 'Authentication failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-20 h-full w-full flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <div className="fixed top-4 end-4 flex items-center gap-2 z-30">
        <button
          onClick={onToggleLanguage}
          className="glass-pill h-9 px-3 rounded-full text-xs font-bold flex items-center gap-1.5"
        >
          <Languages className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          {language === 'en' ? 'AR' : 'EN'}
        </button>
        <button
          onClick={onToggleTheme}
          className="glass-pill h-9 w-9 rounded-full flex items-center justify-center"
        >
          {themeMode === 'light' ? (
            <Moon className="w-4 h-4 text-indigo-500" />
          ) : (
            <Sun className="w-4 h-4 text-amber-400" />
          )}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        className="w-full max-w-lg glass-card-strong overflow-hidden shadow-2xl"
      >
        {/* Top Dark-First Emerald Header */}
        <div
          className="p-6 text-white text-center relative overflow-hidden border-b border-white/10"
          style={{ background: 'linear-gradient(160deg, #0d1412 0%, #06281f 100%)' }}
        >
          <div className="pointer-events-none absolute -top-12 -end-12 w-40 h-40 rounded-full bg-emerald-500/20 blur-2xl" />
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center mx-auto mb-3">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {isAr ? 'مزامنة Daylight السحابية' : 'Daylight Cloud Sync'}
          </h1>
          <p className="text-xs text-white/75 mt-1.5">
            {isAr
              ? 'اختياري: مزامنة مخططك بين الموبايل واللابتوب بحساب خاص'
              : 'Optional cross-device sync between your phone and computer'}
          </p>
        </div>

        <div className="p-6 space-y-4">
          {/* Login / Sign Up Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[var(--surface-subtle)]">
            <button
              type="button"
              onClick={() => { setTab('login'); setError(''); }}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                tab === 'login' ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white' : ''
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              {isAr ? 'تسجيل الدخول' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => { setTab('signup'); setError(''); }}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                tab === 'signup' ? 'bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white' : ''
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              {isAr ? 'حساب جديد' : 'Create Account'}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {tab === 'signup' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-xs block space-y-1">
                    <span className="font-semibold flex items-center gap-1" style={{ color: 'var(--ink-secondary)' }}>
                      <User className="w-3.5 h-3.5" />
                      {isAr ? 'اسمك' : 'Your Name'}
                    </span>
                    <input
                      type="text"
                      className="glass-input w-full px-3 py-2 text-sm"
                      placeholder={isAr ? 'اسم العرض (اختياري)' : 'Display name (optional)'}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label className="text-xs block space-y-1">
                    <span className="font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
                      {isAr ? 'المدينة' : 'City'}
                    </span>
                    <select
                      className="glass-input w-full px-3 py-2 text-sm"
                      value={cityIdx}
                      onChange={(e) => setCityIdx(Number(e.target.value))}
                    >
                      {CITY_PRESETS.map((c, i) => (
                        <option key={c.city} value={i}>
                          {c.city}, {c.country}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1" style={{ color: 'var(--ink-muted)' }}>
                    <Sparkles className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                    {isAr ? 'اختار شكل لوحتك (تقدر تعدله بعدين)' : 'Choose your starting layout (editable anytime)'}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {PRESETS.map((pr) => (
                      <button
                        type="button"
                        key={pr.id}
                        onClick={() => setPresetId(pr.id)}
                        className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border transition ${
                          presetId === pr.id
                            ? 'text-white border-transparent shadow-sm'
                            : 'bg-[var(--surface-subtle)] border-transparent'
                        }`}
                        style={presetId === pr.id ? { background: 'var(--accent)' } : undefined}
                      >
                        {isAr ? pr.labelAr : pr.labelEn}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <label className="text-xs block space-y-1">
              <span className="font-semibold flex items-center gap-1" style={{ color: 'var(--ink-secondary)' }}>
                <Mail className="w-3.5 h-3.5" />
                {isAr ? 'البريد الإلكتروني' : 'Email'}
              </span>
              <input
                type="email"
                className="glass-input w-full px-3.5 py-2.5 text-sm"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus={tab === 'login'}
              />
            </label>

            <label className="text-xs block space-y-1">
              <span className="font-semibold flex items-center gap-1" style={{ color: 'var(--ink-secondary)' }}>
                <Lock className="w-3.5 h-3.5" />
                {isAr ? 'كلمة المرور' : 'Password'}
              </span>
              <input
                type="password"
                className="glass-input w-full px-3.5 py-2.5 text-sm"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            {error && (
              <div className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-500/12 border border-rose-500/25 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            {notice && (
              <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/25 rounded-xl px-3 py-2 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-2xl text-sm font-bold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {busy ? '...' : tab === 'login' ? (isAr ? 'دخول لمخططك' : 'Sign In & Sync') : (isAr ? 'إنشاء حسابي' : 'Create My Workspace')}
            </button>
          </form>

          <div className="flex items-center gap-3 pt-1">
            <div className="h-px flex-1 bg-slate-400/25" />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
              {isAr ? 'أو' : 'OR'}
            </span>
            <div className="h-px flex-1 bg-slate-400/25" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (onBackToLocal) {
                onBackToLocal();
                return;
              }
              setBusy(true);
              try { await onContinueGuest(); } finally { setBusy(false); }
            }}
            className="w-full py-2.5 rounded-2xl text-xs font-bold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--glass-border)] transition active:scale-[0.98]"
          >
            {isAr ? 'العودة للملفات المحلية على هذا الجهاز' : 'Back to local profiles on this device'}
          </button>
          <p className="text-[10px] text-center" style={{ color: 'var(--ink-muted)' }}>
            {isAr
              ? 'وضع الضيف يحفظ على جهازك فقط — سجّل الدخول في أي وقت للمزامنة بين الموبايل واللابتوب.'
              : 'Guest mode saves locally on this device. Sign in anytime for live phone ↔ laptop sync.'}
          </p>
        </div>
      </motion.div>
    </div>
  );
};
