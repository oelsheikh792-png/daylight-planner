import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  Clock,
  Info,
  Moon,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  AppNotificationItem,
  NavTab,
  NotificationCategory,
  NotificationSoundPreset,
  VaultData,
} from '@shared/types';
import { uid } from '@shared/defaults';
import { Modal } from './Modal';
import {
  dispatchPwaNotification,
  playNotificationSound,
} from '../utils/notificationsEngine';

interface NotificationCenterModalProps {
  open: boolean;
  onClose: () => void;
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
  onNavigate: (tab: NavTab) => void;
}

const CATEGORY_LIST: { id: NotificationCategory; labelEn: string; labelAr: string }[] = [
  { id: 'exam', labelEn: 'Exams & Deadlines', labelAr: 'الامتحانات' },
  { id: 'lecture', labelEn: 'Lectures & Sections', labelAr: 'المحاضرات والسكاشن' },
  { id: 'study', labelEn: 'Study Sessions', labelAr: 'جلسات المذاكرة' },
  { id: 'assignment', labelEn: 'Assignments', labelAr: 'التكليفات' },
  { id: 'prayer', labelEn: 'Prayer Times', labelAr: 'مواقيت الصلاة' },
  { id: 'quran', labelEn: 'Quran Verses', labelAr: 'آيات القرآن' },
  { id: 'azkar', labelEn: 'Azkar & Dhikr', labelAr: 'الأذكار' },
  { id: 'gym', labelEn: 'Gym & Workouts', labelAr: 'الجيم والتمرين' },
  { id: 'football', labelEn: 'Football Matches', labelAr: 'مباريات كرة القدم' },
  { id: 'task', labelEn: 'Personal Tasks', labelAr: 'المهام الشخصية' },
];

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  open,
  onClose,
  vault,
  onUpdate,
  onNavigate,
}) => {
  const isAr = vault.settings.language === 'ar';
  const [tab, setTab] = useState<'inbox' | 'history' | 'prefs'>('inbox');
  const [permState, setPermState] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const history = vault.notificationHistory ?? [];
  const activeInbox = history.filter(
    (n) => !n.dismissed && (!n.snoozedUntil || n.snoozedUntil <= Date.now())
  );
  const prefs = vault.settings.notifications;

  const markAllRead = () => {
    onUpdate((prev) => ({
      ...prev,
      notificationHistory: (prev.notificationHistory ?? []).map((n) => ({ ...n, read: true })),
    }));
  };

  const snoozeItem = (id: string, minutes: number) => {
    const until = Date.now() + minutes * 60_000;
    onUpdate((prev) => ({
      ...prev,
      notificationHistory: (prev.notificationHistory ?? []).map((n) =>
        n.id === id ? { ...n, snoozedUntil: until, read: true } : n
      ),
    }));
  };

  const dismissItem = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      notificationHistory: (prev.notificationHistory ?? []).map((n) =>
        n.id === id ? { ...n, dismissed: true, read: true } : n
      ),
    }));
  };

  const clearHistory = () => {
    onUpdate((prev) => ({
      ...prev,
      notificationHistory: [],
    }));
  };

  const requestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const res = await Notification.requestPermission();
    setPermState(res);
    if (res === 'granted') {
      onUpdate((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          notifications: { ...prev.settings.notifications, browserPushEnabled: true },
        },
      }));
    }
  };

  const sendTestAlert = async () => {
    const sound = prefs.soundPreset ?? 'gentle';
    playNotificationSound(sound);
    const sample: AppNotificationItem = {
      id: uid('ntf'),
      dedupeKey: `manual-test-${Date.now()}`,
      category: 'task',
      priority: 'normal',
      title: isAr ? 'تجربة مركز التنبيهات الذكي' : 'Smart Notification Center Test',
      body: isAr
        ? 'يعمل الصوت والتنبيه الفوري وسجل الإشعارات بنجاح.'
        : 'In-app alert, custom sound chime, and notification history are active.',
      createdAt: Date.now(),
      read: false,
      dismissed: false,
      actionTab: 'today',
    };
    onUpdate((prev) => ({
      ...prev,
      notificationHistory: [sample, ...(prev.notificationHistory ?? [])].slice(0, 100),
    }));
    if (prefs.browserPushEnabled) {
      await dispatchPwaNotification(sample.title, sample.body, sample.dedupeKey);
    }
    setTab('inbox');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isAr ? 'مركز التنبيهات الذكي' : 'Smart Notification Center'}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4 text-xs">
        {/* Sub-navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] gap-1">
            {(
              [
                ['inbox', isAr ? `الواردة (${activeInbox.length})` : `Active (${activeInbox.length})`],
                ['history', isAr ? `السجل (${history.length})` : `History (${history.length})`],
                ['prefs', isAr ? 'الإعدادات والهدوء' : 'Preferences'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  tab === id ? 'bg-[var(--accent)] text-white' : 'hover:bg-[var(--surface-hover)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {tab === 'inbox' && activeInbox.length > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.9} />
                <span>{isAr ? 'تحديد كمقروء' : 'Mark all read'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={sendTestAlert}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" strokeWidth={1.9} />
              <span>{isAr ? 'تجربة تنبيه' : 'Test alert'}</span>
            </button>
          </div>
        </div>

        {/* ACTIVE INBOX TAB */}
        {tab === 'inbox' && (
          <div className="space-y-2 max-h-[380px] overflow-y-auto pe-1">
            {activeInbox.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[var(--surface-subtle)] border border-dashed border-[var(--glass-border)] text-center space-y-1.5">
                <Bell className="w-6 h-6 mx-auto opacity-45" strokeWidth={1.8} />
                <div className="font-semibold">
                  {isAr ? 'لا توجد تنبيهات نشطة حالياً' : 'All caught up — no pending alerts'}
                </div>
                <p style={{ color: 'var(--ink-muted)' }}>
                  {isAr
                    ? 'ستظهر هنا تنبيهات الامتحانات، المحاضرات، الصلاة، الأذكار، المهام والمباريات.'
                    : 'Reminders for exams, lectures, prayers, Azkar, tasks, and matches appear here.'}
                </p>
              </div>
            ) : (
              activeInbox.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-xl border space-y-2 ${
                    !item.read
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                      : 'bg-[var(--surface-subtle)] border-[var(--glass-border)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            item.priority === 'high'
                              ? 'bg-rose-500/20 text-rose-300'
                              : item.priority === 'low'
                              ? 'bg-sky-500/15 text-sky-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {item.category}
                        </span>
                        <span className="tabular text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          {new Date(item.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="font-bold text-sm leading-snug">{item.title}</div>
                      <p className="leading-relaxed break-words" style={{ color: 'var(--ink-secondary)' }}>
                        {item.body}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--glass-border)]">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 opacity-60" />
                      <span className="opacity-70">{isAr ? 'غفوة:' : 'Snooze:'}</span>
                      {[15, 60, 180].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => snoozeItem(item.id, m)}
                          className="px-2 py-0.5 rounded-md bg-black/20 hover:bg-black/30 font-semibold tabular cursor-pointer"
                        >
                          {m >= 60 ? `${m / 60}h` : `${m}m`}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {item.actionTab && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(item.actionTab!);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg font-semibold text-white cursor-pointer"
                          style={{ background: 'var(--accent)' }}
                        >
                          {isAr ? 'فتح' : 'Open'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => dismissItem(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 font-medium cursor-pointer"
                      >
                        {isAr ? 'إخفاء' : 'Dismiss'}
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {tab === 'history' && (
          <div className="space-y-2.5">
            {history.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearHistory}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مسح السجل' : 'Clear history'}</span>
                </button>
              </div>
            )}
            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pe-1">
              {history.length === 0 ? (
                <p className="py-8 text-center" style={{ color: 'var(--ink-muted)' }}>
                  {isAr ? 'السجل فارغ حالياً.' : 'No notification history yet.'}
                </p>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl bg-[var(--surface-subtle)] flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{h.title}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                        {h.body}
                      </div>
                    </div>
                    <span className="tabular text-[10px] shrink-0" style={{ color: 'var(--ink-muted)' }}>
                      {new Date(h.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* PREFERENCES & QUIET HOURS TAB */}
        {tab === 'prefs' && (
          <div className="space-y-4 max-h-[420px] overflow-y-auto pe-1">
            {/* PWA Browser Notifications & Sound */}
            <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">
                    {isAr ? 'إشعارات المتصفح وتطبيق PWA' : 'Browser & PWA system notifications'}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {permState === 'granted'
                      ? isAr
                        ? 'مفعّلة في هذا المتصفح'
                        : 'Permission granted on this device'
                      : permState === 'denied'
                      ? isAr
                        ? 'محظورة من إعدادات المتصفح'
                        : 'Blocked in browser site settings'
                      : isAr
                      ? 'اضغط للسماح بإشعارات النظام'
                      : 'Allow system banners while the app is open'}
                  </div>
                </div>
                {permState !== 'granted' && permState !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={requestBrowserNotifications}
                    className="px-3 py-1.5 rounded-lg font-semibold text-white cursor-pointer"
                    style={{ background: 'var(--accent)' }}
                  >
                    {isAr ? 'تفعيل الإشعارات' : 'Enable PWA alerts'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)]">
                <span className="font-semibold inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  {isAr ? 'نغمة التنبيه' : 'Alert sound'}
                </span>
                <select
                  value={prefs.soundPreset ?? 'gentle'}
                  onChange={(e) => {
                    const val = e.target.value as NotificationSoundPreset;
                    playNotificationSound(val);
                    onUpdate((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        notifications: { ...prev.settings.notifications, soundPreset: val },
                      },
                    }));
                  }}
                  className="glass-input px-3 py-1.5 text-xs"
                >
                  <option value="gentle">{isAr ? 'هادئة' : 'Gentle'}</option>
                  <option value="bell">{isAr ? 'جرس ناعم' : 'Soft bell'}</option>
                  <option value="chime">{isAr ? 'رنين ثلاثي' : 'Harmonic chime'}</option>
                  <option value="mute">{isAr ? 'صامت' : 'Silent (mute)'}</option>
                </select>
              </div>
            </div>

            {/* Quiet Hours */}
            <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-semibold inline-flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-indigo-400" />
                  {isAr ? 'ساعات الهدوء (إيقاف الإزعاج ليلاً)' : 'Quiet hours (pause alerts overnight)'}
                </span>
                <input
                  type="checkbox"
                  checked={prefs.quietHoursEnabled ?? true}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        notifications: {
                          ...prev.settings.notifications,
                          quietHoursEnabled: e.target.checked,
                        },
                      },
                    }))
                  }
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {isAr ? 'من الساعة' : 'From'}
                  </span>
                  <input
                    type="time"
                    value={prefs.quietStart ?? '23:00'}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          notifications: { ...prev.settings.notifications, quietStart: e.target.value },
                        },
                      }))
                    }
                    className="glass-input w-full px-2.5 py-1.5 text-xs tabular"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {isAr ? 'إلى الساعة' : 'Until'}
                  </span>
                  <input
                    type="time"
                    value={prefs.quietEnd ?? '06:00'}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          notifications: { ...prev.settings.notifications, quietEnd: e.target.value },
                        },
                      }))
                    }
                    className="glass-input w-full px-2.5 py-1.5 text-xs tabular"
                  />
                </label>
              </div>
            </div>

            {/* Category Toggles */}
            <div className="space-y-2">
              <div className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                {isAr ? 'تخصيص فئات التنبيهات' : 'Category preferences'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CATEGORY_LIST.map((cat) => {
                  const checked = prefs.categories?.[cat.id] !== false;
                  return (
                    <label
                      key={cat.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-subtle)] cursor-pointer"
                    >
                      <span>{isAr ? cat.labelAr : cat.labelEn}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          onUpdate((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              notifications: {
                                ...prev.settings.notifications,
                                categories: {
                                  ...(prev.settings.notifications.categories ?? {}),
                                  [cat.id]: e.target.checked,
                                },
                              },
                            },
                          }))
                        }
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Transparent GitHub Pages Static Hosting Disclosure */}
            <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-start gap-2 text-[11px] leading-relaxed">
              <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div style={{ color: 'var(--ink-secondary)' }}>
                {isAr ? (
                  <>
                    <b>ملاحظة تقنية حول GitHub Pages:</b> استضافة GitHub Pages ثابتة (Static Hosting)، لذا تعمل التنبيهات وإشعارات PWA طالما التطبيق مفتوح في المتصفح أو الخلفية. أما إشعارات الدفع عند إغلاق المتصفح بالكامل فتتطلب خادم Web Push (VAPID) خلفي حتى لا يتم كشف المفاتيح السرية في الكود العام، أو استخدام نسخة سطح المكتب Windows.
                  </>
                ) : (
                  <>
                    <b>GitHub Pages architecture note:</b> Because GitHub Pages is static hosting, in-app alerts, sound chimes, and Service Worker notifications run while the app or PWA tab is active. Closed-browser background push requires a server-side Web Push (VAPID) worker (e.g., Supabase Edge Function) so private VAPID keys are never exposed in frontend code, or the Windows desktop app.
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
