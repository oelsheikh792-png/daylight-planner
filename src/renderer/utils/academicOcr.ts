import type { AcademicAssignment, CourseItem, ExamItem, ExamType } from '@shared/types';
import { uid } from '@shared/defaults';

export type ExtractedAcademicKind =
  | 'exam'
  | 'lecture'
  | 'section'
  | 'assignment';

export interface ExtractedScheduleCandidate {
  id: string;
  selected: boolean;
  kind: ExtractedAcademicKind;
  examType: ExamType;
  subject: string;
  date: string; // YYYY-MM-DD or '' when uncertain!
  startTime: string; // HH:MM or '' when uncertain!
  endTime: string;
  dayOfWeek: number | null; // 0=Sun..6=Sat for weekly lectures/sections
  location: string;
  instructor: string;
  notes: string;
  dateUncertain: boolean;
  timeUncertain: boolean;
  isDuplicate: boolean;
  rawLine: string;
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeNumerals(input: string): string {
  return input.replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
}

const DAY_PATTERNS: { dow: number; re: RegExp }[] = [
  { dow: 6, re: /\b(saturday|sat)\b|السبت|سبت/i },
  { dow: 0, re: /\b(sunday|sun)\b|الأحد|الاحد|أحد/i },
  { dow: 1, re: /\b(monday|mon)\b|الاثنين|الإثنين|اثنين/i },
  { dow: 2, re: /\b(tuesday|tue|tues)\b|الثلاثاء|ثلاثاء/i },
  { dow: 3, re: /\b(wednesday|wed)\b|الأربعاء|الاربعاء|أربعاء/i },
  { dow: 4, re: /\b(thursday|thu|thurs)\b|الخميس|خميس/i },
  { dow: 5, re: /\b(friday|fri)\b|الجمعة|جمعة/i },
];

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1, يناير: 1,
  feb: 2, february: 2, فبراير: 2,
  mar: 3, march: 3, مارس: 3,
  apr: 4, april: 4, أبريل: 4, ابريل: 4,
  may: 5, مايو: 5,
  jun: 6, june: 6, يونيو: 6,
  jul: 7, july: 7, يوليو: 7,
  aug: 8, august: 8, أغسطس: 8, اغسطس: 8,
  sep: 9, sept: 9, september: 9, سبتمبر: 9,
  oct: 10, october: 10, أكتوبر: 10, اكتوبر: 10,
  nov: 11, november: 11, نوفمبر: 11,
  dec: 12, december: 12, ديسمبر: 12,
};

function detectKindAndExamType(line: string, defaultCategory?: string): {
  kind: ExtractedAcademicKind;
  examType: ExamType;
} {
  const l = line.toLowerCase();
  if (/\b(oral)\b|شفوي|شفوى/i.test(l)) return { kind: 'exam', examType: 'oral' };
  if (/\b(practical|lab exam)\b|عملي|عملى/i.test(l)) return { kind: 'exam', examType: 'practical' };
  if (/\b(midterm|mid-term)\b|ميدتيرم|منتصف الفصل/i.test(l)) return { kind: 'exam', examType: 'midterm' };
  if (/\b(quiz)\b|كويز|اختبار قصير/i.test(l)) return { kind: 'exam', examType: 'quiz' };
  if (/\b(final|finals)\b|فاينال|نهائي|نهائى/i.test(l)) return { kind: 'exam', examType: 'final' };
  if (/\b(assignment|deadline|homework|hw|sheet|submission|project)\b|تسليم|واجب|تكليف|شيت|مشروع/i.test(l)) {
    return { kind: 'assignment', examType: 'assignment' };
  }
  if (/\b(section|tutorial|sec)\b|سكشن|تمارين/i.test(l) || defaultCategory === 'section-schedule') {
    return { kind: 'section', examType: 'practical' };
  }
  if (/\b(lecture|lec)\b|محاضرة|محاضره/i.test(l) || defaultCategory === 'lecture-schedule') {
    return { kind: 'lecture', examType: 'final' };
  }
  if (defaultCategory === 'assignment') {
    return { kind: 'assignment', examType: 'assignment' };
  }
  return { kind: 'exam', examType: 'final' };
}

