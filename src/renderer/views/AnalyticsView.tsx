import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  GraduationCap,
  Moon,
  Compass,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { NavTab, PrayerName, PrayerTimesData, VaultData } from '@shared/types';
import { offsetDateKey, todayKey } from '@shared/defaults';
import { AnimatedNumber, StaggerCard, StaggerPage } from '../components/MotionPrimitives';

interface AnalyticsViewProps {
  vault: VaultData;
  prayers: PrayerTimesData | null;
  onNavigate: (tab: NavTab) => void;
}

const PRAYERS: PrayerName[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ vault, prayers, onNavigate }) => {
  const isAr = vault.settings.language === 'ar';
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const today = todayKey();
  const isDark = vault.settings.themeMode === 'dark';

  const tooltipStyle = useMemo(
    () => ({
      background: isDark ? '#111716' : '#ffffff',
      border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,21,0.1)'}`,
      borderRadius: 10,
      fontSize: 12,
      color: isDark ? '#f1f5f4' : '#0f1715',
    }),
    [isDark]
  );

  // Real time-series dataset computed strictly from actual vault logs
  const dailySeries = useMemo(() => {
    return Array.from({ length: rangeDays }, (_, i) => {
      const key = offsetDateKey(i - (rangeDays - 1));
      const d = new Date(`${key}T00:00:00`);
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      const tasksTotal = vault.tasks.filter((t) => t.date === key).length;
      const tasksDone = vault.tasks.filter((t) => t.date === key && t.completed).length;
      const habitsDone = vault.habits.filter((h) => h.history[key]).length;
      const habitsPct = vault.habits.length > 0 ? Math.round((habitsDone / vault.habits.length) * 100) : 0;
      const waterL = Number(((vault.waterLogs[key] ?? 0) / 1000).toFixed(2));
      const sleepH = vault.sleepLogs[key]?.hours ?? 0;
      const quranPages = vault.quran.wirdLogs[key] ?? 0;
      const prayersDone = PRAYERS.filter((p) => vault.prayerLogs[key]?.[p]).length;
      const workoutMin = vault.workoutSessions
        .filter((s) => s.date === key && s.completed)
        .reduce((sum, s) => sum + s.durationMin, 0);

      // Balanced real score across active metrics that exist on that day
      const components: number[] = [];
      if (vault.habits.length > 0) components.push(habitsDone / vault.habits.length);
      if (tasksTotal > 0) components.push(tasksDone / tasksTotal);
      if (waterL > 0) components.push(Math.min(1, (vault.waterLogs[key] ?? 0) / Math.max(1, vault.settings.waterGoalMl)));
      if (prayersDone > 0) components.push(prayersDone / 5);
      if (quranPages > 0) components.push(Math.min(1, quranPages / Math.max(1, vault.quran.dailyPageGoal)));
      const score = components.length > 0 ? Math.round((components.reduce((a, b) => a + b, 0) / components.length) * 100) : 0;

      return {
        key,
        label,
        score,
        tasksDone,
        habitsDone,
        habitsPct,
        waterL,
        sleepH,
        quranPages,
        prayersDone,
        workoutMin,
      };
    });
  }, [vault, rangeDays]);

  // 28-day Habit Completion Heatmap
  const heatmapDays = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => {
      const key = offsetDateKey(i - 27);
      const total = Math.max(1, vault.habits.length);
      const done = vault.habits.filter((h) => h.history[key]).length;
      const ratio = vault.habits.length > 0 ? done / total : 0;
      return { key, done, total: vault.habits.length, ratio };
    });
  }, [vault.habits]);

  // Real study hours by subject (from exam studyMinutes)
  const studyBySubject = useMemo(() => {
    return vault.exams
      .map((ex) => ({
        name: ex.title.length > 18 ? `${ex.title.slice(0, 17)}…` : ex.title,
        fullName: ex.title,
        hours: Number(((ex.studyMinutes ?? 0) / 60).toFixed(1)),
      }))
      .filter((x) => x.hours > 0)
      .sort((a, b) => b.hours - a.hours);
  }, [vault.exams]);

  // Real gym workout volume per session
  const workoutVolume = useMemo(() => {
    return [...vault.workoutSessions]
      .filter((s) => s.completed)
      .slice(0, 10)
      .reverse()
      .map((s) => {
        const vol = s.exercises.reduce(
          (sum, ex) =>
            sum +
            ex.sets.filter((st) => st.done).reduce((acc, st) => acc + st.weightKg * st.reps, 0),
          0
        );
        return { date: s.date.slice(5), split: s.splitName, volumeKg: vol, minutes: s.durationMin };
      });
  }, [vault.workoutSessions]);

  // Real daily activity timeline (prayers + classes + exams + time blocks + supplements)
  const timeline = useMemo(() => {
    const dow = new Date().getDay();
    const events: { time: string; title: string; kind: 'prayer' | 'class' | 'exam' | 'block' | 'sup' }[] = [];
    if (prayers) {
      PRAYERS.forEach((p) => events.push({ time: prayers.timings[p], title: p, kind: 'prayer' }));
    }
    vault.courses.forEach((c) =>
      c.slots
        .filter((s) => s.dayOfWeek === dow)
        .forEach((s) => events.push({ time: s.start, title: `${c.code} · ${c.title}`, kind: 'class' }))
    );
    vault.exams
      .filter((e) => e.date === today)
      .forEach((e) => events.push({ time: e.startTime, title: `Exam: ${e.title}`, kind: 'exam' }));
    vault.timeBlocks
      .filter((b) => b.date === today)
      .forEach((b) =>
        events.push({ time: `${String(Math.floor(b.startHour)).padStart(2, '0')}:00`, title: b.title, kind: 'block' })
      );
    vault.supplements
      .filter((s) => s.active && s.days.includes(dow))
      .forEach((s) => events.push({ time: s.time, title: `${s.name} (${s.dose})`, kind: 'sup' }));

    return events.sort((a, b) => a.time.localeCompare(b.time));
  }, [vault, prayers, today]);

  // Aggregate summary numbers (purely real)
  const activeDays = dailySeries.filter((d) => d.score > 0).length;
  const avgScore = activeDays > 0
    ? Math.round(dailySeries.reduce((s, d) => s + d.score, 0) / activeDays)
    : 0;
  const totalStudyH = vault.exams.reduce((s, e) => s + (e.studyMinutes ?? 0), 0) / 60;
  const totalQuranPages = Object.values(vault.quran.wirdLogs).reduce((a, b) => a + b, 0);
  const completedWorkouts = vault.workoutSessions.filter((s) => s.completed).length;

  const hasHydrationOrSleep = dailySeries.some((d) => d.waterL > 0 || d.sleepH > 0);
  const hasQuranLogs = dailySeries.some((d) => d.quranPages > 0);
  const hasPrayerLogs = dailySeries.some((d) => d.prayersDone > 0);
  const hasProductivityLogs = dailySeries.some((d) => d.score > 0);

  return (
    <StaggerPage className="max-w-[1440px] mx-auto px-4 pb-8 pt-3 space-y-4">
      {/* Header & Range Switcher */}
      <StaggerCard className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold leading-tight">
              {isAr ? 'التحليلات والإحصاءات الحقيقية' : 'Analytics'}
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              {isAr
                ? 'كل رقم ورسم بياني محسوب مباشرة من سجلاتك الفعلية فقط — بدون أرقام وهمية.'
                : 'Every chart is computed directly from your logged entries — zero fabricated data.'}
            </p>
          </div>
        </div>

        <div className="flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--glass-border)] gap-1">
          {([7, 14, 30] as const).map((days) => (
            <button
              key={days}
              onClick={() => setRangeDays(days)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                rangeDays === days ? 'text-white shadow-sm' : 'hover:bg-[var(--surface-hover)]'
              }`}
              style={rangeDays === days ? { background: 'var(--accent)' } : undefined}
            >
              {days}d
            </button>
          ))}
        </div>
      </StaggerCard>

      {/* Real KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StaggerCard className="glass-card p-4">
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            <span>{isAr ? 'متوسط الإنجاز' : 'Active day score'}</span>
            <Activity className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="text-2xl font-bold mt-2">
            <AnimatedNumber value={avgScore} suffix="%" />
          </div>
          <div className="text-[11px] mt-1 tabular" style={{ color: 'var(--ink-muted)' }}>
            {activeDays} / {rangeDays} {isAr ? 'يوم مسجل' : 'days logged'}
          </div>
        </StaggerCard>

        <StaggerCard className="glass-card p-4">
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            <span>{isAr ? 'ساعات المذاكرة' : 'Study logged'}</span>
            <GraduationCap className="w-3.5 h-3.5" style={{ color: 'var(--accent-violet)' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: 'var(--accent-violet)' }}>
            <AnimatedNumber value={totalStudyH} decimals={1} suffix="h" />
          </div>
          <div className="text-[11px] mt-1 tabular" style={{ color: 'var(--ink-muted)' }}>
            {vault.exams.length} {isAr ? 'امتحان' : 'exams tracked'}
          </div>
        </StaggerCard>

        <StaggerCard className="glass-card p-4">
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            <span>{isAr ? 'صفحات القرآن' : 'Quran pages read'}</span>
            <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: 'var(--accent)' }}>
            <AnimatedNumber value={totalQuranPages} />
          </div>
          <div className="text-[11px] mt-1 tabular" style={{ color: 'var(--ink-muted)' }}>
            {isAr ? 'صفحة' : 'Page'} {vault.quran.currentPage} / 604
          </div>
        </StaggerCard>

        <StaggerCard className="glass-card p-4">
          <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            <span>{isAr ? 'تمارين مكتملة' : 'Workouts logged'}</span>
            <Dumbbell className="w-3.5 h-3.5" style={{ color: 'var(--accent-lime)' }} />
          </div>
          <div className="text-2xl font-bold mt-2" style={{ color: 'var(--accent-lime)' }}>
            <AnimatedNumber value={completedWorkouts} />
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--ink-muted)' }}>
            {isAr ? 'جلسة مكتملة' : 'completed sessions'}
          </div>
        </StaggerCard>
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Productivity Trend */}
        <StaggerCard className="lg:col-span-8 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {isAr ? 'مؤشر الإنتاجية اليومي' : `Daily completion score (${rangeDays} days)`}
            </h2>
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>0–100%</span>
          </div>
          {!hasProductivityLogs ? (
            <EmptyChart
              message={isAr ? 'سجّل أول عادة أو مهمة أو كوب ماء لتبدأ البيانات في الظهور.' : 'Check off a task, habit, prayer, or cup of water to populate this chart.'}
              actionLabel={isAr ? 'الانتقال لليوم' : 'Open Dashboard'}
              onAction={() => onNavigate('today')}
            />
          ) : (
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySeries}>
                  <defs>
                    <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(127,144,139,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} width={34} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="score" name="Score %" stroke="#10b981" strokeWidth={2.2} fill="url(#emeraldGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </StaggerCard>

        {/* Daily Activity Timeline */}
        <StaggerCard className="lg:col-span-4 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {isAr ? 'الخط الزمني لليوم' : "Today's timeline"}
            </h2>
            <span className="tabular text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {timeline.length}
            </span>
          </div>
          <div className="space-y-2 max-h-[230px] scroll-area pe-1">
            {timeline.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--ink-muted)' }}>
                {isAr ? 'لا توجد أحداث مجدولة اليوم.' : 'No timed events scheduled today.'}
              </p>
            ) : (
              timeline.map((ev, i) => {
                const dotColor =
                  ev.kind === 'exam' ? '#f43f5e' :
                  ev.kind === 'class' ? '#a78bfa' :
                  ev.kind === 'prayer' ? '#10b981' :
                  ev.kind === 'sup' ? '#38bdf8' : '#a3e635';
                return (
                  <div key={i} className="flex items-center gap-3 p-2 rounded-xl bg-[var(--surface-subtle)]">
                    <span className="tabular text-[11px] font-semibold w-11 shrink-0" style={{ color: 'var(--ink-muted)' }}>
                      {ev.time}
                    </span>
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: dotColor }} />
                    <span className="text-xs font-medium truncate">{ev.title}</span>
                  </div>
                );
              })
            )}
          </div>
        </StaggerCard>

        {/* Monthly Habit Heatmap */}
        <StaggerCard className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <Flame className="w-4 h-4" style={{ color: 'var(--accent-lime)' }} />
              {isAr ? 'خريطة الالتزام بالعادات (آخر 28 يوم)' : 'Habit consistency (last 28 days)'}
            </h2>
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {vault.habits.length} {isAr ? 'عادات' : 'habits'}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {heatmapDays.map((cell) => {
              const bg =
                cell.ratio === 0 ? 'var(--surface-subtle)' :
                cell.ratio < 0.35 ? 'rgba(16,185,129,0.22)' :
                cell.ratio < 0.7 ? 'rgba(16,185,129,0.52)' :
                '#10b981';
              return (
                <div
                  key={cell.key}
                  title={`${cell.key}: ${cell.done}/${cell.total}`}
                  className="aspect-square rounded-lg border border-[var(--glass-border)] transition-transform hover:scale-105 flex items-center justify-center"
                  style={{ background: bg }}
                >
                  <span className={`tabular text-[10px] font-semibold ${cell.ratio >= 0.7 ? 'text-slate-950' : ''}`} style={cell.ratio < 0.7 ? { color: 'var(--ink-muted)' } : undefined}>
                    {cell.key.slice(8)}
                  </span>
                </div>
              );
            })}
          </div>
        </StaggerCard>

        {/* Study Hours by Subject */}
        <StaggerCard className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" style={{ color: 'var(--accent-violet)' }} />
              {isAr ? 'ساعات المذاكرة لكل مادة' : 'Study hours by subject'}
            </h2>
          </div>
          {studyBySubject.length === 0 ? (
            <EmptyChart
              message={isAr ? 'استخدم مؤقت التركيز أو زر +30m في صفحة الفاينال.' : 'Log study minutes with the focus timer or +30m buttons in Finals & Exams.'}
              actionLabel={isAr ? 'فتح الفاينال' : 'Open Finals'}
              onAction={() => onNavigate('exams')}
            />
          ) : (
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studyBySubject} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: 'var(--ink-secondary)' }} axisLine={false} tickLine={false} width={110} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="hours" name="Hours" radius={[0, 8, 8, 0]} fill="#8b5cf6" maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </StaggerCard>

        {/* Water & Sleep Dual Chart */}
        <StaggerCard className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-sky-400" />
              <Moon className="w-3.5 h-3.5 text-violet-400" />
              {isAr ? 'الماء والنوم' : 'Hydration (L) & sleep (h)'}
            </h2>
          </div>
          {!hasHydrationOrSleep ? (
            <EmptyChart
              message={isAr ? 'لم يتم تسجيل ماء أو نوم خلال هذه الفترة.' : 'No water or sleep entries logged in this range yet.'}
              actionLabel={isAr ? 'فتح الصحة' : 'Log Health'}
              onAction={() => onNavigate('health')}
            />
          ) : (
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(127,144,139,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} width={30} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="waterL" name="Water (L)" fill="#38bdf8" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Line type="monotone" dataKey="sleepH" name="Sleep (h)" stroke="#a78bfa" strokeWidth={2.2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </StaggerCard>

        {/* Prayer Tracking Chart */}
        <StaggerCard className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <Compass className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {isAr ? 'الالتزام بالصلاة اليومية' : 'Daily prayers logged (0–5)'}
            </h2>
          </div>
          {!hasPrayerLogs ? (
            <EmptyChart
              message={isAr ? 'اضغط على الصلوات اليومية في لوحة اليوم لمتابعة التزامك.' : 'Check off daily prayers on the dashboard to see adherence here.'}
              actionLabel={isAr ? 'لوحة اليوم' : 'Open Dashboard'}
              onAction={() => onNavigate('today')}
            />
          ) : (
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySeries}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} width={24} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="prayersDone" name="Prayers" radius={[6, 6, 0, 0]} maxBarSize={28}>
                    {dailySeries.map((d) => (
                      <Cell key={d.key} fill={d.prayersDone === 5 ? '#10b981' : d.prayersDone > 0 ? 'rgba(16,185,129,0.5)' : 'rgba(127,144,139,0.18)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </StaggerCard>

        {/* Quran Reading Chart */}
        <StaggerCard className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {isAr ? 'ورد القرآن اليومي (صفحات)' : 'Quran reading pages per day'}
            </h2>
          </div>
          {!hasQuranLogs ? (
            <EmptyChart
              message={isAr ? 'سجّل صفحات وردك اليومي لعرض تقدمك نحو الختمة.' : 'Log pages read in Quran & Hifz to track your Khatmah momentum.'}
              actionLabel={isAr ? 'فتح القرآن' : 'Open Quran'}
              onAction={() => onNavigate('quran')}
            />
          ) : (
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySeries}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="quranPages" name="Pages" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </StaggerCard>

        {/* Gym Workout Volume */}
        <StaggerCard className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
              <Dumbbell className="w-4 h-4" style={{ color: 'var(--accent-lime)' }} />
              {isAr ? 'حجم التمرين (كجم × عدات)' : 'Gym session volume (kg)'}
            </h2>
          </div>
          {workoutVolume.length === 0 ? (
            <EmptyChart
              message={isAr ? 'سجّل أول تمرين من صفحة الصحة والجيم لمتابعة تطورك.' : 'Finish a workout session in Health & Gym to see progressive overload.'}
              actionLabel={isAr ? 'فتح الجيم' : 'Open Gym'}
              onAction={() => onNavigate('health')}
            />
          ) : (
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={workoutVolume}>
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="volumeKg" name="Volume (kg)" stroke="#a3e635" strokeWidth={2.2} fill="rgba(163,230,53,0.18)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </StaggerCard>
      </div>
    </StaggerPage>
  );
};

const EmptyChart: React.FC<{ message: string; actionLabel: string; onAction: () => void }> = ({
  message,
  actionLabel,
  onAction,
}) => (
  <div className="h-[180px] rounded-xl border border-dashed border-[var(--glass-border)] flex flex-col items-center justify-center text-center px-6 gap-2.5">
    <p className="text-xs max-w-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
      {message}
    </p>
    <button
      onClick={onAction}
      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--glass-border)] hover:bg-[var(--surface-hover)] transition"
      style={{ color: 'var(--accent)' }}
    >
      {actionLabel}
    </button>
  </div>
);
