import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  GraduationCap,
  CalendarClock,
  Check,
  MapPin,
  User,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { CourseItem, ExamItem, ExamType, VaultData } from '@shared/types';
import { DAY_NAMES_AR, DAY_NAMES_EN, getT } from '@shared/i18n';
import { todayKey, uid } from '@shared/defaults';
import { Modal } from '../components/Modal';

interface CoursesExamsViewProps {
  vault: VaultData;
  onUpdate: (updater: (prev: VaultData) => VaultData) => void;
}

const COURSE_COLORS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#e11d48', '#0ea5e9', '#4f46e5'];

export const CoursesExamsView: React.FC<CoursesExamsViewProps> = ({ vault, onUpdate }) => {
  const lang = vault.settings.language;
  const isAr = lang === 'ar';
  const t = getT(lang);
  const today = todayKey();

  const [courseModal, setCourseModal] = useState(false);
  const [cCode, setCCode] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cInstructor, setCInstructor] = useState('');
  const [cRoom, setCRoom] = useState('');
  const [cCredits, setCCredits] = useState(3);
  const [cColor, setCColor] = useState(COURSE_COLORS[0]);
  const [cDay, setCDay] = useState(0);
  const [cStart, setCStart] = useState('10:00');
  const [cEnd, setCEnd] = useState('11:30');

  const [examModal, setExamModal] = useState(false);
  const [eCourseId, setECourseId] = useState('');
  const [eTitle, setETitle] = useState('');
  const [eType, setEType] = useState<ExamType>('midterm');
  const [eDate, setEDate] = useState(today);
  const [eStart, setEStart] = useState('09:00');
  const [eEnd, setEEnd] = useState('11:00');
  const [eRoom, setERoom] = useState('');
  const [eSeat, setESeat] = useState('');
  const [eTopicsText, setETopicsText] = useState('');

  const sortedExams = useMemo(
    () =>
      [...vault.exams].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.date.localeCompare(b.date);
      }),
    [vault.exams]
  );

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cCode.trim() || !cTitle.trim()) return;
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
          type: 'lecture',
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

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eTitle.trim()) return;
    const topics = eTopicsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text) => ({ id: uid('top'), text, done: false }));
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
      topics,
      completed: false,
    };
    onUpdate((prev) => ({ ...prev, exams: [...prev.exams, item] }));
    setExamModal(false);
    setETitle('');
    setERoom('');
    setESeat('');
    setETopicsText('');
  };

  const daysUntil = (dateStr: string) =>
    Math.ceil(
      (new Date(`${dateStr}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86_400_000
    );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1440px] mx-auto px-4 pb-8 pt-2 space-y-4"
    >
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold">{t.courses.title}</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCourseModal(true)}
            className="px-4 py-2 rounded-full text-xs font-semibold bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.courses.addCourse}
          </button>
          <button
            onClick={() => setExamModal(true)}
            className="px-4 py-2 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 shadow-sm"
            style={{ background: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            {t.courses.addExam}
          </button>
        </div>
      </div>

      {/* Exam Schedule */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          <CalendarClock className="w-4 h-4 text-amber-500" />
          <span>{t.courses.examsSchedule}</span>
        </div>

        {sortedExams.length === 0 ? (
          <p className="text-sm py-3" style={{ color: 'var(--ink-muted)' }}>
            {t.today.noUpcomingExams}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sortedExams.map((ex) => {
              const course = vault.courses.find((c) => c.id === ex.courseId);
              const dLeft = daysUntil(ex.date);
              const topicsDone = ex.topics.filter((tp) => tp.done).length;
              return (
                <div
                  key={ex.id}
                  className={`p-4 rounded-2xl border bg-[var(--surface-subtle)] flex flex-col gap-2.5 ${
                    ex.completed ? 'opacity-60 border-transparent' : dLeft <= 7 && dLeft >= 0 ? 'border-amber-500/45' : 'border-[var(--glass-border)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300">
                          {t.courses[ex.type]}
                        </span>
                        {course && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: course.color }}>
                            {course.code}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold">{ex.title}</h3>
                      <div className="tabular text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                        {ex.date} · {ex.startTime}–{ex.endTime}
                      </div>
                      {(ex.room || ex.seat) && (
                        <div className="text-[11px] mt-0.5 flex items-center gap-1" style={{ color: 'var(--ink-muted)' }}>
                          <MapPin className="w-3 h-3" />
                          <span>{ex.room}{ex.seat ? ` · ${t.courses.seat}: ${ex.seat}` : ''}</span>
                        </div>
                      )}
                    </div>
                    <div className="text-center px-2.5 py-1 rounded-xl bg-white/60 dark:bg-black/25 shrink-0">
                      <div className="tabular font-bold text-lg leading-none">
                        {ex.completed ? '✓' : dLeft < 0 ? 'Past' : dLeft}
                      </div>
                      {!ex.completed && dLeft >= 0 && (
                        <div className="text-[9px] uppercase mt-0.5">{t.common.days}</div>
                      )}
                    </div>
                  </div>

                  {ex.topics.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-[var(--glass-border)]">
                      <div className="flex justify-between text-[10px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
                        <span>{t.courses.topics}</span>
                        <span className="tabular">{topicsDone}/{ex.topics.length}</span>
                      </div>
                      {ex.topics.map((tp) => (
                        <button
                          key={tp.id}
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
                          className="w-full flex items-center gap-2 text-xs text-start py-0.5"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                              tp.done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-400/50'
                            }`}
                          >
                            {tp.done && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <span className={tp.done ? 'line-through opacity-55' : ''}>{tp.text}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          exams: prev.exams.map((x) =>
                            x.id === ex.id ? { ...x, completed: !x.completed } : x
                          ),
                        }))
                      }
                      className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      {ex.completed ? (isAr ? 'إعادة الفتح' : 'Reopen') : `✓ ${t.common.done}`}
                    </button>
                    <button
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          exams: prev.exams.filter((x) => x.id !== ex.id),
                        }))
                      }
                      className="p-1 hover:text-rose-500"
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

      {/* Courses List */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
          <GraduationCap className="w-4 h-4 text-indigo-500" />
          <span>{t.courses.weeklyClasses}</span>
        </div>

        {vault.courses.length === 0 ? (
          <p className="text-sm py-3" style={{ color: 'var(--ink-muted)' }}>
            {isAr
              ? 'أضف موادك الدراسية لتظهر تلقائياً في صفحة اليوم والجدول الأسبوعي.'
              : 'Add your courses to see today’s classes automatically on Home and in the Week schedule.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {vault.courses.map((c) => {
              const attPct = c.totalClasses > 0 ? Math.round((c.attended / c.totalClasses) * 100) : 100;
              return (
                <div key={c.id} className="p-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-9 rounded-full shrink-0" style={{ background: c.color }} />
                      <div>
                        <div className="text-xs font-bold" style={{ color: c.color }}>{c.code} · {c.credits} cr</div>
                        <div className="text-sm font-bold leading-snug">{c.title}</div>
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          courses: prev.courses.filter((x) => x.id !== c.id),
                        }))
                      }
                      className="p-1 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {(c.instructor || c.room) && (
                    <div className="text-[11px] flex flex-wrap gap-3" style={{ color: 'var(--ink-muted)' }}>
                      {c.instructor && <span className="inline-flex items-center gap-1"><User className="w-3 h-3" />{c.instructor}</span>}
                      {c.room && <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" />{c.room}</span>}
                    </div>
                  )}

                  <div className="space-y-1">
                    {c.slots.map((sl) => (
                      <div key={sl.id} className="text-[11px] px-2 py-1 rounded-lg bg-white/50 dark:bg-black/20 flex justify-between tabular">
                        <span>{isAr ? DAY_NAMES_AR[sl.dayOfWeek] : DAY_NAMES_EN[sl.dayOfWeek]} · {sl.type}</span>
                        <span className="font-semibold">{sl.start}–{sl.end}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--glass-border)] text-xs">
                    <span className="tabular font-semibold">
                      {t.courses.attendance}: {attPct}% ({c.attended}/{c.totalClasses})
                    </span>
                    <div className="flex gap-1">
                      <button
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            courses: prev.courses.map((x) =>
                              x.id === c.id ? { ...x, attended: x.attended + 1, totalClasses: x.totalClasses + 1 } : x
                            ),
                          }))
                        }
                        className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold"
                        title="Present"
                      >
                        +P
                      </button>
                      <button
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            courses: prev.courses.map((x) =>
                              x.id === c.id ? { ...x, totalClasses: x.totalClasses + 1 } : x
                            ),
                          }))
                        }
                        className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold"
                        title="Absent"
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

      {/* Add Course Modal */}
      <Modal open={courseModal} title={t.courses.addCourse} onClose={() => setCourseModal(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleAddCourse} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <input type="text" className="glass-input px-3 py-2 text-xs uppercase" placeholder="CS201" value={cCode} onChange={(e) => setCCode(e.target.value)} required />
            <input type="text" className="glass-input col-span-2 px-3 py-2 text-xs" placeholder="Course title" value={cTitle} onChange={(e) => setCTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="text" className="glass-input px-3 py-2 text-xs" placeholder={t.courses.instructor} value={cInstructor} onChange={(e) => setCInstructor(e.target.value)} />
            <input type="text" className="glass-input px-3 py-2 text-xs" placeholder={t.courses.room} value={cRoom} onChange={(e) => setCRoom(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select className="glass-input px-2 py-2 text-xs" value={cDay} onChange={(e) => setCDay(Number(e.target.value))}>
              {DAY_NAMES_EN.map((d, i) => (
                <option key={d} value={i}>{isAr ? DAY_NAMES_AR[i] : d}</option>
              ))}
            </select>
            <input type="time" className="glass-input px-2 py-2 text-xs" value={cStart} onChange={(e) => setCStart(e.target.value)} />
            <input type="time" className="glass-input px-2 py-2 text-xs" value={cEnd} onChange={(e) => setCEnd(e.target.value)} />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {COURSE_COLORS.map((col) => (
                <button
                  type="button"
                  key={col}
                  onClick={() => setCColor(col)}
                  className={`w-6 h-6 rounded-full border-2 ${cColor === col ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
                  style={{ background: col }}
                />
              ))}
            </div>
            <label className="text-xs flex items-center gap-1.5">
              {t.courses.credits}:
              <input type="number" min={1} max={8} className="glass-input w-14 px-2 py-1 text-xs tabular" value={cCredits} onChange={(e) => setCCredits(Number(e.target.value))} />
            </label>
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl text-xs font-semibold text-white" style={{ background: 'var(--accent)' }}>
            {t.common.save}
          </button>
        </form>
      </Modal>

      {/* Add Exam Modal */}
      <Modal open={examModal} title={t.courses.addExam} onClose={() => setExamModal(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleAddExam} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select className="glass-input px-3 py-2 text-xs" value={eCourseId} onChange={(e) => setECourseId(e.target.value)}>
              <option value="">General / No course</option>
              {vault.courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
              ))}
            </select>
            <select className="glass-input px-3 py-2 text-xs" value={eType} onChange={(e) => setEType(e.target.value as ExamType)}>
              <option value="quiz">{t.courses.quiz}</option>
              <option value="midterm">{t.courses.midterm}</option>
              <option value="final">{t.courses.final}</option>
              <option value="practical">{t.courses.practical}</option>
              <option value="project">{t.courses.project}</option>
            </select>
          </div>
          <input type="text" className="glass-input w-full px-3 py-2 text-sm" placeholder="Exam title (e.g. Data Structures Midterm)" value={eTitle} onChange={(e) => setETitle(e.target.value)} required />
          <div className="grid grid-cols-3 gap-2">
            <input type="date" className="glass-input px-2 py-2 text-xs" value={eDate} onChange={(e) => setEDate(e.target.value)} required />
            <input type="time" className="glass-input px-2 py-2 text-xs" value={eStart} onChange={(e) => setEStart(e.target.value)} />
            <input type="time" className="glass-input px-2 py-2 text-xs" value={eEnd} onChange={(e) => setEEnd(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="text" className="glass-input px-3 py-2 text-xs" placeholder={t.courses.room} value={eRoom} onChange={(e) => setERoom(e.target.value)} />
            <input type="text" className="glass-input px-3 py-2 text-xs" placeholder={t.courses.seat} value={eSeat} onChange={(e) => setESeat(e.target.value)} />
          </div>
          <textarea
            rows={3}
            className="glass-input w-full p-2.5 text-xs"
            placeholder="Revision topics (one per line)"
            value={eTopicsText}
            onChange={(e) => setETopicsText(e.target.value)}
          />
          <button type="submit" className="w-full py-2.5 rounded-xl text-xs font-semibold text-white" style={{ background: 'var(--accent)' }}>
            {t.common.save}
          </button>
        </form>
      </Modal>
    </motion.div>
  );
};
