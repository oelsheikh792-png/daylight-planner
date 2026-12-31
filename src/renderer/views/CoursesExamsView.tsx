import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  MapPin,
  Plus,
  ScanText,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type {
  AcademicAssignment,
  AcademicDocCategory,
  AcademicDocMeta,
  CourseItem,
  CourseSlot,
  ExamItem,
  ExamReminderPreset,
  ExamReminderRule,
  ExamType,
  StudySessionPlan,
  VaultData,
} from '@shared/types';
import { DAY_NAMES_AR, DAY_NAMES_EN, getT } from '@shared/i18n';
import { offsetDateKey, todayKey, uid } from '@shared/defaults';
import {
  deleteAcademicDocBlob,
  getAcademicDocBlob,
  saveAcademicDocBlob,
  validateUploadedDocument,
} from '../utils/idbStorage';
import {
  extractTextFromAcademicFile,
  parseScheduleCandidates,
  type ExtractedAcademicKind,
  type ExtractedScheduleCandidate,
} from '../utils/academicOcr';
import { Modal } from '../components/Modal';

interface CoursesExamsViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

type AcademicTab = 'lectures' | 'exams' | 'study' | 'assignments' | 'docs';

const COURSE_COLORS = [
  '#10b981',
  '#2563eb',
  '#7c3aed',
  '#d97706',
  '#e11d48',
  '#0ea5e9',
  '#4f46e5',
];

const REMINDER_PRESETS: {
  preset: Exclude<ExamReminderPreset, 'custom'>;
  minutesBefore: number;
  labelEn: string;
  labelAr: string;
}[] = [
  { preset: '7d', minutesBefore: 7 * 1440, labelEn: '7 days', labelAr: 'قبل 7 أيام' },
  { preset: '3d', minutesBefore: 3 * 1440, labelEn: '3 days', labelAr: 'قبل 3 أيام' },
  { preset: '1d', minutesBefore: 1440, labelEn: '1 day', labelAr: 'قبل يوم' },
  { preset: '2h', minutesBefore: 120, labelEn: '2 hours', labelAr: 'قبل ساعتين' },
];

function createDefaultExamReminders(): ExamReminderRule[] {
  return [
    { id: uid('rem'), preset: '7d', minutesBefore: 7 * 1440, enabled: true },
    { id: uid('rem'), preset: '3d', minutesBefore: 3 * 1440, enabled: true },
    { id: uid('rem'), preset: '1d', minutesBefore: 1440, enabled: true },
    { id: uid('rem'), preset: '2h', minutesBefore: 120, enabled: true },
  ];
}