function parseDateFromLine(raw: string): { date: string; uncertain: boolean } {
  const s = normalizeNumerals(raw);

  // 1. ISO YYYY-MM-DD or YYYY/MM/DD
  const iso = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(s);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return {
        date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        uncertain: false,
      };
    }
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY (common in Egypt & Middle East university tables)
  const dmy = /\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/.exec(s);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return {
        date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        uncertain: d <= 12 && m <= 12 && d !== m, // Flag day/month ambiguity for user review!
      };
    }
  }

  // 3. Named month e.g. "14 Jan 2027" or "Jan 14, 2027" or "14 يناير 2027"
  const monthKeys = Object.keys(MONTH_MAP).join('|');
  const named1 = new RegExp(`\\b(\\d{1,2})\\s+(${monthKeys})[,\\s]+(20\\d{2})?`, 'i').exec(s);
  if (named1) {
    const d = Number(named1[1]);
    const m = MONTH_MAP[named1[2].toLowerCase()];
    const y = named1[3] ? Number(named1[3]) : new Date().getFullYear();
    if (m && d >= 1 && d <= 31) {
      return {
        date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        uncertain: !named1[3],
      };
    }
  }

  const named2 = new RegExp(`\\b(${monthKeys})\\s+(\\d{1,2})[,\\s]+(20\\d{2})?`, 'i').exec(s);
  if (named2) {
    const m = MONTH_MAP[named2[1].toLowerCase()];
    const d = Number(named2[2]);
    const y = named2[3] ? Number(named2[3]) : new Date().getFullYear();
    if (m && d >= 1 && d <= 31) {
      return {
        date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        uncertain: !named2[3],
      };
    }
  }

  return { date: '', uncertain: true };
}

function parseTimeRangeFromLine(raw: string): {
  startTime: string;
  endTime: string;
  uncertain: boolean;
} {
  const s = normalizeNumerals(raw);
  const timeMatches = [
    ...s.matchAll(/\b(\d{1,2}):(\d{2})\s*(am|pm|ص|م|صباحا|مساء)?\b/gi),
  ];

  if (timeMatches.length === 0) {
    return { startTime: '', endTime: '', uncertain: true };
  }

  const to24h = (hRaw: number, mRaw: number, mer?: string): string | null => {
    if (mRaw < 0 || mRaw > 59 || hRaw < 0 || hRaw > 23) return null;
    let h = hRaw;
    const merLow = (mer ?? '').toLowerCase();
    if (merLow === 'pm' || merLow === 'م' || merLow === 'مساء') {
      if (h < 12) h += 12;
    } else if (merLow === 'am' || merLow === 'ص' || merLow === 'صباحا') {
      if (h === 12) h = 0;
    }
    return `${String(h).padStart(2, '0')}:${String(mRaw).padStart(2, '0')}`;
  };

  const first = to24h(Number(timeMatches[0][1]), Number(timeMatches[0][2]), timeMatches[0][3]);
  if (!first) return { startTime: '', endTime: '', uncertain: true };

  const second =
    timeMatches.length >= 2
      ? to24h(Number(timeMatches[1][1]), Number(timeMatches[1][2]), timeMatches[1][3])
      : null;

  return {
    startTime: first,
    endTime: second || '',
    uncertain: false,
  };
}

