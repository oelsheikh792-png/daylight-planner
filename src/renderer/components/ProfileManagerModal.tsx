import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  UserPlus,
  Trash2,
  HardDrive,
  Cloud,
  CheckCircle2,
  LogOut,
  Users,
} from 'lucide-react';
import type { LocalProfileMeta, VaultData } from '@shared/types';
import { CITY_PRESETS } from '@shared/themes';
import { Modal } from './Modal';
import {
  createAndEnterLocalProfile,
  deleteLocalProfile,
  exportVaultJsonFile,
  getActiveLocalProfileId,
  importBackupIntoActiveVault,
  isCloudWebMode,
  listLocalProfiles,
  selectLocalProfile,
} from '../webAdapter';

interface ProfileManagerModalProps {
  open: boolean;
  onClose: () => void;
  vault: VaultData;
  onReplaceVault: (next: VaultData) => void;
  onUpdateVault: (updater: (prev: VaultData) => VaultData) => void;
  onSwitchToCloudAuth: () => void;
  onSwitchToWelcome: () => void;
}

export const ProfileManagerModal: React.FC<ProfileManagerModalProps> = ({
  open,
  onClose,
  vault,
  onReplaceVault,
  onUpdateVault,
  onSwitchToCloudAuth,
  onSwitchToWelcome,
}) => {
  const isAr = vault.settings.language === 'ar';
  const isWeb = isCloudWebMode();
  const [profiles, setProfiles] = useState<LocalProfileMeta[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newProfileName, setNewProfileName] = useState('');
  const [newCityIdx, setNewCityIdx] = useState(1);
  const [addingNew, setAddingNew] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setProfiles(listLocalProfiles());
    setActiveId(getActiveLocalProfileId());
    setError('');
    setFeedback('');
  }, [open, vault.profile.name]);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const isLocalProfile = Boolean(activeId) || !isWeb;

  const handleExport = () => {
    const file = exportVaultJsonFile(vault);
    flash(isAr ? `تم تنزيل ${file}` : `Downloaded ${file}`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const raw = await file.text();
      const imported = await importBackupIntoActiveVault(raw);
      onReplaceVault(imported);
      setProfiles(listLocalProfiles());
      flash(
        isAr
          ? 'تم استيراد النسخة الاحتياطية (مع حفظ نقطة أمان تلقائية للبيانات السابقة).'
          : 'Backup imported cleanly (a safety restore point of your previous state was saved).'
      );
    } catch (err: any) {
      setError(err?.message ?? (isAr ? 'ملف JSON غير صالح.' : 'Could not import JSON file.'));
    }
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const created = await createAndEnterLocalProfile(newProfileName, newCityIdx);
    onReplaceVault(created);
    setProfiles(listLocalProfiles());
    setActiveId(getActiveLocalProfileId());
    setNewProfileName('');
    setAddingNew(false);
    flash(isAr ? 'تم إنشاء الملف المحلي والتبديل إليه.' : 'Created and switched to new local profile.');
  };

  const handleSelect = async (id: string) => {
    if (id === activeId) return;
    const loaded = await selectLocalProfile(id);
    onReplaceVault(loaded);
    setActiveId(id);
    setProfiles(listLocalProfiles());
    flash(isAr ? 'تم تبديل الملف الشخصي.' : 'Switched local profile.');
  };

  const handleDelete = async (p: LocalProfileMeta) => {
    const label = p.name || (isAr ? 'ملف بدون اسم' : 'Unnamed profile');
    if (
      !confirm(
        isAr
          ? `حذف الملف المحلي "${label}" من هذا الجهاز؟`
          : `Delete local profile "${label}" from this device?`
      )
    ) {
      return;
    }
    const remaining = deleteLocalProfile(p.id);
    setProfiles(remaining);
    const nextActive = getActiveLocalProfileId();
    setActiveId(nextActive);
    if (nextActive) {
      const nextVault = await selectLocalProfile(nextActive);
      onReplaceVault(nextVault);
    } else {
      onClose();
      onSwitchToWelcome();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isAr ? 'الملفات الشخصية والنسخ الاحتياطي' : 'Profiles, Storage & Backups'}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        {feedback && (
          <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-medium"
          >
            {error}
          </div>
        )}

        {/* Active Display Name Editor */}
        <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2">
          <label className="block space-y-1">
            <span className="font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
              {isAr ? 'اسم العرض الحالي' : 'Current display name'}
            </span>
            <input
              type="text"
              maxLength={48}
              value={vault.profile.name}
              placeholder={
                isAr
                  ? 'اتركه فارغاً لتحية عامة بدون اسم'
                  : 'Leave blank for a neutral greeting without a name'
              }
              onChange={(e) =>
                onUpdateVault((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, name: e.target.value },
                }))
              }
              className="glass-input w-full px-3 py-2 text-sm min-h-[42px]"
            />
          </label>

          {/* Storage Location Disclosure */}
          <div className="flex items-start gap-2 pt-1 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {!isWeb ? (
              <>
                <HardDrive className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>
                  {isAr
                    ? 'مشفّر محلياً على جهاز الكمبيوتر (AES-256-GCM) ولا يُرفع تلقائياً لأي خادم.'
                    : 'Encrypted locally on this computer (AES-256-GCM). Does not sync across devices unless you export a backup.'}
                </span>
              </>
            ) : activeId ? (
              <>
                <HardDrive className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>
                  {isAr
                    ? 'محفوظ تلقائياً في متصفح هذا الجهاز فقط (لا يتزامن مع الأجهزة الأخرى). اسم العرض ليس حساباً أمنياً.'
                    : 'Saved automatically in this browser on this device only (does not sync to other devices). A display name is not proof of identity.'}
                </span>
              </>
            ) : (
              <>
                <Cloud className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
                <span>
                  {isAr
                    ? 'متصل بالمزامنة السحابية الاختيارية — تغييراتك تتزامن بين أجهزتك المسجلة.'
                    : 'Connected to optional Cloud Sync — changes sync across devices signed into your account.'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Personal JSON Backups (Export / Import) */}
        <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2.5">
          <div className="font-semibold text-xs" style={{ color: 'var(--ink-primary)' }}>
            {isAr ? 'النسخ الاحتياطي الشخصي (JSON)' : 'Personal backups (export & import)'}
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {isAr
              ? 'نزّل نسخة JSON من مهامك وموادك وعاداتك للاحتفاظ بها أو نقلها إلى متصفح أو جهاز آخر.'
              : 'Download a complete JSON file of your tasks, courses, exams, habits, and notes to keep a personal backup or move to another device.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[42px] px-3 py-2 rounded-xl font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? 'تصدير نسخة احتياطية' : 'Export backup (.json)'}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImport}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="min-h-[42px] px-3 py-2 rounded-xl font-semibold bg-white/10 hover:bg-white/15 border border-[var(--glass-border)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isAr ? 'استيراد نسخة احتياطية' : 'Import backup (.json)'}</span>
            </button>
          </div>
        </div>

        {/* Multi-Profile Switcher on Web / Shared Devices */}
        {isWeb && (
          <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                <Users className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>{isAr ? 'الملفات المحلية على هذا الجهاز' : 'Local profiles on this device'}</span>
              </span>
              <button
                type="button"
                onClick={() => setAddingNew((v) => !v)}
                className="font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة ملف' : 'Add profile'}</span>
              </button>
            </div>

            {addingNew && (
              <form onSubmit={handleCreateProfile} className="p-2.5 rounded-xl bg-black/15 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={48}
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder={isAr ? 'اسم الملف الجديد' : 'Profile display name'}
                    className="glass-input px-3 py-2 text-xs min-h-[38px]"
                    autoFocus
                  />
                  <select
                    value={newCityIdx}
                    onChange={(e) => setNewCityIdx(Number(e.target.value))}
                    className="glass-input px-3 py-2 text-xs min-h-[38px]"
                  >
                    {CITY_PRESETS.map((c, i) => (
                      <option key={c.city} value={i}>
                        {c.city}, {c.country}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg font-semibold text-white cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  {isAr ? 'إنشاء والتبديل إليه' : 'Create & switch profile'}
                </button>
              </form>
            )}

            {profiles.length > 0 ? (
              <div className="space-y-1.5 max-h-[164px] scroll-area">
                {profiles.map((p) => {
                  const isCurrent = p.id === activeId;
                  const label = p.name || (isAr ? 'مخطط شخصي (بدون اسم)' : 'Personal planner (unnamed)');
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-xl border transition ${
                        isCurrent
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                          : 'bg-black/10 border-transparent hover:border-[var(--glass-border)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelect(p.id)}
                        className="flex-1 flex items-center gap-2.5 text-start min-w-0 cursor-pointer"
                      >
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-slate-950 shrink-0"
                          style={{ background: p.avatarColor || '#10b981' }}
                        >
                          {(p.name.trim()[0] || 'D').toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold truncate">
                            {label}
                            {p.encrypted ? (isAr ? ' 🔒' : ' 🔒') : ''}
                          </span>
                          <span className="block text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                            {p.city}
                            {p.encrypted ? (isAr ? ' · مشفّر AES-GCM' : ' · AES-GCM Encrypted') : ''}
                            {isCurrent ? (isAr ? ' · النشط حالياً' : ' · Active') : ''}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        aria-label={isAr ? `حذف ${label}` : `Delete ${label}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? 'لا توجد ملفات محلية محفوظة بعد.' : 'No local profiles saved on this device yet.'}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)]">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToWelcome();
                }}
                className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isAr ? 'شاشة الترحيب وتبديل الملف' : 'Welcome screen'}</span>
              </button>

              {isLocalProfile && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSwitchToCloudAuth();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{isAr ? 'ربط المزامنة السحابية' : 'Optional Cloud Sync'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