export const CoursesExamsView: React.FC<CoursesExamsViewProps> = ({
  vault,
  onUpdate,
}) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();

  const [tab, setTab] = useState<AcademicTab>('lectures');

  // 1. Course & Slot Modal state
  const [courseModal, setCourseModal] = useState(false);
  const [cCode, setCCode] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cInstructor, setCInstructor] = useState('');
  const [cRoom, setCRoom] = useState('');
  const [cCredits, setCCredits] = useState(3);
  const [cColor, setCColor] = useState(COURSE_COLORS[0]);
  const [cSlotType, setCSlotType] = useState<CourseSlot['type']>('lecture');
  const [cDay, setCDay] = useState(0);
  const [cStart, setCStart] = useState('10:00');
  const [cEnd, setCEnd] = useState('11:30');

  const [slotCourseId, setSlotCourseId] = useState<string | null>(null);
  const [sType, setSType] = useState<CourseSlot['type']>('section');
  const [sDay, setSDay] = useState(1);
  const [sStart, setSStart] = useState('12:00');
  const [sEnd, setSEnd] = useState('13:30');
  const [sRoom, setSRoom] = useState('');

  // 2. Exam Modal state (with editable reminders)
  const [examModal, setExamModal] = useState(false);
  const [eCourseId, setECourseId] = useState('');
  const [eTitle, setETitle] = useState('');
  const [eType, setEType] = useState<ExamType>('midterm');
  const [eDate, setEDate] = useState(today);
  const [eStart, setEStart] = useState('09:00');
  const [eEnd, setEEnd] = useState('11:00');
  const [eRoom, setERoom] = useState('');
  const [eSeat, setESeat] = useState('');
  const [eInstructor, setEInstructor] = useState('');
  const [eNotes, setENotes] = useState('');
  const [eTopicsText, setETopicsText] = useState('');
  const [eReminders, setEReminders] = useState<ExamReminderRule[]>(() =>
    createDefaultExamReminders()
  );
  const [eCustomRemHours, setECustomRemHours] = useState<string>('');

  // 3. Study Planner state
  const [studySubject, setStudySubject] = useState('');
  const [studyExamId, setStudyExamId] = useState('');
  const [studyDate, setStudyDate] = useState(today);
  const [studyTime, setStudyTime] = useState('18:00');
  const [studyDuration, setStudyDuration] = useState(60);
  const [studyNotes, setStudyNotes] = useState('');

  // 4. Assignments state
  const [asgnModal, setAsgnModal] = useState(false);
  const [aTitle, setATitle] = useState('');
  const [aCourseId, setACourseId] = useState('');
  const [aDueDate, setADueDate] = useState(today);
  const [aDueTime, setADueTime] = useState('');
  const [aPriority, setAPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [aInstructor, setAInstructor] = useState('');
  const [aNotes, setANotes] = useState('');
  const [asgnFilter, setAsgnFilter] = useState<'all' | 'todo' | 'in-progress' | 'done'>('all');

  // 5. Academic Documents & Bilingual OCR state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [docCategory, setDocCategory] = useState<AcademicDocCategory>('exam-schedule');
  const [docCourseId, setDocCourseId] = useState('');
  const [runOcrOnUpload, setRunOcrOnUpload] = useState(true);
  const [uploadError, setUploadError] = useState('');
  const [ocrStatus, setOcrStatus] = useState('');
  const [ocrPct, setOcrPct] = useState(0);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [extractedRawText, setExtractedRawText] = useState('');
  const [candidates, setCandidates] = useState<ExtractedScheduleCandidate[]>([]);
  const [importFeedback, setImportFeedback] = useState('');

  const assignments = vault.assignments ?? [];
  const studySessions = vault.studySessions ?? [];
  const academicDocs = vault.academicDocs ?? [];

  const sortedExams = useMemo(
    () =>
      [...vault.exams].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`);
      }),
    [vault.exams]
  );

  const sortedStudy = useMemo(
    () =>
      [...studySessions].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return `${a.date} ${a.startTime ?? ''}`.localeCompare(
          `${b.date} ${b.startTime ?? ''}`
        );
      }),
    [studySessions]
  );

  const filteredAssignments = useMemo(
    () =>
      [...assignments]
        .filter((a) => (asgnFilter === 'all' ? true : a.status === asgnFilter))
        .sort((a, b) => {
          if ((a.status === 'done') !== (b.status === 'done')) {
            return a.status === 'done' ? 1 : -1;
          }
          return a.dueDate.localeCompare(b.dueDate);
        }),
    [assignments, asgnFilter]
  );

  const daysUntil = (dateStr: string) =>
    Math.ceil(
      (new Date(`${dateStr}T00:00:00`).getTime() -
        new Date(`${today}T00:00:00`).getTime()) /
        86_400_000
    );

  // --- Handlers: Courses & Slots ---
  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cCode.trim() || !cTitle.trim()) return;
    if (cStart && cEnd && cEnd <= cStart) {
      window.alert(
        document.documentElement.dir === 'rtl'
          ? 'وقت النهاية لازم يكون بعد وقت البداية.'
          : 'End time must be after start time.'
      );
      return;
    }
    const item: CourseItem = {
      id: uid('crs'),
      code: cCode.trim().toUpperCase(),
      title: cTitle.trim(),
      instructor: cInstructor.trim(),
      room: cRoom.trim(),
      credits: cCredits,
      color: cColor,
      attended: 0,
      totalClasses: 0,
      slots: [
        {
          id: uid('slt'),
          dayOfWeek: cDay,
          start: cStart,
          end: cEnd,
          type: cSlotType,
          room: cRoom.trim(),
        },
      ],
      assignments: [],
    };
    onUpdate((prev) => ({ ...prev, courses: [...prev.courses, item] }));
    setCourseModal(false);
    setCCode('');
    setCTitle('');
    setCInstructor('');
    setCRoom('');
  };

  const handleAddSlotToCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotCourseId) return;
    if (sStart && sEnd && sEnd <= sStart) {
      window.alert(
        document.documentElement.dir === 'rtl'
          ? 'وقت النهاية لازم يكون بعد وقت البداية.'
          : 'End time must be after start time.'
      );
      return;
    }
    const slot: CourseSlot = {
      id: uid('slt'),
      dayOfWeek: sDay,
      start: sStart,
      end: sEnd,
      type: sType,
      room: sRoom.trim() || undefined,
    };
    onUpdate((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.id === slotCourseId ? { ...c, slots: [...c.slots, slot] } : c
      ),
    }));
    setSlotCourseId(null);
    setSRoom('');
  };

  // --- Handlers: Exams & Reminders ---
  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eTitle.trim()) return;
    if (eStart && eEnd && eEnd <= eStart) {
      window.alert(
        document.documentElement.dir === 'rtl'
          ? 'وقت النهاية لازم يكون بعد وقت البداية.'
          : 'End time must be after start time.'
      );
      return;
    }
    const topics = eTopicsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text) => ({ id: uid('top'), text, done: false }));

    const reminders = [...eReminders];
    const customHrs = Number(eCustomRemHours);
    if (customHrs > 0) {
      reminders.push({
        id: uid('rem'),
        preset: 'custom',
        minutesBefore: Math.round(customHrs * 60),
        enabled: true,
      });
    }

    const item: ExamItem = {
      id: uid('exm'),
      courseId: eCourseId,
      title: eTitle.trim(),
      type: eType,
      date: eDate,
      startTime: eStart,
      endTime: eEnd,
      room: eRoom.trim(),
      seat: eSeat.trim() || undefined,
      instructor: eInstructor.trim() || undefined,
      notes: eNotes.trim() || undefined,
      topics,
      completed: false,
      reminders,
    };
    onUpdate((prev) => ({ ...prev, exams: [...prev.exams, item] }));
    setExamModal(false);
    setETitle('');
    setERoom('');
    setESeat('');
    setEInstructor('');
    setENotes('');
    setETopicsText('');
    setECustomRemHours('');
    setEReminders(createDefaultExamReminders());
  };

  const toggleExamReminderPreset = (
    examId: string,
    preset: Exclude<ExamReminderPreset, 'custom'>,
    minutesBefore: number
  ) => {
    onUpdate((prev) => ({
      ...prev,
      exams: prev.exams.map((ex) => {
        if (ex.id !== examId) return ex;
        const current = ex.reminders ?? createDefaultExamReminders();
        const found = current.find((r) => r.preset === preset);
        const next = found
          ? current.map((r) =>
              r.preset === preset ? { ...r, enabled: !r.enabled } : r
            )
          : [...current, { id: uid('rem'), preset, minutesBefore, enabled: true }];
        return { ...ex, reminders: next };
      }),
    }));
  };

  // --- Handlers: Study Planner ---
  const handleAddStudySession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studySubject.trim()) return;
    const plan: StudySessionPlan = {
      id: uid('std'),
      subject: studySubject.trim(),
      examId: studyExamId || undefined,
      date: studyDate,
      startTime: studyTime || undefined,
      durationMin: Math.max(15, Math.min(480, studyDuration)),
      completed: false,
      notes: studyNotes.trim() || undefined,
    };
    onUpdate((prev) => ({
      ...prev,
      studySessions: [...(prev.studySessions ?? []), plan],
    }));
    setStudySubject('');
    setStudyNotes('');
  };

  const generateRevisionSessionsForExam = (exam: ExamItem) => {
    const dLeft = daysUntil(exam.date);
    const offsets = dLeft >= 7 ? [-7, -3, -1] : dLeft >= 3 ? [-3, -1] : [-1];
    const targetDates = offsets
      .map((off) => {
        const dt = new Date(`${exam.date}T00:00:00`);
        dt.setDate(dt.getDate() + off);
        return todayKey(dt);
      })
      .filter((d) => d >= today);

    const datesToUse = targetDates.length > 0 ? targetDates : [today];
    onUpdate((prev) => {
      const existing = prev.studySessions ?? [];
      const additions: StudySessionPlan[] = [];
      for (const dt of datesToUse) {
        const dup = existing.some(
          (s) => s.examId === exam.id && s.date === dt
        );
        if (!dup) {
          additions.push({
            id: uid('std'),
            subject: `${exam.title} — Revision`,
            examId: exam.id,
            courseId: exam.courseId || undefined,
            date: dt,
            startTime: '18:00',
            durationMin: 90,
            completed: false,
            notes: exam.topics.map((tp) => tp.text).slice(0, 3).join(', ') || undefined,
          });
        }
      }
      return {
        ...prev,
        studySessions: [...existing, ...additions],
      };
    });
    setTab('study');
  };

  // --- Handlers: Assignments ---
  const handleAddAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aTitle.trim()) return;
    const item: AcademicAssignment = {
      id: uid('asg'),
      courseId: aCourseId,
      title: aTitle.trim(),
      dueDate: aDueDate,
      dueTime: aDueTime || undefined,
      priority: aPriority,
      status: 'todo',
      instructor: aInstructor.trim() || undefined,
      notes: aNotes.trim() || undefined,
      createdAt: Date.now(),
    };
    onUpdate((prev) => ({
      ...prev,
      assignments: [...(prev.assignments ?? []), item],
    }));
    setAsgnModal(false);
    setATitle('');
    setAInstructor('');
    setANotes('');
    setADueTime('');
  };

  // --- Handlers: Document Upload & Bilingual OCR ---
  const runExtractionOnFile = async (
    file: File,
    verifiedMime: string,
    docId?: string
  ) => {
    setOcrBusy(true);
    setOcrStatus('Starting document extraction...');
    setOcrPct(5);
    setImportFeedback('');
    try {
      const text = await extractTextFromAcademicFile(
        file,
        verifiedMime,
        (status, pct) => {
          setOcrStatus(status);
          setOcrPct(pct);
        }
      );
      setExtractedRawText(text);
      if (docId && text.trim()) {
        onUpdate((prev) => ({
          ...prev,
          academicDocs: (prev.academicDocs ?? []).map((d) =>
            d.id === docId ? { ...d, extractedText: text.slice(0, 8000) } : d
          ),
        }));
      }
      const parsed = parseScheduleCandidates(text, docCategory, {
        exams: vault.exams,
        courses: vault.courses,
        assignments: vault.assignments ?? [],
      });
      setCandidates(parsed);
      if (parsed.length === 0) {
        setImportFeedback(
          isAr
            ? 'تم استخراج النص، لكن لم يتم العثور على مواعيد مهيكلة تلقائياً — يمكنك تعديل النص المستخرج بالأسفل وإعادة التحليل أو إضافة صف يدوياً.'
            : 'Text extracted, no structured schedule rows detected automatically — you can edit the extracted text below and re-parse or add a row manually.'
        );
      }
    } catch (err: any) {
      setUploadError(
        err?.message ?? 'OCR extraction failed. Check the document format and try again.'
      );
    } finally {
      setOcrBusy(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    setImportFeedback('');

    const check = await validateUploadedDocument(file);
    if (!check.ok) {
      setUploadError(check.reason);
      return;
    }

    const docId = uid('doc');
    const now = Date.now();
    await saveAcademicDocBlob({
      id: docId,
      name: file.name,
      mimeType: check.verifiedMime,
      sizeBytes: file.size,
      blob: file,
      uploadedAt: now,
    });

    const meta: AcademicDocMeta = {
      id: docId,
      name: file.name,
      mimeType: check.verifiedMime,
      sizeBytes: file.size,
      category: docCategory,
      courseId: docCourseId || undefined,
      uploadedAt: now,
    };

    onUpdate((prev) => ({
      ...prev,
      academicDocs: [meta, ...(prev.academicDocs ?? [])],
    }));

    if (runOcrOnUpload) {
      await runExtractionOnFile(file, check.verifiedMime, docId);
    }
  };

  const handleExtractStoredDoc = async (doc: AcademicDocMeta) => {
    setUploadError('');
    const stored = await getAcademicDocBlob(doc.id);
    if (!stored) {
      setUploadError(
        isAr
          ? 'ملف المستند غير موجود في ذاكرة المتصفح لهذا الجهاز.'
          : 'Document binary is not stored on this browser.'
      );
      return;
    }
    const file = new File([stored.blob], stored.name, { type: stored.mimeType });
    await runExtractionOnFile(file, stored.mimeType, doc.id);
  };

  const handleDownloadStoredDoc = async (doc: AcademicDocMeta) => {
    const stored = await getAcademicDocBlob(doc.id);
    if (!stored) {
      setUploadError('Document file is only stored on the device where it was uploaded.');
      return;
    }
    const url = URL.createObjectURL(stored.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = stored.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const handleDeleteDoc = async (docId: string) => {
    await deleteAcademicDocBlob(docId);
    onUpdate((prev) => ({
      ...prev,
      academicDocs: (prev.academicDocs ?? []).filter((d) => d.id !== docId),
    }));
  };

  const updateCandidate = (
    id: string,
    patch: Partial<ExtractedScheduleCandidate>
  ) => {
    setCandidates((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        const needsWeekday = next.kind === 'lecture' || next.kind === 'section';
        const dateOk = needsWeekday
          ? next.dayOfWeek !== null
          : /^\d{4}-\d{2}-\d{2}$/.test(next.date);
        const timeOk =
          next.kind === 'assignment'
            ? true
            : /^\d{2}:\d{2}$/.test(next.startTime);

        return {
          ...next,
          dateUncertain: patch.date !== undefined || patch.dayOfWeek !== undefined ? !dateOk : next.dateUncertain && !dateOk,
          timeUncertain: patch.startTime !== undefined ? !timeOk : next.timeUncertain && !timeOk,
        };
      })
    );
  };

  const handleSaveVerifiedCandidates = () => {
    setUploadError('');
    setImportFeedback('');

    const selected = candidates.filter((c) => c.selected);
    if (selected.length === 0) {
      setUploadError(
        isAr
          ? 'اختر صفاً واحداً على الأقل بعد التحقق من التاريخ والوقت.'
          : 'Select at least one verified row to save.'
      );
      return;
    }

    // Strict verification rule: NEVER save rows that still have uncertain or missing dates/times
    const unverified = selected.filter((row) => {
      const needsWeekday = row.kind === 'lecture' || row.kind === 'section';
      const missingDate = needsWeekday
        ? row.dayOfWeek === null || row.dateUncertain
        : !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || row.dateUncertain;
      const missingTime =
        row.kind !== 'assignment' &&
        (!/^\d{2}:\d{2}$/.test(row.startTime) || row.timeUncertain);
      return missingDate || missingTime || !row.subject.trim();
    });

    if (unverified.length > 0) {
      setUploadError(
        isAr
          ? `يوجد ${unverified.length} صف محدد يحتوي على تاريخ أو وقت غير مؤكد. يرجى مراجعة وتأكيد التاريخ والوقت أولاً — لن يتم حفظ مواعيد غير مؤكدة تلقائياً.`
          : `${unverified.length} selected row(s) still have an unconfirmed date or time. Confirm the highlighted date/time fields before saving — uncertain dates are never saved automatically.`
      );
      return;
    }

    // Pre-calculate exact non-duplicate counts synchronously (pure React 19 state update)
    const countExams = selected.filter(
      (row) =>
        row.kind === 'exam' &&
        !vault.exams.some(
          (ex) =>
            ex.title.toLowerCase() === row.subject.trim().toLowerCase() &&
            ex.date === row.date
        )
    ).length;
    const countAssignments = selected.filter(
      (row) =>
        row.kind === 'assignment' &&
        !(vault.assignments ?? []).some(
          (a) =>
            a.title.toLowerCase() === row.subject.trim().toLowerCase() &&
            a.dueDate === row.date
        )
    ).length;
    const countCourses = selected.filter(
      (row) => row.kind === 'lecture' || row.kind === 'section'
    ).length;

    onUpdate((prev) => {
      const nextExams = [...prev.exams];
      const nextAssignments = [...(prev.assignments ?? [])];
      const nextCourses = [...prev.courses];

      for (const row of selected) {
        const cleanSubj = row.subject.trim();
        if (row.kind === 'exam') {
          const dup = nextExams.some(
            (ex) =>
              ex.title.toLowerCase() === cleanSubj.toLowerCase() &&
              ex.date === row.date
          );
          if (!dup) {
            nextExams.push({
              id: uid('exm'),
              courseId: docCourseId || '',
              title: cleanSubj,
              type: row.examType,
              date: row.date,
              startTime: row.startTime,
              endTime: row.endTime || '11:00',
              room: row.location.trim(),
              instructor: row.instructor.trim() || undefined,
              notes: row.notes.trim() || undefined,
              topics: [],
              completed: false,
              reminders: createDefaultExamReminders(),
            });
          }
        } else if (row.kind === 'assignment') {
          const dup = nextAssignments.some(
            (a) =>
              a.title.toLowerCase() === cleanSubj.toLowerCase() &&
              a.dueDate === row.date
          );
          if (!dup) {
            nextAssignments.push({
              id: uid('asg'),
              courseId: docCourseId || '',
              title: cleanSubj,
              dueDate: row.date,
              dueTime: row.startTime || undefined,
              priority: 'high',
              status: 'todo',
              location: row.location.trim() || undefined,
              instructor: row.instructor.trim() || undefined,
              notes: row.notes.trim() || undefined,
              createdAt: Date.now(),
            });
          }
        } else {
          // Lecture or Section
          const slotType: CourseSlot['type'] =
            row.kind === 'section' ? 'section' : 'lecture';
          const existingIdx = nextCourses.findIndex(
            (c) =>
              c.title.toLowerCase() === cleanSubj.toLowerCase() ||
              c.code.toLowerCase() === cleanSubj.toLowerCase()
          );
          const newSlot: CourseSlot = {
            id: uid('slt'),
            dayOfWeek: row.dayOfWeek ?? 0,
            start: row.startTime,
            end: row.endTime || '11:30',
            type: slotType,
            room: row.location.trim() || undefined,
          };

          if (existingIdx >= 0) {
            const target = nextCourses[existingIdx];
            const slotDup = target.slots.some(
              (sl) =>
                sl.dayOfWeek === newSlot.dayOfWeek &&
                sl.start === newSlot.start &&
                sl.type === newSlot.type
            );
            if (!slotDup) {
              nextCourses[existingIdx] = {
                ...target,
                slots: [...target.slots, newSlot],
              };
            }
          } else {
            const autoCode = cleanSubj
              .split(/\s+/)
              .map((w) => w[0] ?? '')
              .join('')
              .toUpperCase()
              .slice(0, 5) || 'CRS';
            nextCourses.push({
              id: uid('crs'),
              code: autoCode,
              title: cleanSubj,
              instructor: row.instructor.trim(),
              room: row.location.trim(),
              credits: 3,
              color: COURSE_COLORS[nextCourses.length % COURSE_COLORS.length],
              attended: 0,
              totalClasses: 0,
              slots: [newSlot],
              assignments: [],
            });
          }
        }
      }

      return {
        ...prev,
        exams: nextExams,
        assignments: nextAssignments,
        courses: nextCourses,
      };
    });

    setCandidates((prev) => prev.filter((c) => !c.selected));
    setImportFeedback(
      isAr
        ? `تم الحفظ بنجاح: ${countExams} امتحان، ${countCourses} محاضرة/سكشن، ${countAssignments} تكليف (مع منع التكرار).`
        : `Saved verified items: ${countExams} exam(s), ${countCourses} lecture/section slot(s), ${countAssignments} assignment(s) (duplicates skipped).`
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      {/* University Center Header & 5-Module Navigation */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold">
              {isAr ? 'المركز الجامعي الذكي' : 'University & Academic Center'}
            </h1>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              {isAr
                ? 'المحاضرات والسكاشن · الامتحانات · خطة المذاكرة · التكليفات · المستندات واستخراج الجداول (OCR)'
                : 'Lectures & Sections · Exams · Study Planner · Assignments · Documents & Bilingual OCR'}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="University Center sections"
          className="flex flex-wrap p-1 rounded-2xl bg-[var(--surface-subtle)] gap-1"
        >
          {[
            {
              id: 'lectures' as const,
              label: isAr ? `المحاضرات (${vault.courses.length})` : `Lectures (${vault.courses.length})`,
            },
            {
              id: 'exams' as const,
              label: isAr ? `الامتحانات (${vault.exams.length})` : `Exams (${vault.exams.length})`,
            },
            {
              id: 'study' as const,
              label: isAr ? `خطة المذاكرة (${studySessions.length})` : `Study Planner (${studySessions.length})`,
            },
            {
              id: 'assignments' as const,
              label: isAr ? `التكليفات (${assignments.length})` : `Assignments (${assignments.length})`,
            },
            {
              id: 'docs' as const,
              label: isAr ? `المستندات و OCR (${academicDocs.length})` : `Docs & OCR (${academicDocs.length})`,
            },
          ].map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'text-white shadow-sm'
                  : 'hover:bg-[var(--surface-hover)]'
              }`}
              style={tab === item.id ? { background: 'var(--accent)' } : undefined}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ============================================================
          SECTION 1: LECTURE & SECTION SCHEDULE
         ============================================================ */}
      {tab === 'lectures' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
              {isAr
                ? 'أضف موادك ومحاضراتك والسكاشن والمعامل لمتابعة الجدول والحضور.'
                : 'Manage weekly lectures, sections, and lab slots with attendance tracking.'}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('docs')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center gap-1.5 cursor-pointer"
              >
                <ScanText className="w-3.5 h-3.5" />
                <span>{isAr ? 'رفع جدول بالـ OCR' : 'Import via OCR'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCourseModal(true)}
                className="min-h-[38px] px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.courses.addCourse}</span>
              </button>
            </div>
          </div>

          {vault.courses.length === 0 ? (
            <div className="glass-card p-8 text-center space-y-2">
              <GraduationCap className="w-8 h-8 mx-auto opacity-45" />
              <div className="text-sm font-semibold">
                {isAr
                  ? 'لا توجد مواد دراسية بعد — أضف مادة يدوياً أو ارفع صورة الجدول في تبويب المستندات و OCR.'
                  : 'No courses added yet — add a course manually or upload your lecture/section schedule in Docs & OCR.'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {vault.courses.map((c) => {
                const attPct =
                  c.totalClasses > 0
                    ? Math.round((c.attended / c.totalClasses) * 100)
                    : 100;
                return (
                  <div
                    key={c.id}
                    className="glass-card p-4 space-y-3 border border-[var(--glass-border)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-9 rounded-full shrink-0"
                          style={{ background: c.color }}
                        />
                        <div>
                          <div className="text-xs font-bold" style={{ color: c.color }}>
                            {c.code} · {c.credits} cr
                          </div>
                          <div className="text-sm font-bold leading-snug">{c.title}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            courses: prev.courses.filter((x) => x.id !== c.id),
                          }))
                        }
                        aria-label={`Delete ${c.title}`}
                        className="p-1.5 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {(c.instructor || c.room) && (
                      <div
                        className="text-[11px] flex flex-wrap gap-3"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {c.instructor && (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {c.instructor}
                          </span>
                        )}
                        {c.room && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {c.room}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {c.slots.map((sl) => (
                        <div
                          key={sl.id}
                          className="text-[11px] px-2.5 py-1.5 rounded-xl bg-[var(--surface-subtle)] flex items-center justify-between gap-2 tabular"
                        >
                          <span>
                            <strong>
                              {isAr ? DAY_NAMES_AR[sl.dayOfWeek] : DAY_NAMES_EN[sl.dayOfWeek]}
                            </strong>{' '}
                            · {sl.type}
                            {sl.room ? ` (${sl.room})` : ''}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold">
                              {sl.start}–{sl.end}
                            </span>
                            {c.slots.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdate((prev) => ({
                                    ...prev,
                                    courses: prev.courses.map((crs) =>
                                      crs.id === c.id
                                        ? {
                                            ...crs,
                                            slots: crs.slots.filter((x) => x.id !== sl.id),
                                          }
                                        : crs
                                    ),
                                  }))
                                }
                                className="hover:text-rose-400 cursor-pointer"
                                aria-label="Remove slot"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => setSlotCourseId(c.id)}
                        className="text-[11px] font-semibold hover:underline cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        {isAr ? '+ إضافة موعد محاضرة / سكشن / معمل' : '+ Add lecture / section / lab slot'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--glass-border)] text-xs">
                      <span className="tabular font-semibold">
                        {t.courses.attendance}: {attPct}% ({c.attended}/{c.totalClasses})
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              courses: prev.courses.map((x) =>
                                x.id === c.id
                                  ? {
                                      ...x,
                                      attended: x.attended + 1,
                                      totalClasses: x.totalClasses + 1,
                                    }
                                  : x
                              ),
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold cursor-pointer"
                        >
                          +P
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              courses: prev.courses.map((x) =>
                                x.id === c.id
                                  ? { ...x, totalClasses: x.totalClasses + 1 }
                                  : x
                              ),
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold cursor-pointer"
                        >
                          +A
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          SECTION 2: EXAMS, COUNTDOWNS & EDITABLE REMINDERS
         ============================================================ */}
      {tab === 'exams' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {isAr
                ? 'يدعم الميدتيرم، الفاينال، الكويز، العملي، الشفوي، وتنبيهات مخصصة (7 أيام، 3 أيام، يوم، ساعتين).'
                : 'Supports Midterm, Final, Quiz, Practical, Oral & Project exams with editable 7d / 3d / 1d / 2h reminders.'}
            </div>
            <button
              type="button"
              onClick={() => setExamModal(true)}
              className="min-h-[38px] px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.courses.addExam}</span>
            </button>
          </div>

          {sortedExams.length === 0 ? (
            <div className="glass-card p-8 text-center space-y-2">
              <CalendarClock className="w-8 h-8 mx-auto opacity-45" />
              <div className="text-sm font-semibold">{t.today.noUpcomingExams}</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {sortedExams.map((ex) => {
                const course = vault.courses.find((c) => c.id === ex.courseId);
                const dLeft = daysUntil(ex.date);
                const topicsDone = ex.topics.filter((tp) => tp.done).length;
                const activeReminders = ex.reminders ?? createDefaultExamReminders();

                return (
                  <div
                    key={ex.id}
                    className={`glass-card p-4 flex flex-col justify-between gap-3 border ${
                      ex.completed
                        ? 'opacity-60 border-transparent'
                        : dLeft <= 7 && dLeft >= 0
                        ? 'border-amber-500/45'
                        : 'border-[var(--glass-border)]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300">
                              {t.courses[ex.type]}
                            </span>
                            {course && (
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                                style={{ background: course.color }}
                              >
                                {course.code}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold">{ex.title}</h3>
                          <div
                            className="tabular text-xs mt-0.5"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {ex.date} · {ex.startTime}–{ex.endTime}
                          </div>
                          {(ex.room || ex.seat || ex.instructor) && (
                            <div
                              className="text-[11px] mt-0.5 flex flex-wrap items-center gap-2"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              {(ex.room || ex.seat) && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  {ex.room}
                                  {ex.seat ? ` · ${ex.seat}` : ''}
                                </span>
                              )}
                              {ex.instructor && (
                                <span className="inline-flex items-center gap-1">
                                  <User className="w-3 h-3" />
                                  {ex.instructor}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="text-center px-2.5 py-1.5 rounded-xl bg-[var(--surface-subtle)] shrink-0">
                          <div className="tabular font-bold text-lg leading-none">
                            {ex.completed ? '✓' : dLeft < 0 ? 'Past' : dLeft}
                          </div>
                          {!ex.completed && dLeft >= 0 && (
                            <div className="text-[9px] uppercase mt-0.5">{t.common.days}</div>
                          )}
                        </div>
                      </div>

                      {/* Editable Reminder Chips (7d, 3d, 1d, 2h) */}
                      <div className="space-y-1 pt-1.5 border-t border-[var(--glass-border)]">
                        <div
                          className="text-[10px] font-semibold flex items-center gap-1"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <Bell className="w-3 h-3" />
                          <span>{isAr ? 'التذكيرات:' : 'Reminders:'}</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {REMINDER_PRESETS.map((rp) => {
                            const rule = activeReminders.find((r) => r.preset === rp.preset);
                            const on = rule ? rule.enabled : false;
                            return (
                              <button
                                key={rp.preset}
                                type="button"
                                onClick={() =>
                                  toggleExamReminderPreset(ex.id, rp.preset, rp.minutesBefore)
                                }
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                                  on
                                    ? 'bg-emerald-500/18 text-emerald-400 border-emerald-500/40'
                                    : 'bg-[var(--surface-subtle)] border-transparent opacity-60'
                                }`}
                              >
                                {rp.preset}
                              </button>
                            );
                          })}
                          {activeReminders
                            .filter((r) => r.preset === 'custom' && r.enabled)
                            .map((r) => (
                              <span
                                key={r.id}
                                className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-sky-500/18 text-sky-300 tabular"
                              >
                                {Math.round(r.minutesBefore / 60)}h
                              </span>
                            ))}
                        </div>
                      </div>

                      {ex.topics.length > 0 && (
                        <div className="space-y-1 pt-1.5 border-t border-[var(--glass-border)]">
                          <div
                            className="flex justify-between text-[10px] font-semibold"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            <span>{t.courses.topics}</span>
                            <span className="tabular">
                              {topicsDone}/{ex.topics.length}
                            </span>
                          </div>
                          {ex.topics.map((tp) => (
                            <button
                              key={tp.id}
                              type="button"
                              onClick={() =>
                                onUpdate((prev) => ({
                                  ...prev,
                                  exams: prev.exams.map((x) =>
                                    x.id === ex.id
                                      ? {
                                          ...x,
                                          topics: x.topics.map((t2) =>
                                            t2.id === tp.id ? { ...t2, done: !t2.done } : t2
                                          ),
                                        }
                                      : x
                                  ),
                                }))
                              }
                              className="w-full flex items-center gap-2 text-xs text-start py-0.5 cursor-pointer"
                            >
                              <span
                                className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                  tp.done
                                    ? 'bg-emerald-500 border-emerald-500 text-white'
                                    : 'border-slate-400/50'
                                }`}
                              >
                                {tp.done && <Check className="w-2.5 h-2.5" />}
                              </span>
                              <span className={tp.done ? 'line-through opacity-55' : ''}>
                                {tp.text}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--glass-border)]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              exams: prev.exams.map((x) =>
                                x.id === ex.id ? { ...x, completed: !x.completed } : x
                              ),
                            }))
                          }
                          className="text-xs font-semibold text-emerald-500 hover:underline cursor-pointer"
                        >
                          {ex.completed
                            ? isAr
                              ? 'إعادة الفتح'
                              : 'Reopen'
                            : `✓ ${t.common.done}`}
                        </button>
                        {!ex.completed && (
                          <button
                            type="button"
                            onClick={() => generateRevisionSessionsForExam(ex)}
                            className="text-[11px] font-semibold text-sky-400 hover:underline cursor-pointer"
                          >
                            {isAr ? '+ خطة مراجعة' : '+ Plan revision'}
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            exams: prev.exams.filter((x) => x.id !== ex.id),
                          }))
                        }
                        aria-label={`Delete ${ex.title}`}
                        className="p-1 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          SECTION 3: STUDY PLANNER
         ============================================================ */}
      {tab === 'study' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleAddStudySession}
            className="lg:col-span-4 glass-card p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <BookOpen className="w-4 h-4 text-emerald-500" />
              <span>{isAr ? 'جدولة جلسة مذاكرة' : 'Schedule Study Session'}</span>
            </div>

            <input
              type="text"
              required
              value={studySubject}
              onChange={(e) => setStudySubject(e.target.value)}
              placeholder={
                isAr
                  ? 'موضوع المذاكرة (مثال: مراجعة شبكات الفصل 4)'
                  : 'Study topic (e.g. OS Memory Paging Ch. 4)'
              }
              className="glass-input w-full px-3 py-2 text-xs min-h-[40px]"
            />

            <select
              value={studyExamId}
              onChange={(e) => setStudyExamId(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs min-h-[40px]"
            >
              <option value="">
                {isAr ? 'ربط بامتحان قادم (اختياري)' : 'Link to upcoming exam (optional)'}
              </option>
              {vault.exams
                .filter((x) => !x.completed)
                .map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.date})
                  </option>
                ))}
            </select>

            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                required
                value={studyDate}
                onChange={(e) => setStudyDate(e.target.value)}
                className="glass-input px-2.5 py-2 text-xs tabular"
              />
              <input
                type="time"
                value={studyTime}
                onChange={(e) => setStudyTime(e.target.value)}
                className="glass-input px-2.5 py-2 text-xs tabular"
              />
              <input
                type="number"
                min={15}
                max={360}
                step={15}
                value={studyDuration}
                onChange={(e) => setStudyDuration(Number(e.target.value))}
                className="glass-input px-2.5 py-2 text-xs tabular"
                aria-label="Duration minutes"
              />
            </div>

            <input
              type="text"
              value={studyNotes}
              onChange={(e) => setStudyNotes(e.target.value)}
              placeholder={isAr ? 'ملاحظات أو صفحات المراجعة...' : 'Notes or target pages...'}
              className="glass-input w-full px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="min-h-[40px] w-full py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {isAr ? 'إضافة لخطة المذاكرة' : 'Add to Study Plan'}
            </button>
          </form>

          <div className="lg:col-span-8 glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                {isAr ? 'جلسات المذاكرة المجدولة' : 'Planned Study Sessions'}
              </h2>
              <span className="text-xs tabular" style={{ color: 'var(--ink-muted)' }}>
                {studySessions.filter((s) => s.completed).length} / {studySessions.length}{' '}
                {t.common.done}
              </span>
            </div>

            {sortedStudy.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--ink-muted)' }}>
                {isAr
                  ? 'لم تضف جلسات مذاكرة بعد — أضف جلسة من النموذج أو اضغط "+ خطة مراجعة" على أي امتحان.'
                  : 'No study sessions planned yet — schedule a session or click "+ Plan revision" on any upcoming exam.'}
              </p>
            ) : (
              <div className="space-y-2">
                {sortedStudy.map((s) => (
                  <div
                    key={s.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                      s.completed
                        ? 'bg-[var(--surface-subtle)] opacity-60 border-transparent'
                        : 'bg-[var(--surface-subtle)] border-[var(--glass-border)]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            studySessions: (prev.studySessions ?? []).map((x) =>
                              x.id === s.id ? { ...x, completed: !x.completed } : x
                            ),
                            exams:
                              !s.completed && s.examId
                                ? prev.exams.map((ex) =>
                                    ex.id === s.examId
                                      ? {
                                          ...ex,
                                          studyMinutes:
                                            (ex.studyMinutes ?? 0) + s.durationMin,
                                        }
                                      : ex
                                  )
                                : prev.exams,
                          }))
                        }
                        aria-label={`Toggle ${s.subject}`}
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                          s.completed
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-400/50'
                        }`}
                      >
                        {s.completed && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold ${
                            s.completed ? 'line-through' : ''
                          }`}
                        >
                          {s.subject}
                        </div>
                        <div
                          className="text-xs tabular mt-0.5"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {s.date}
                          {s.startTime ? ` · ${s.startTime}` : ''} · {s.durationMin}{' '}
                          {t.common.min}
                        </div>
                        {s.notes && (
                          <div
                            className="text-[11px] mt-0.5"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {s.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          studySessions: (prev.studySessions ?? []).filter(
                            (x) => x.id !== s.id
                          ),
                        }))
                      }
                      aria-label="Delete study session"
                      className="p-1.5 hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          SECTION 4: ASSIGNMENTS & DEADLINES
         ============================================================ */}
      {tab === 'assignments' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'todo', 'in-progress', 'done'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAsgnFilter(st)}
                  className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                    asgnFilter === st
                      ? 'bg-[var(--accent)] text-white'
                      : 'glass-pill'
                  }`}
                >
                  {st === 'all'
                    ? t.common.all
                    : st === 'todo'
                    ? isAr
                      ? 'قيد الانتظار'
                      : 'To Do'
                    : st === 'in-progress'
                    ? isAr
                      ? 'جاري التنفيذ'
                      : 'In Progress'
                    : t.common.done}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAsgnModal(true)}
              className="min-h-[38px] px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة تكليف / تسليم' : 'Add Assignment'}</span>
            </button>
          </div>

          {filteredAssignments.length === 0 ? (
            <div className="glass-card p-8 text-center space-y-2">
              <ClipboardList className="w-8 h-8 mx-auto opacity-45" />
              <div className="text-sm font-semibold">
                {isAr
                  ? 'لا توجد تكليفات أو شيتات في هذه القائمة.'
                  : 'No assignments in this view yet.'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredAssignments.map((a) => {
                const course = vault.courses.find((c) => c.id === a.courseId);
                const dLeft = daysUntil(a.dueDate);
                return (
                  <div
                    key={a.id}
                    className={`glass-card p-4 space-y-2.5 border ${
                      a.status === 'done'
                        ? 'opacity-60 border-transparent'
                        : dLeft < 0
                        ? 'border-rose-500/45'
                        : dLeft <= 2
                        ? 'border-amber-500/45'
                        : 'border-[var(--glass-border)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              a.priority === 'high'
                                ? 'bg-rose-500/20 text-rose-400'
                                : a.priority === 'medium'
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-sky-500/20 text-sky-400'
                            }`}
                          >
                            {a.priority}
                          </span>
                          {course && (
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                              style={{ background: course.color }}
                            >
                              {course.code}
                            </span>
                          )}
                        </div>
                        <h3
                          className={`text-sm font-bold ${
                            a.status === 'done' ? 'line-through' : ''
                          }`}
                        >
                          {a.title}
                        </h3>
                        <div
                          className="text-xs tabular mt-0.5"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          Due {a.dueDate}
                          {a.dueTime ? ` · ${a.dueTime}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            assignments: (prev.assignments ?? []).filter(
                              (x) => x.id !== a.id
                            ),
                          }))
                        }
                        aria-label={`Delete ${a.title}`}
                        className="p-1 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {a.notes && (
                      <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        {a.notes}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--glass-border)]">
                      <select
                        value={a.status}
                        onChange={(e) =>
                          onUpdate((prev) => ({
                            ...prev,
                            assignments: (prev.assignments ?? []).map((x) =>
                              x.id === a.id
                                ? {
                                    ...x,
                                    status: e.target.value as AcademicAssignment['status'],
                                  }
                                : x
                            ),
                          }))
                        }
                        className="glass-input px-2.5 py-1 text-xs"
                        aria-label="Assignment status"
                      >
                        <option value="todo">{isAr ? 'قيد الانتظار' : 'To Do'}</option>
                        <option value="in-progress">
                          {isAr ? 'جاري التنفيذ' : 'In Progress'}
                        </option>
                        <option value="done">{t.common.done}</option>
                      </select>

                      <span className="text-[11px] font-semibold tabular" style={{ color: 'var(--ink-muted)' }}>
                        {a.status === 'done'
                          ? '✓'
                          : dLeft < 0
                          ? isAr
                            ? 'متأخر'
                            : 'Overdue'
                          : dLeft === 0
                          ? isAr
                            ? 'اليوم'
                            : 'Due today'
                          : `${dLeft}d`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          SECTION 5: ACADEMIC DOCUMENTS & BILINGUAL OCR (ARABIC + ENGLISH)
         ============================================================ */}
      {tab === 'docs' && (
        <div className="space-y-4">
          {/* Upload & OCR Controls */}
          <div className="glass-card p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <ScanText className="w-5 h-5 text-emerald-500" />
                  <span>
                    {isAr
                      ? 'رفع المستندات واستخراج الجداول بالـ OCR (عربي + إنجليزي)'
                      : 'Document Library & Bilingual OCR (Arabic + English)'}
                  </span>
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  {isAr
                    ? 'ارفع جداول الامتحانات أو المحاضرات أو السكاشن أو الإعلانات (PDF, PNG, JPG, WebP, TXT, CSV, ICS). يتم فحص الملف أمنياً ومراجعة كل تاريخ قبل الحفظ.'
                    : 'Upload exam schedules, lecture/section tables, announcements, or assignments (PDF, PNG, JPG, WebP, TXT, CSV, ICS). Files are magic-byte verified and extracted rows require your confirmation before saving.'}
                </p>
              </div>
            </div>

            {uploadError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-medium flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {importFeedback && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{importFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="text-xs space-y-1">
                <span className="font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'نوع المستند' : 'Document category'}
                </span>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as AcademicDocCategory)}
                  className="glass-input w-full px-3 py-2 text-xs min-h-[40px]"
                >
                  <option value="exam-schedule">
                    {isAr ? 'جدول امتحانات' : 'Exam Schedule'}
                  </option>
                  <option value="lecture-schedule">
                    {isAr ? 'جدول محاضرات' : 'Lecture Schedule'}
                  </option>
                  <option value="section-schedule">
                    {isAr ? 'جدول سكاشن / معامل' : 'Section / Lab Schedule'}
                  </option>
                  <option value="announcement">
                    {isAr ? 'إعلان جامعي' : 'University Announcement'}
                  </option>
                  <option value="assignment">
                    {isAr ? 'ملف تكليف / واجب' : 'Assignment Document'}
                  </option>
                  <option value="notes">
                    {isAr ? 'ملخص / محاضرة' : 'Course Notes'}
                  </option>
                </select>
              </label>

              <label className="text-xs space-y-1">
                <span className="font-semibold block" style={{ color: 'var(--ink-secondary)' }}>
                  {isAr ? 'ربط بمادة (اختياري)' : 'Link to course (optional)'}
                </span>
                <select
                  value={docCourseId}
                  onChange={(e) => setDocCourseId(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-xs min-h-[40px]"
                >
                  <option value="">{isAr ? 'عام / تلقائي' : 'General / Auto'}</option>
                  {vault.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-col justify-end gap-2">
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={runOcrOnUpload}
                    onChange={(e) => setRunOcrOnUpload(e.target.checked)}
                  />
                  <span>
                    {isAr
                      ? 'استخراج المواعيد بالـ OCR تلقائياً عند الرفع'
                      : 'Extract schedule via OCR on upload'}
                  </span>
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.ics,application/pdf,image/png,image/jpeg,image/webp,text/plain"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <button
                  type="button"
                  disabled={ocrBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  style={{ background: 'var(--accent)' }}
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {ocrBusy
                      ? isAr
                        ? 'جاري التحليل...'
                        : 'Extracting...'
                      : isAr
                      ? 'اختر ملف PDF أو صورة أو جدول'
                      : 'Upload PDF, Image, or Schedule'}
                  </span>
                </button>
              </div>
            </div>

            {/* OCR Progress Bar */}
            {ocrBusy && (
              <div className="space-y-1.5 p-3 rounded-xl bg-[var(--surface-subtle)]">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{ocrStatus}</span>
                  <span className="tabular">{ocrPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-black/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                    style={{ width: `${ocrPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Paste / Edit Raw OCR Text & Re-Parse */}
            <details className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] p-3.5 text-xs">
              <summary className="font-semibold cursor-pointer select-none flex items-center justify-between">
                <span>
                  {isAr
                    ? 'النص المستخرج / لصق نص جدول مباشرة للتحليل (عربي + إنجليزي)'
                    : 'Extracted OCR Text / Paste Schedule Text to Parse (Arabic + English)'}
                </span>
                <span className="text-[11px] opacity-65">
                  {extractedRawText ? `${extractedRawText.length} chars` : isAr ? 'فتح' : 'Expand'}
                </span>
              </summary>
              <div className="mt-3 space-y-2.5">
                <textarea
                  rows={5}
                  value={extractedRawText}
                  onChange={(e) => setExtractedRawText(e.target.value)}
                  placeholder={
                    'Operating Systems Final | 2027-01-14 | 09:00 - 12:00 | Hall A | Dr. Ahmed\nامتحان شبكات الحاسب فاينال 2027-01-18 10:00 صباحا مدرج 3 د. محمد'
                  }
                  className="glass-input w-full p-3 text-xs font-mono"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseScheduleCandidates(
                        extractedRawText,
                        docCategory,
                        {
                          exams: vault.exams,
                          courses: vault.courses,
                          assignments: vault.assignments ?? [],
                        }
                      );
                      setCandidates(parsed);
                    }}
                    className="min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white cursor-pointer"
                  >
                    {isAr ? 'تحليل النص إلى جدول التحقق' : 'Parse Text into Verification Table'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCandidates((prev) => [
                        ...prev,
                        {
                          id: uid('ocr'),
                          selected: true,
                          kind: 'exam',
                          examType: 'final',
                          subject: '',
                          date: today,
                          startTime: '09:00',
                          endTime: '11:00',
                          dayOfWeek: 0,
                          location: '',
                          instructor: '',
                          notes: '',
                          dateUncertain: false,
                          timeUncertain: false,
                          isDuplicate: false,
                          rawLine: 'Manual entry',
                        },
                      ])
                    }
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-black/15 hover:bg-black/25 cursor-pointer"
                  >
                    {isAr ? '+ إضافة صف يدوي' : '+ Add manual row'}
                  </button>
                </div>
              </div>
            </details>
          </div>

          {/* USER VERIFICATION TABLE — NEVER AUTO-SAVES UNCERTAIN DATES/TIMES */}
          {candidates.length > 0 && (
            <div className="glass-card p-5 space-y-3.5 border border-emerald-500/35">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span>
                      {isAr
                        ? `مراجعة وتأكيد البيانات المستخرجة (${candidates.length})`
                        : `Verify Extracted Schedule Items (${candidates.length})`}
                    </span>
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    {isAr
                      ? 'راجع كل صف وعدّل أي حقل قبل الحفظ. الصفوف المظللة باللون الكهرماني تحتاج تأكيد التاريخ أو الوقت ولن تُحفظ تلقائياً.'
                      : 'Review and edit extracted fields before saving. Amber rows have uncertain dates or times and will never be saved until you confirm them.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCandidates([])}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveVerifiedCandidates}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    {isAr
                      ? `حفظ العناصر المؤكدة (${candidates.filter((c) => c.selected).length})`
                      : `Save Verified Items (${candidates.filter((c) => c.selected).length})`}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {candidates.map((row) => {
                  const needsReview = row.dateUncertain || row.timeUncertain;
                  const needsWeekday =
                    row.kind === 'lecture' || row.kind === 'section';

                  return (
                    <div
                      key={row.id}
                      className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${
                        row.isDuplicate
                          ? 'bg-slate-500/10 border-slate-500/30 opacity-75'
                          : needsReview
                          ? 'bg-amber-500/10 border-amber-500/45'
                          : 'bg-[var(--surface-subtle)] border-[var(--glass-border)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) =>
                              updateCandidate(row.id, { selected: e.target.checked })
                            }
                          />
                          <span>
                            {row.subject || (isAr ? 'مادة بدون اسم' : 'Untitled subject')}
                          </span>
                        </label>

                        <div className="flex items-center gap-1.5">
                          {row.isDuplicate && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/25 text-slate-300">
                              {isAr ? 'مكرر' : 'Duplicate'}
                            </span>
                          )}
                          {needsReview ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/25 text-amber-300">
                              {isAr ? 'يرجى تأكيد التاريخ/الوقت' : 'Confirm date/time'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                              {isAr ? 'جاهز للحفظ' : 'Verified'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setCandidates((prev) =>
                                prev.filter((c) => c.id !== row.id)
                              )
                            }
                            aria-label="Remove candidate row"
                            className="p-1 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
                        <select
                          value={row.kind}
                          onChange={(e) =>
                            updateCandidate(row.id, {
                              kind: e.target.value as ExtractedAcademicKind,
                            })
                          }
                          className="glass-input px-2.5 py-1.5 text-xs"
                          aria-label="Entry kind"
                        >
                          <option value="exam">{isAr ? 'امتحان' : 'Exam'}</option>
                          <option value="lecture">{isAr ? 'محاضرة' : 'Lecture'}</option>
                          <option value="section">{isAr ? 'سكشن / معمل' : 'Section'}</option>
                          <option value="assignment">
                            {isAr ? 'تكليف / واجب' : 'Assignment'}
                          </option>
                        </select>

                        {row.kind === 'exam' ? (
                          <select
                            value={row.examType}
                            onChange={(e) =>
                              updateCandidate(row.id, {
                                examType: e.target.value as ExamType,
                              })
                            }
                            className="glass-input px-2.5 py-1.5 text-xs"
                            aria-label="Exam type"
                          >
                            <option value="final">{t.courses.final}</option>
                            <option value="midterm">{t.courses.midterm}</option>
                            <option value="quiz">{t.courses.quiz}</option>
                            <option value="practical">{t.courses.practical}</option>
                            <option value="oral">{t.courses.oral}</option>
                            <option value="assignment">{t.courses.assignment}</option>
                          </select>
                        ) : (
                          <input
                            type="text"
                            disabled
                            value={row.kind.toUpperCase()}
                            className="glass-input px-2.5 py-1.5 text-xs opacity-55"
                          />
                        )}

                        <input
                          type="text"
                          value={row.subject}
                          onChange={(e) =>
                            updateCandidate(row.id, { subject: e.target.value })
                          }
                          placeholder={isAr ? 'اسم المادة' : 'Subject'}
                          className="glass-input lg:col-span-2 px-2.5 py-1.5 text-xs font-semibold"
                        />

                        {needsWeekday ? (
                          <select
                            value={row.dayOfWeek ?? ''}
                            onChange={(e) =>
                              updateCandidate(row.id, {
                                dayOfWeek:
                                  e.target.value === ''
                                    ? null
                                    : Number(e.target.value),
                              })
                            }
                            className={`glass-input px-2.5 py-1.5 text-xs ${
                              row.dateUncertain ? 'border-amber-500' : ''
                            }`}
                            aria-label="Day of week"
                          >
                            <option value="">
                              {isAr ? 'اختر اليوم...' : 'Select day...'}
                            </option>
                            {DAY_NAMES_EN.map((d, i) => (
                              <option key={d} value={i}>
                                {isAr ? DAY_NAMES_AR[i] : d}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="date"
                            value={row.date}
                            onChange={(e) =>
                              updateCandidate(row.id, { date: e.target.value })
                            }
                            className={`glass-input px-2.5 py-1.5 text-xs tabular ${
                              row.dateUncertain ? 'border-amber-500' : ''
                            }`}
                            aria-label="Date"
                          />
                        )}

                        <input
                          type="time"
                          value={row.startTime}
                          onChange={(e) =>
                            updateCandidate(row.id, { startTime: e.target.value })
                          }
                          className={`glass-input px-2.5 py-1.5 text-xs tabular ${
                            row.timeUncertain ? 'border-amber-500' : ''
                          }`}
                          aria-label="Start time"
                        />

                        <input
                          type="time"
                          value={row.endTime}
                          onChange={(e) =>
                            updateCandidate(row.id, { endTime: e.target.value })
                          }
                          className="glass-input px-2.5 py-1.5 text-xs tabular"
                          aria-label="End time"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={row.location}
                          onChange={(e) =>
                            updateCandidate(row.id, { location: e.target.value })
                          }
                          placeholder={isAr ? 'القاعة / المدرج / المعمل' : 'Location / Hall / Room'}
                          className="glass-input px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={row.instructor}
                          onChange={(e) =>
                            updateCandidate(row.id, { instructor: e.target.value })
                          }
                          placeholder={isAr ? 'المحاضر / الدكتور' : 'Instructor'}
                          className="glass-input px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={row.notes}
                          onChange={(e) =>
                            updateCandidate(row.id, { notes: e.target.value })
                          }
                          placeholder={isAr ? 'ملاحظات' : 'Notes'}
                          className="glass-input px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="text-[10px] opacity-60 truncate">
                        OCR: {row.rawLine}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stored Academic Documents Library */}
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-sky-400" />
              <span>
                {isAr
                  ? `مكتبة المستندات الجامعية (${academicDocs.length})`
                  : `Academic Document Library (${academicDocs.length})`}
              </span>
            </h3>

            {academicDocs.length === 0 ? (
              <p className="text-xs py-4" style={{ color: 'var(--ink-muted)' }}>
                {isAr
                  ? 'لا توجد مستندات مرفوعة بعد. الملفات المرفوعة تُحفظ محلياً في IndexedDB على جهازك بأمان.'
                  : 'No academic documents uploaded yet. Uploaded PDFs and images are stored locally in IndexedDB on this device.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {academicDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileText className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{doc.name}</div>
                        <div
                          className="text-[11px] tabular mt-0.5"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {doc.category} · {(doc.sizeBytes / 1024).toFixed(1)} KB ·{' '}
                          {new Date(doc.uploadedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={ocrBusy}
                        onClick={() => handleExtractStoredDoc(doc)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-500/18 text-emerald-400 text-[11px] font-semibold cursor-pointer"
                        title="Run OCR schedule extraction"
                      >
                        OCR
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadStoredDoc(doc)}
                        aria-label={`Download ${doc.name}`}
                        className="min-h-[32px] p-1.5 rounded-lg bg-black/15 hover:bg-black/25 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id)}
                        aria-label={`Delete ${doc.name}`}
                        className="min-h-[32px] p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Course Modal */}
      <Modal
        open={courseModal}
        title={t.courses.addCourse}
        onClose={() => setCourseModal(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddCourse} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              className="glass-input px-3 py-2 text-xs uppercase"
              placeholder="CS201"
              value={cCode}
              onChange={(e) => setCCode(e.target.value)}
              required
            />
            <input
              type="text"
              className="glass-input col-span-2 px-3 py-2 text-xs"
              placeholder="Course title"
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              className="glass-input px-3 py-2 text-xs"
              placeholder={t.courses.instructor}
              value={cInstructor}
              onChange={(e) => setCInstructor(e.target.value)}
            />
            <input
              type="text"
              className="glass-input px-3 py-2 text-xs"
              placeholder={t.courses.room}
              value={cRoom}
              onChange={(e) => setCRoom(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-4 gap-2">
            <select
              className="glass-input px-2 py-2 text-xs"
              value={cSlotType}
              onChange={(e) => setCSlotType(e.target.value as CourseSlot['type'])}
            >
              <option value="lecture">Lecture</option>
              <option value="section">Section</option>
              <option value="lab">Lab</option>
              <option value="tutorial">Tutorial</option>
              <option value="online">Online</option>
            </select>
            <select
              className="glass-input px-2 py-2 text-xs"
              value={cDay}
              onChange={(e) => setCDay(Number(e.target.value))}
            >
              {DAY_NAMES_EN.map((d, i) => (
                <option key={d} value={i}>
                  {isAr ? DAY_NAMES_AR[i] : d}
                </option>
              ))}
            </select>
            <input
              type="time"
              className="glass-input px-2 py-2 text-xs"
              value={cStart}
              onChange={(e) => setCStart(e.target.value)}
            />
            <input
              type="time"
              className="glass-input px-2 py-2 text-xs"
              value={cEnd}
              onChange={(e) => setCEnd(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {COURSE_COLORS.map((col) => (
                <button
                  type="button"
                  key={col}
                  onClick={() => setCColor(col)}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                    cColor === col
                      ? 'border-slate-900 dark:border-white scale-110'
                      : 'border-transparent'
                  }`}
                  style={{ background: col }}
                />
              ))}
            </div>
            <label className="text-xs flex items-center gap-1.5">
              {t.courses.credits}:
              <input
                type="number"
                min={1}
                max={8}
                className="glass-input w-14 px-2 py-1 text-xs tabular"
                value={cCredits}
                onChange={(e) => setCCredits(Number(e.target.value))}
              />
            </label>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {t.common.save}
          </button>
        </form>
      </Modal>

      {/* Add Extra Lecture / Section Slot Modal */}
      <Modal
        open={Boolean(slotCourseId)}
        title={isAr ? 'إضافة موعد محاضرة / سكشن' : 'Add Lecture or Section Slot'}
        onClose={() => setSlotCourseId(null)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleAddSlotToCourse} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select
              className="glass-input px-2.5 py-2 text-xs"
              value={sType}
              onChange={(e) => setSType(e.target.value as CourseSlot['type'])}
            >
              <option value="lecture">Lecture</option>
              <option value="section">Section</option>
              <option value="lab">Lab</option>
              <option value="tutorial">Tutorial</option>
              <option value="online">Online</option>
            </select>
            <select
              className="glass-input px-2.5 py-2 text-xs"
              value={sDay}
              onChange={(e) => setSDay(Number(e.target.value))}
            >
              {DAY_NAMES_EN.map((d, i) => (
                <option key={d} value={i}>
                  {isAr ? DAY_NAMES_AR[i] : d}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              value={sStart}
              onChange={(e) => setSStart(e.target.value)}
              className="glass-input px-2.5 py-2 text-xs"
            />
            <input
              type="time"
              value={sEnd}
              onChange={(e) => setSEnd(e.target.value)}
              className="glass-input px-2.5 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            value={sRoom}
            onChange={(e) => setSRoom(e.target.value)}
            placeholder={t.courses.room}
            className="glass-input w-full px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {t.common.save}
          </button>
        </form>
      </Modal>

      {/* Add Exam Modal (with 7d/3d/1d/2h/Custom Reminders & Oral/Assignment support) */}
      <Modal
        open={examModal}
        title={t.courses.addExam}
        onClose={() => setExamModal(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddExam} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select
              className="glass-input px-3 py-2 text-xs"
              value={eCourseId}
              onChange={(e) => setECourseId(e.target.value)}
            >
              <option value="">General / No course</option>
              {vault.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
            <select
              className="glass-input px-3 py-2 text-xs"
              value={eType}
              onChange={(e) => setEType(e.target.value as ExamType)}
            >
              <option value="midterm">{t.courses.midterm}</option>
              <option value="final">{t.courses.final}</option>
              <option value="quiz">{t.courses.quiz}</option>
              <option value="practical">{t.courses.practical}</option>
              <option value="oral">{t.courses.oral}</option>
              <option value="project">{t.courses.project}</option>
              <option value="assignment">{t.courses.assignment}</option>
            </select>
          </div>

          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-sm"
            placeholder="Exam title (e.g. Operating Systems Final)"
            value={eTitle}
            onChange={(e) => setETitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-3 gap-2">
            <input
              type="date"
              className="glass-input px-2 py-2 text-xs"
              value={eDate}
              onChange={(e) => setEDate(e.target.value)}
              required
            />
            <input
              type="time"
              className="glass-input px-2 py-2 text-xs"
              value={eStart}
              onChange={(e) => setEStart(e.target.value)}
            />
            <input
              type="time"
              className="glass-input px-2 py-2 text-xs"
              value={eEnd}
              onChange={(e) => setEEnd(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              className="glass-input px-3 py-2 text-xs"
              placeholder={t.courses.room}
              value={eRoom}
              onChange={(e) => setERoom(e.target.value)}
            />
            <input
              type="text"
              className="glass-input px-3 py-2 text-xs"
              placeholder={t.courses.seat}
              value={eSeat}
              onChange={(e) => setESeat(e.target.value)}
            />
            <input
              type="text"
              className="glass-input px-3 py-2 text-xs"
              placeholder={t.courses.instructor}
              value={eInstructor}
              onChange={(e) => setEInstructor(e.target.value)}
            />
          </div>

          {/* Editable Exam Reminders */}
          <div className="p-3 rounded-xl bg-[var(--surface-subtle)] space-y-2 text-xs">
            <div className="font-semibold flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-emerald-500" />
              <span>{isAr ? 'تذكيرات الامتحان' : 'Exam reminders'}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_PRESETS.map((rp) => {
                const on = eReminders.find((r) => r.preset === rp.preset)?.enabled ?? false;
                return (
                  <button
                    key={rp.preset}
                    type="button"
                    onClick={() =>
                      setEReminders((prev) =>
                        prev.map((r) =>
                          r.preset === rp.preset ? { ...r, enabled: !r.enabled } : r
                        )
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      on
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-black/10 border-transparent opacity-65'
                    }`}
                  >
                    {isAr ? rp.labelAr : rp.labelEn}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <span style={{ color: 'var(--ink-muted)' }}>
                {isAr ? 'تذكير مخصص (قبل كم ساعة؟):' : 'Custom reminder (hours before):'}
              </span>
              <input
                type="number"
                min={1}
                max={720}
                placeholder="e.g. 12"
                value={eCustomRemHours}
                onChange={(e) => setECustomRemHours(e.target.value)}
                className="glass-input w-20 px-2 py-1 text-xs tabular"
              />
            </div>
          </div>

          <textarea
            rows={2}
            className="glass-input w-full p-2.5 text-xs"
            placeholder="Revision topics (one per line)"
            value={eTopicsText}
            onChange={(e) => setETopicsText(e.target.value)}
          />
          <input
            type="text"
            className="glass-input w-full px-3 py-2 text-xs"
            placeholder="Notes (optional)"
            value={eNotes}
            onChange={(e) => setENotes(e.target.value)}
          />

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {t.common.save}
          </button>
        </form>
      </Modal>

      {/* Add Assignment Modal */}
      <Modal
        open={asgnModal}
        title={isAr ? 'إضافة تكليف أو تسليم' : 'Add Assignment / Deadline'}
        onClose={() => setAsgnModal(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddAssignment} className="space-y-3">
          <input
            type="text"
            required
            value={aTitle}
            onChange={(e) => setATitle(e.target.value)}
            placeholder={
              isAr ? 'عنوان التكليف (مثال: تسليم مشروع قواعد البيانات)' : 'Assignment title'
            }
            className="glass-input w-full px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={aCourseId}
              onChange={(e) => setACourseId(e.target.value)}
              className="glass-input px-3 py-2 text-xs"
            >
              <option value="">General / No course</option>
              {vault.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
            <select
              value={aPriority}
              onChange={(e) =>
                setAPriority(e.target.value as 'low' | 'medium' | 'high')
              }
              className="glass-input px-3 py-2 text-xs"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              required
              value={aDueDate}
              onChange={(e) => setADueDate(e.target.value)}
              className="glass-input px-3 py-2 text-xs tabular"
            />
            <input
              type="time"
              value={aDueTime}
              onChange={(e) => setADueTime(e.target.value)}
              className="glass-input px-3 py-2 text-xs tabular"
            />
          </div>
          <input
            type="text"
            value={aInstructor}
            onChange={(e) => setAInstructor(e.target.value)}
            placeholder={t.courses.instructor}
            className="glass-input w-full px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={aNotes}
            onChange={(e) => setANotes(e.target.value)}
            placeholder="Submission instructions or notes..."
            className="glass-input w-full p-2.5 text-xs"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {t.common.save}
          </button>
        </form>
      </Modal>
    </motion.div>
  );
};
