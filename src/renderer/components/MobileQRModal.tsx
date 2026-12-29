import React, { useState } from 'react';
import { Smartphone, Copy, Check, Cloud, Share2, Download } from 'lucide-react';
import type { VaultData } from '@shared/types';
import { Modal } from './Modal';

interface MobileQRModalProps {
  open: boolean;
  onClose: () => void;
  vault: VaultData;
  onImportSyncJson: (json: string) => void;
}

const LIVE_URL = 'https://oelsheikh792-png.github.io/daylight-planner/';

export const MobileQRModal: React.FC<MobileQRModalProps> = ({
  open,
  onClose,
  vault,
  onImportSyncJson,
}) => {
  const isAr = vault.settings.language === 'ar';
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedData, setCopiedData] = useState(false);
  const [syncText, setSyncText] = useState('');

  const copyText = async (text: string, which: 'url' | 'data') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'url') { setCopiedUrl(true); setTimeout(() => setCopiedUrl(false), 1800); }
      else { setCopiedData(true); setTimeout(() => setCopiedData(false), 1800); }
    } catch { /* ignore */ }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isAr ? 'نسخة الموبايل والمزامنة' : 'Mobile App & Device Sync'}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        <div className="p-4 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)] space-y-2">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>{isAr ? 'افتح التطبيق على موبايلك وثبّته كأبليكيشن' : 'Install on iPhone or Android (No App Store)'}</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={LIVE_URL}
              className="glass-input flex-1 px-3 py-2 text-[11px] font-mono"
            />
            <button
              onClick={() => copyText(LIVE_URL, 'url')}
              className="px-3 py-2 rounded-xl text-white font-semibold flex items-center gap-1 shrink-0"
              style={{ background: 'var(--accent)' }}
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? (isAr ? 'تم' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}
            </button>
          </div>
          <ul className="space-y-1 pt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            <li>• <b>iPhone (Safari):</b> {isAr ? 'اضغط زر المشاركة ← إضافة إلى الشاشة الرئيسية' : 'Tap Share → Add to Home Screen'}</li>
            <li>• <b>Android (Chrome):</b> {isAr ? 'اضغط القائمة ⋮ ← تثبيت التطبيق' : 'Tap Menu ⋮ → Install App / Add to Home screen'}</li>
          </ul>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2">
          <div className="font-bold flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'نقل بياناتك بين اللابتوب والموبايل الآن' : 'Quick Copy Sync (Laptop ↔ Phone)'}</span>
          </div>
          <p className="leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            {isAr
              ? 'انسخ كود المزامنة وابعته لنفسك (واتساب لنفسك مثلاً) ثم الصقه على الجهاز الثاني لتنتقل كل مهامك وامتحاناتك فوراً.'
              : 'Copy your snapshot JSON to move your tasks, finals, water & habits between laptop and phone right now.'}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => copyText(JSON.stringify(vault), 'data')}
              className="px-3 py-2 rounded-xl font-semibold bg-white/70 dark:bg-white/10 hover:bg-white flex items-center gap-1.5"
            >
              {copiedData ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Download className="w-3.5 h-3.5" />}
              {copiedData ? 'Snapshot copied!' : 'Copy My Sync Data'}
            </button>
          </div>
          <textarea
            rows={2}
            value={syncText}
            onChange={(e) => setSyncText(e.target.value)}
            placeholder={isAr ? 'أو الصق كود المزامنة هنا للاستيراد...' : 'Paste sync JSON here to load on this device...'}
            className="glass-input w-full p-2 text-[11px] font-mono"
          />
          {syncText.trim() && (
            <button
              onClick={() => {
                onImportSyncJson(syncText.trim());
                setSyncText('');
                onClose();
              }}
              className="px-4 py-1.5 rounded-xl text-white font-bold"
              style={{ background: 'var(--accent)' }}
            >
              {isAr ? 'تطبيق البيانات على هذا الجهاز' : 'Apply Synced Data'}
            </button>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-start gap-2.5 leading-relaxed">
          <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div style={{ color: 'var(--ink-secondary)' }}>
            <b>{isAr ? 'المزامنة السحابية الفورية مفعّلة:' : 'Live Cloud Sync Enabled (Supabase):'}</b>{' '}
            {isAr
              ? 'سجّل بنفس الإيميل وكلمة المرور على موبايلك واللابتوب، وأي تعديل أو كوب ماء أو امتحان تسجله يظهر فوراً على الجهازين.'
              : 'Sign in with the same email & password on both phone and laptop — every task, water log, exam, or habit syncs automatically in real time with strict private RLS security.'}
          </div>
        </div>
      </div>
    </Modal>
  );
};
