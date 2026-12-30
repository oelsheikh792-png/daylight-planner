import React, { useState } from 'react';
import { Lock, ShieldCheck, Sun, Moon, KeyRound, Hash, Languages } from 'lucide-react';
import { motion } from 'framer-motion';
import type { AuthStatus, Language, ThemeMode, VaultData } from '@shared/types';
import { getT } from '@shared/i18n';
import { CITY_PRESETS } from '@shared/themes';

interface AuthScreenProps {
  status: AuthStatus;
  language: Language;
  themeMode: ThemeMode;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onAuthenticated: (status: AuthStatus, vault: VaultData) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  status,
  language,
  themeMode,
  onToggleLanguage,
  onToggleTheme,
  onAuthenticated,
}) => {
  const t = getT(language);
  const [name, setName] = useState('');
  const [cityIdx, setCityIdx] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState<'pin' | 'password'>(status.hasPin ? 'pin' : 'password');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError(language === 'ar' ? 'كلمة المرور 6 أحرف على الأقل' : 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPw) {
      setError(language === 'ar' ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match.');
      return;
    }
    if (pin && !/^\d{4,6}$/.test(pin)) {
      setError(language === 'ar' ? 'رمز PIN يجب أن يكون 4 إلى 6 أرقام' : 'PIN must be 4–6 digits.');
      return;
    }
    const city = CITY_PRESETS[cityIdx] ?? CITY_PRESETS[0];
    setBusy(true);
    try {
      const res = await window.daylight.auth.setup({
        password,
        pin: pin || undefined,
        name: name.trim(),
        city: city.city,
        country: city.country,
        lat: city.lat,
        lon: city.lon,
        method: city.method,
      });
      onAuthenticated(res.status, res.vault);
    } catch (err: any) {
      setError(err?.message ?? 'Setup failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res =
        mode === 'pin' && status.hasPin
          ? await window.daylight.auth.unlockPin(pin)
          : await window.daylight.auth.unlockPassword(password);
      onAuthenticated(res.status, res.vault);
    } catch (err: any) {
      setError(err?.message ?? 'Incorrect credentials.');
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-20 h-full w-full flex flex-col items-center justify-center p-6">
      {/* Subtle top-right toggle pills */}
      <div className="fixed top-4 end-4 flex items-center gap-2">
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
          {themeMode === 'light' ? <Moon className="w-4 h-4 text-indigo-500" /> : <Sun className="w-4 h-4 text-amber-400" />}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 210, damping: 24 }}
        className="glass-card-strong w-full max-w-md p-7"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg mb-3.5"
            style={{ background: 'linear-gradient(135deg, #2563eb 0%, #f59e0b 100%)' }}
          >
            {status.initialized ? (
              <Lock className="w-6.5 h-6.5 text-white" />
            ) : (
              <ShieldCheck className="w-7 h-7 text-white" />
            )}
          </div>
          <h1 className="font-display text-3xl font-semibold">
            {status.initialized ? t.auth.unlockTitle : t.auth.welcomeTitle}
          </h1>
          <p className="text-sm mt-1.5" style={{ color: 'var(--ink-secondary)' }}>
            {status.initialized ? t.auth.unlockSub : t.auth.welcomeSub}
          </p>
        </div>

        {!status.initialized ? (
          <form onSubmit={handleSetup} className="space-y-3.5">
            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                {t.auth.nameLabel}
              </label>
              <input
                type="text"
                className="glass-input w-full px-3.5 py-2.5 text-sm"
                placeholder={language === 'ar' ? 'اسم العرض (اختياري)' : 'Your display name (optional)'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                {t.auth.cityLabel}
              </label>
              <select
                className="glass-input w-full px-3.5 py-2.5 text-sm"
                value={cityIdx}
                onChange={(e) => setCityIdx(Number(e.target.value))}
              >
                {CITY_PRESETS.map((c, i) => (
                  <option key={c.city} value={i}>
                    {c.city}, {c.country}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  {t.auth.passwordLabel}
                </label>
                <input
                  type="password"
                  className="glass-input w-full px-3.5 py-2.5 text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  {t.auth.confirmPasswordLabel}
                </label>
                <input
                  type="password"
                  className="glass-input w-full px-3.5 py-2.5 text-sm"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                {t.auth.pinLabel}
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                className="glass-input w-full px-3.5 py-2.5 text-sm tabular tracking-[0.25em]"
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            {error && (
              <div className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.99] transition disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {busy ? '...' : t.auth.setupBtn}
            </button>
          </form>
        ) : (
          <form onSubmit={handleUnlock} className="space-y-4">
            {status.hasPin && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--surface-subtle)]">
                <button
                  type="button"
                  onClick={() => { setMode('pin'); setError(''); }}
                  className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    mode === 'pin' ? 'bg-white dark:bg-slate-800 shadow-sm' : ''
                  }`}
                >
                  <Hash className="w-3.5 h-3.5" />
                  {t.auth.usePin}
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('password'); setError(''); }}
                  className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    mode === 'password' ? 'bg-white dark:bg-slate-800 shadow-sm' : ''
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {t.auth.usePassword}
                </button>
              </div>
            )}

            {mode === 'pin' && status.hasPin ? (
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                className="glass-input w-full px-4 py-3 text-center text-2xl tabular tracking-[0.45em]"
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              />
            ) : (
              <input
                type="password"
                autoFocus
                className="glass-input w-full px-4 py-3 text-sm"
                placeholder={t.auth.passwordLabel}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}

            {error && (
              <div className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.99] transition disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {busy ? '...' : t.auth.unlockBtn}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
};