function extractLocation(line: string): string {
  const m =
    /\b(?:hall|room|lab|auditorium|bldg|theater)\s*[:#-]?\s*([A-Za-z0-9-]+(?:\s+[A-Za-z0-9-]+)?)/i.exec(line) ??
    /(?:قاعة|مدرج|معمل|مبنى|لجنة)\s*[:#-]?\s*([\u0600-\u06FF0-9A-Za-z-]+(?:\s+[\u0600-\u06FF0-9A-Za-z-]+)?)/i.exec(line);
  return m ? m[0].trim() : '';
}

function extractInstructor(line: string): string {
  const m =
    /\b(?:dr\.?|prof\.?|eng\.?|instructor)\s+([A-Za-z]+(?:\s+[A-Za-z]+){0,2})/i.exec(line) ??
    /(?:د\.|دكتور|أ\.د\.?|م\.|مهندس)\s*([\u0600-\u06FF]+(?:\s+[\u0600-\u06FF]+){0,2})/i.exec(line);
  return m ? m[0].trim() : '';
}

function cleanSubjectFromLine(line: string, loc: string, inst: string): string {
  let s = normalizeNumerals(line);
  if (loc) s = s.replace(loc, ' ');
  if (inst) s = s.replace(inst, ' ');
  s = s
    .replace(/\b20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}[-/.]\d{1,2}[-/.]20\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}:\d{2}\s*(am|pm|ص|م)?\b/gi, ' ')
    .replace(/[|;،,\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return s.slice(0, 90);
}

/**
 * Parses raw OCR or document text into structured academic schedule candidates
 * WITH explicit uncertainty flags and duplicate detection against the user's vault.
 */
export function parseScheduleCandidates(
  rawText: string,
  defaultCategory: string,
  existing: {
    exams: ExamItem[];
    courses: CourseItem[];
    assignments: AcademicAssignment[];
  }
): ExtractedScheduleCandidate[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4);

  const out: ExtractedScheduleCandidate[] = [];

  for (const line of lines) {
    // Skip pure decorative headers or page numbers
    if (/^(page\s*\d+|\d+|[-=_*]+)$/i.test(line)) continue;

    const { kind, examType } = detectKindAndExamType(line, defaultCategory);
    const dateInfo = parseDateFromLine(line);
    const timeInfo = parseTimeRangeFromLine(line);
    const dayMatch = DAY_PATTERNS.find((d) => d.re.test(line));
    const location = extractLocation(line);
    const instructor = extractInstructor(line);
    const subject = cleanSubjectFromLine(line, location, instructor);

    // Only treat a line as a schedule candidate if it has a recognizable subject AND
    // at least a date, a time, a weekday, or an academic keyword
    const hasSignal =
      Boolean(dateInfo.date) ||
      Boolean(timeInfo.startTime) ||
      dayMatch !== undefined ||
      /\b(exam|midterm|final|quiz|oral|practical|lecture|section|assignment|deadline)\b|امتحان|محاضرة|سكشن|فاينال|ميدتيرم|تسليم|شفوي|عملي/i.test(
        line
      );

    if (!subject || subject.length < 2 || !hasSignal) continue;

    const dateUncertain =
      kind === 'lecture' || kind === 'section' ? dayMatch === undefined : dateInfo.uncertain || !dateInfo.date;
    const timeUncertain = kind === 'assignment' ? false : timeInfo.uncertain || !timeInfo.startTime;

    const subjNorm = subject.toLowerCase();
    const isDuplicate =
      kind === 'exam'
        ? existing.exams.some(
            (ex) =>
              ex.title.toLowerCase() === subjNorm &&
              (ex.date === dateInfo.date || !dateInfo.date)
          )
        : kind === 'assignment'
        ? existing.assignments.some(
            (a) =>
              a.title.toLowerCase() === subjNorm &&
              (a.dueDate === dateInfo.date || !dateInfo.date)
          )
        : existing.courses.some(
            (c) =>
              c.title.toLowerCase() === subjNorm || c.code.toLowerCase() === subjNorm
          );

    out.push({
      id: uid('ocr'),
      // Never pre-select rows that are duplicates or missing required dates/times!
      selected: !isDuplicate && !dateUncertain && !timeUncertain,
      kind,
      examType,
      subject,
      date: dateInfo.date,
      startTime: timeInfo.startTime,
      endTime: timeInfo.endTime,
      dayOfWeek: dayMatch ? dayMatch.dow : null,
      location,
      instructor,
      notes: '',
      dateUncertain,
      timeUncertain,
      isDuplicate,
      rawLine: line,
    });
  }

  return out;
}

/**
 * Lazy-loaded bilingual (Arabic + English) OCR and PDF text extraction engine.
 * - Images (.png, .jpg, .webp): runs Tesseract.js (`eng+ara`)
 * - PDFs (.pdf): extracts digital text via Mozilla `pdfjs-dist`; if a scanned PDF page has
 *   no embedded text layer, renders the page to an offscreen `<canvas>` and runs Tesseract.js (`eng+ara`)!
 * - Plain text (.txt, .csv, .ics): reads UTF-8 text directly.
 */
function getLocalTesseractPaths() {
  const workerPath = new URL(
    'tesseract.js/dist/worker.min.js',
    import.meta.url
  ).toString();
  const corePath = new URL(
    'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
    import.meta.url
  ).toString();
  return { workerPath, corePath, workerBlobURL: false };
}

export async function extractTextFromAcademicFile(
  file: File,
  verifiedMime: string,
  onProgress?: (status: string, pct: number) => void
): Promise<string> {
  if (verifiedMime === 'text/plain') {
    onProgress?.('Reading text file...', 100);
    return await file.text();
  }

  if (verifiedMime === 'application/pdf') {
    onProgress?.('Loading PDF engine...', 10);
    const pdfjs = await import('pdfjs-dist');
    // Configure bundled worker via URL so it obeys CSP ('self' / blob:)
    if (!pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
    }

    const buf = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
    const maxPages = Math.min(doc.numPages, 6);
    const pageTexts: string[] = [];
    const scannedCanvases: HTMLCanvasElement[] = [];

    for (let p = 1; p <= maxPages; p++) {
      onProgress?.(`Reading PDF page ${p} of ${maxPages}...`, Math.round((p / maxPages) * 45));
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      // Preserve line breaks by grouping items by approximate Y coordinate
      let lastY: number | null = null;
      let lineBuf = '';
      const lines: string[] = [];
      for (const item of tc.items as any[]) {
        if (typeof item.str !== 'string') continue;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (lineBuf.trim()) lines.push(lineBuf.trim());
          lineBuf = item.str;
        } else {
          lineBuf += (lineBuf ? ' ' : '') + item.str;
        }
        if (y !== null) lastY = y;
      }
      if (lineBuf.trim()) lines.push(lineBuf.trim());
      const joined = lines.join('\n').trim();

      if (joined.length >= 20) {
        pageTexts.push(joined);
      } else if (typeof document !== 'undefined') {
        // Scanned image PDF page: render to canvas for Arabic+English OCR
        const viewport = page.getViewport({ scale: 1.8 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
          scannedCanvases.push(canvas);
        }
      }
    }

    if (scannedCanvases.length > 0) {
      onProgress?.('Running Arabic + English OCR on scanned PDF pages...', 55);
      const Tesseract = await import('tesseract.js');
      const worker = await Tesseract.createWorker(['eng', 'ara'], 1, {
        ...getLocalTesseractPaths(),
        logger: (m: any) => {
          if (typeof m?.progress === 'number') {
            onProgress?.(m.status || 'OCR processing...', 55 + Math.round(m.progress * 40));
          }
        },
      });
      try {
        for (const c of scannedCanvases) {
          const res = await worker.recognize(c);
          if (res?.data?.text?.trim()) {
            pageTexts.push(res.data.text.trim());
          }
        }
      } finally {
        await worker.terminate();
      }
    }

    onProgress?.('Extraction complete', 100);
    return pageTexts.join('\n');
  }

  // Image OCR (PNG / JPEG / WebP) supporting Arabic + English
  onProgress?.('Initializing Arabic & English OCR worker...', 12);
  const Tesseract = await import('tesseract.js');
  const worker = await Tesseract.createWorker(['eng', 'ara'], 1, {
    ...getLocalTesseractPaths(),
    logger: (m: any) => {
      if (typeof m?.progress === 'number') {
        onProgress?.(m.status || 'Recognizing text...', 15 + Math.round(m.progress * 82));
      }
    },
  });
  try {
    const result = await worker.recognize(file);
    onProgress?.('OCR complete', 100);
    return (result?.data?.text ?? '').trim();
  } finally {
    await worker.terminate();
  }
}
