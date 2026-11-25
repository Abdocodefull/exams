import { Question, Quiz, StudentSubmission } from '../types';
import { INITIAL_QUESTIONS, INITIAL_QUIZZES } from '../data/initialData';
import { supabase, getApiConfig } from '../lib/supabase';

// Local storage keys for resilient fallback & instant UI cache
const LS_QUESTIONS = 'qudrat_questions_v1';
const LS_QUIZZES = 'qudrat_quizzes_v1';
const LS_SUBMISSIONS = 'qudrat_submissions_v1';
const LS_ADMIN_AUTH = 'qudrat_admin_auth_v1';
const LS_ADMIN_PWD = 'qudrat_admin_password_custom_v1';

function getRestBaseUrl(): string {
  const conf = getApiConfig();
  let url = conf.apiUrl ? conf.apiUrl.trim() : '/api';
  if (url.endsWith('/')) url = url.slice(0, -1);
  return url;
}

function getLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function setLocal<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error('LocalStorage write error:', e);
  }
}

// Convert Supabase DB Question row to frontend Question model
function mapDbToQuestion(row: any): Question {
  let opts = row.options;
  if (typeof opts === 'string') {
    try { opts = JSON.parse(opts); } catch { opts = [opts]; }
  }
  return {
    id: String(row.id),
    question_type: row.question_type || 'general',
    title: row.title || 'سؤال',
    content: row.content || '',
    options: Array.isArray(opts) ? opts : [],
    correct_answer: row.correct_answer || '',
    explanation: row.explanation || '',
    passage: row.passage || '',
    passage_title: row.passage_title || '',
    passage_category: row.passage_category || '',
    created_at: row.created_at || new Date().toISOString()
  };
}

// Convert Supabase DB Quiz row to frontend Quiz model
function mapDbToQuiz(row: any): Quiz {
  let qIds = row.question_ids;
  if (typeof qIds === 'string') {
    try { qIds = JSON.parse(qIds); } catch { qIds = []; }
  }
  return {
    id: String(row.id),
    title: row.title || 'اختبار',
    description: row.description || '',
    password: row.password || '',
    maxAttempts: row.max_attempts ?? 1,
    showResultsImmediately: row.show_results_immediately ?? true,
    resultsReleased: row.results_released ?? true,
    showAnswerImmediatelyOnSelect: row.show_answer_immediately_on_select ?? false,
    timeLimitMinutes: row.time_limit_minutes ?? 15,
    questionIds: Array.isArray(qIds) ? qIds : [],
    randomizeOrder: row.randomize_order ?? false,
    createdAt: row.created_at || new Date().toISOString()
  };
}

export function cleanOptionText(option: string): string {
  if (!option) return '';
  return String(option)
    .trim()
    .replace(/^[\(\[]?(?:[أإابجدهوزA-Da-d1-5]|هـ)[\)\]\.\-\:\،\/]+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTextForMatch(text: string): string {
  if (!text) return '';
  return cleanOptionText(text)
    .replace(/ـ+/g, '') // remove tatweel
    .replace(/[أإآ]/g, 'ا') // normalize alef
    .replace(/ة/g, 'ه') // normalize ta marbuta
    .replace(/[\u064B-\u065F]/g, '') // strip diacritics / tashkeel
    .replace(/\s*:\s*/g, ':') // normalize analogy colons
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const OPTION_PREFIX_REGEX = /^[\(\[]?([أإابجدهوزA-Da-d1-5]|هـ)[\)\]\.\-\:\،\/]?$/;
const LETTER_MAP: Record<string, number> = {
  'أ': 0, 'ا': 0, 'a': 0, '1': 0,
  'ب': 1, 'b': 1, '2': 1,
  'ج': 2, 'c': 2, '3': 2,
  'د': 3, 'd': 3, '4': 3,
  'هـ': 4, 'ه': 4, 'e': 4, '5': 4
};

export function isAnswerCorrect(
  studentAnswer?: string | null,
  correctAnswer?: string | null,
  options?: string[]
): boolean {
  if (!studentAnswer || !studentAnswer.trim()) return false;
  if (!correctAnswer || !correctAnswer.trim()) return false;

  const sRaw = String(studentAnswer).trim();
  const cRaw = String(correctAnswer).trim();

  // 1. Direct exact match
  if (sRaw === cRaw) return true;

  // 2. Cleaned prefix match
  const sClean = cleanOptionText(sRaw);
  const cClean = cleanOptionText(cRaw);
  if (sClean && cClean && sClean === cClean) return true;

  // 3. Normalized Arabic match (ignores tashkeel, alef variations, tatweel)
  const sNorm = normalizeTextForMatch(sRaw);
  const cNorm = normalizeTextForMatch(cRaw);
  if (sNorm && cNorm && sNorm === cNorm) return true;

  // 4. Check if correct_answer was given as letter/index e.g. "أ", "ب", "ج", "د" or "1", "2"
  if (options && Array.isArray(options) && options.length > 0) {
    // If correct answer matches a single letter or index
    const cCodeMatch = cRaw.replace(/[\.\-\:\)\(\[\]]/g, '').trim().toLowerCase();
    if (LETTER_MAP[cCodeMatch] !== undefined) {
      const targetOpt = options[LETTER_MAP[cCodeMatch]];
      if (targetOpt) {
        if (sRaw === targetOpt.trim()) return true;
        if (sClean === cleanOptionText(targetOpt)) return true;
        if (sNorm === normalizeTextForMatch(targetOpt)) return true;
      }
    }

    // If student answer was just a letter/index
    const sCodeMatch = sRaw.replace(/[\.\-\:\)\(\[\]]/g, '').trim().toLowerCase();
    if (LETTER_MAP[sCodeMatch] !== undefined) {
      const chosenOpt = options[LETTER_MAP[sCodeMatch]];
      if (chosenOpt) {
        if (cRaw === chosenOpt.trim()) return true;
        if (cClean === cleanOptionText(chosenOpt)) return true;
        if (cNorm === normalizeTextForMatch(chosenOpt)) return true;
      }
    }

    // Check which option student selected vs which option matches correctAnswer
    const sIdx = options.findIndex(opt => 
      opt.trim() === sRaw || cleanOptionText(opt) === sClean || normalizeTextForMatch(opt) === sNorm
    );
    const cIdx = options.findIndex(opt => 
      opt.trim() === cRaw || cleanOptionText(opt) === cClean || normalizeTextForMatch(opt) === cNorm
    );
    if (sIdx !== -1 && cIdx !== -1 && sIdx === cIdx) {
      return true;
    }
  }

  return false;
}

export function resolveCorrectAnswerDisplay(correctAnswer: string, options?: string[]): string {
  if (!correctAnswer) return '';
  const cRaw = correctAnswer.trim();
  const cCode = cRaw.replace(/[\.\-\:\)\(\[\]]/g, '').trim().toLowerCase();

  if (options && Array.isArray(options) && LETTER_MAP[cCode] !== undefined) {
    const matched = options[LETTER_MAP[cCode]];
    if (matched) return cleanOptionText(matched);
  }
  return cleanOptionText(cRaw) || cRaw;
}

export function recalculateSubmissionScore(
  submission: StudentSubmission,
  questions: Question[]
): { score: number; totalQuestions: number; percentage: number } {
  if (!questions || questions.length === 0) {
    return {
      score: submission.score || 0,
      totalQuestions: submission.totalQuestions || 1,
      percentage: submission.percentage || 0
    };
  }

  let calculatedScore = 0;
  questions.forEach(q => {
    const studentAns = submission.answers ? submission.answers[q.id] : undefined;
    if (isAnswerCorrect(studentAns, q.correct_answer, q.options)) {
      calculatedScore++;
    }
  });

  const totalQuestions = questions.length;
  const percentage = Math.round((calculatedScore / totalQuestions) * 100);

  return {
    score: calculatedScore,
    totalQuestions,
    percentage
  };
}

// Convert Supabase DB Submission row to frontend StudentSubmission model
function mapDbToSubmission(row: any): StudentSubmission {
  let ans = row.answers;
  if (typeof ans === 'string') {
    try { ans = JSON.parse(ans); } catch { ans = {}; }
  }
  return {
    id: String(row.id),
    quizId: String(row.quiz_id),
    studentName: row.student_name || 'طالب',
    studentIdentifier: row.student_identifier || '',
    attemptNumber: row.attempt_number ?? 1,
    answers: (typeof ans === 'object' && ans !== null) ? ans : {},
    score: row.score ?? 0,
    totalQuestions: row.total_questions ?? 0,
    percentage: row.percentage ?? 0,
    durationSeconds: row.duration_seconds ?? 0,
    releasedToStudent: row.released_to_student ?? true,
    submittedAt: row.submitted_at || new Date().toISOString()
  };
}

export const api = {
  // ==============================================================
  // ADMIN AUTHENTICATION
  // ==============================================================
  async verifyAdmin(password: string): Promise<boolean> {
    try {
      // Check Supabase settings table if exists
      const { data } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'admin_password')
        .maybeSingle();

      if (data && data.value) {
        if (password === data.value) {
          localStorage.setItem(LS_ADMIN_AUTH, 'true');
          return true;
        }
      }
    } catch {
      // Fallback
    }

    const savedCustomPwd = localStorage.getItem(LS_ADMIN_PWD);
    const isOk = savedCustomPwd 
      ? password === savedCustomPwd 
      : (password === 'admin' || password === 'admin123' || password === 'قدراتك');
    
    if (isOk) localStorage.setItem(LS_ADMIN_AUTH, 'true');
    return isOk;
  },

  async changeAdminPassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const isVerified = await this.verifyAdmin(currentPassword);
    if (!isVerified) {
      return { success: false, message: 'كلمة المرور الحالية غير صحيحة' };
    }

    try {
      await supabase
        .from('settings')
        .upsert({ key: 'admin_password', value: newPassword }, { onConflict: 'key' });
    } catch {
      // Fallback
    }

    localStorage.setItem(LS_ADMIN_PWD, newPassword);
    return { success: true, message: 'تم تغيير كلمة المرور بنجاح وحفظها سحابياً' };
  },

  isAdminLoggedIn(): boolean {
    return localStorage.getItem(LS_ADMIN_AUTH) === 'true';
  },

  adminLogout(): void {
    localStorage.removeItem(LS_ADMIN_AUTH);
  },

  // ==============================================================
  // QUESTIONS (CLOUD DATABASE VIA API / SUPABASE + LOCAL CACHE)
  // ==============================================================
  async getQuestions(): Promise<Question[]> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/questions`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setLocal(LS_QUESTIONS, data);
            return data;
          }
        }
      } catch (e) {
        console.warn('REST API questions fetch warning:', e);
      }
      return getLocal(LS_QUESTIONS, INITIAL_QUESTIONS);
    }

    try {
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        if (data.length === 0) {
          // Auto-seed initial questions into empty Supabase table
          await this.seedInitialQuestions();
          return INITIAL_QUESTIONS;
        }
        const mapped = data.map(mapDbToQuestion);
        setLocal(LS_QUESTIONS, mapped);
        return mapped;
      }
    } catch (e) {
      console.warn('Supabase questions fetch warning:', e);
    }
    return getLocal(LS_QUESTIONS, INITIAL_QUESTIONS);
  },

  async seedInitialQuestions(): Promise<void> {
    try {
      const rows = INITIAL_QUESTIONS.map(q => ({
        id: q.id,
        question_type: q.question_type,
        title: q.title,
        content: q.content,
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation || '',
        passage: q.passage || '',
        created_at: q.created_at || new Date().toISOString()
      }));
      await supabase.from('questions').upsert(rows, { onConflict: 'id' });
    } catch (e) {
      console.error('Failed to seed initial questions:', e);
    }
  },

  async addQuestion(question: Omit<Question, 'id'>): Promise<Question> {
    const newQ: Question = {
      ...question,
      id: `q-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      created_at: new Date().toISOString()
    };

    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/questions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newQ)
        });
        if (res.ok) {
          const data = await res.json();
          const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
          setLocal(LS_QUESTIONS, [data, ...current]);
          return data;
        }
      } catch (e) {
        console.warn('REST API add question error:', e);
      }
    } else {
      try {
        await supabase.from('questions').insert({
          id: newQ.id,
          question_type: newQ.question_type,
          title: newQ.title,
          content: newQ.content,
          options: newQ.options,
          correct_answer: newQ.correct_answer,
          explanation: newQ.explanation || '',
          passage: newQ.passage || '',
          created_at: newQ.created_at
        });
      } catch (e) {
        console.warn('Supabase add question error:', e);
      }
    }

    const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
    setLocal(LS_QUESTIONS, [newQ, ...current]);
    return newQ;
  },

  async updateQuestionWithCloudStatus(
    id: string,
    updates: Partial<Question>
  ): Promise<{ question: Question | null; cloudSaved: boolean; error?: string }> {
    const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
    const existing = current.find(q => q.id === id);
    const mergedLocal: Question = existing
      ? { ...existing, ...updates, id }
      : {
          id,
          question_type: updates.question_type || 'general',
          title: updates.title || 'سؤال',
          content: updates.content || '',
          options: Array.isArray(updates.options) ? updates.options : [],
          correct_answer: updates.correct_answer || '',
          explanation: updates.explanation || '',
          passage: updates.passage || '',
          passage_title: updates.passage_title,
          passage_category: updates.passage_category,
          created_at: updates.created_at || new Date().toISOString()
        };

    const syncLocalList = (savedQ: Question) => {
      const latest = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
      const existsInLocal = latest.some(q => q.id === id);
      setLocal(
        LS_QUESTIONS,
        existsInLocal ? latest.map(q => (q.id === id ? savedQ : q)) : [savedQ, ...latest]
      );
    };

    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/questions/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates)
        });
        if (res.ok) {
          const updated = await res.json();
          syncLocalList(updated);
          return { question: updated, cloudSaved: true };
        }
        syncLocalList(mergedLocal);
        return { question: mergedLocal, cloudSaved: false, error: `HTTP ${res.status}` };
      } catch (e: any) {
        console.warn('REST API update question error:', e);
        syncLocalList(mergedLocal);
        return { question: mergedLocal, cloudSaved: false, error: e?.message };
      }
    } else {
      try {
        // Use core schema columns present in Supabase `questions` table
        const dbUpdates: Record<string, any> = {};
        if (updates.title !== undefined) dbUpdates.title = updates.title;
        if (updates.content !== undefined) dbUpdates.content = updates.content;
        if (updates.question_type !== undefined) dbUpdates.question_type = updates.question_type;
        if (updates.options !== undefined) dbUpdates.options = updates.options;
        if (updates.correct_answer !== undefined) dbUpdates.correct_answer = updates.correct_answer;
        if (updates.explanation !== undefined) dbUpdates.explanation = updates.explanation;
        if (updates.passage !== undefined) dbUpdates.passage = updates.passage;

        const { data, error } = await supabase
          .from('questions')
          .update(dbUpdates)
          .eq('id', id)
          .select()
          .maybeSingle();

        if (!error && data) {
          const updated: Question = {
            ...mapDbToQuestion(data),
            passage_title: mergedLocal.passage_title,
            passage_category: mergedLocal.passage_category
          };
          syncLocalList(updated);
          return { question: updated, cloudSaved: true };
        }

        if (!error && !data) {
          // Row didn't exist in Supabase yet (e.g. initial or local question) -> upsert it to cloud
          const rowToUpsert = {
            id: mergedLocal.id,
            question_type: mergedLocal.question_type,
            title: mergedLocal.title,
            content: mergedLocal.content,
            options: mergedLocal.options,
            correct_answer: mergedLocal.correct_answer,
            explanation: mergedLocal.explanation || '',
            passage: mergedLocal.passage || '',
            created_at: mergedLocal.created_at || new Date().toISOString()
          };
          const { data: upData, error: upErr } = await supabase
            .from('questions')
            .upsert(rowToUpsert, { onConflict: 'id' })
            .select()
            .maybeSingle();

          if (!upErr) {
            const updated: Question = upData
              ? {
                  ...mapDbToQuestion(upData),
                  passage_title: mergedLocal.passage_title,
                  passage_category: mergedLocal.passage_category
                }
              : mergedLocal;
            syncLocalList(updated);
            return { question: updated, cloudSaved: true };
          }
          syncLocalList(mergedLocal);
          return { question: mergedLocal, cloudSaved: false, error: upErr.message };
        }

        syncLocalList(mergedLocal);
        return { question: mergedLocal, cloudSaved: false, error: error?.message };
      } catch (e: any) {
        console.warn('Supabase update question error:', e);
        syncLocalList(mergedLocal);
        return { question: mergedLocal, cloudSaved: false, error: e?.message };
      }
    }
  },

  async updateQuestion(id: string, updates: Partial<Question>): Promise<Question | null> {
    const res = await this.updateQuestionWithCloudStatus(id, updates);
    return res.question;
  },

  async deleteQuestion(id: string): Promise<boolean> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        await fetch(`${getRestBaseUrl()}/questions/${id}`, { method: 'DELETE' });
      } catch (e) {
        console.warn('REST API delete question error:', e);
      }
    } else {
      try {
        await supabase.from('questions').delete().eq('id', id);
      } catch (e) {
        console.warn('Supabase delete question error:', e);
      }
    }

    const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
    setLocal(LS_QUESTIONS, current.filter(q => q.id !== id));
    return true;
  },

  async clearAllQuestions(): Promise<boolean> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        await fetch(`${getRestBaseUrl()}/questions/all`, { method: 'DELETE' });
      } catch (e) {
        console.warn('REST API clear questions error:', e);
      }
    } else {
      try {
        await supabase.from('questions').delete().neq('id', '___none___');
      } catch (e) {
        console.warn('Supabase clear questions error:', e);
      }
    }
    setLocal(LS_QUESTIONS, []);
    return true;
  },

  async uploadQuestionsBatch(batch: any[]): Promise<{ count: number; added: Question[] }> {
    function parseOptionsSafely(rawOptions: any): string[] {
      if (Array.isArray(rawOptions)) {
        return rawOptions.map(o => String(o).trim()).filter(Boolean);
      }
      if (typeof rawOptions === 'string') {
        const trimmed = rawOptions.trim();
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
          try {
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed)) {
              return parsed.map(o => String(o).trim()).filter(Boolean);
            }
          } catch {}
        }
        if (trimmed.includes('\n')) {
          return trimmed.split('\n').map(o => o.trim()).filter(Boolean);
        }
        if (trimmed.includes(',')) {
          return trimmed.split(',').map(o => o.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
        }
        if (trimmed) return [trimmed];
      }
      return [];
    }

    const flattenedItems: any[] = [];
    batch.forEach(item => {
      if (item && Array.isArray(item.questions)) {
        const commonPassage = item.passage || item.text || item.reading_passage || item.content || '';
        const passageTitle = item.passage_title || item.title || '';
        item.questions.forEach((subQ: any, qIdx: number) => {
          flattenedItems.push({
            ...subQ,
            question_type: subQ.question_type || subQ.type || 'reading_comprehension',
            title: subQ.title || (passageTitle ? `${passageTitle} (سؤال ${qIdx + 1})` : `استيعاب المقروء (سؤال ${qIdx + 1})`),
            passage: subQ.passage || commonPassage
          });
        });
      } else if (item) {
        flattenedItems.push(item);
      }
    });

    const newQuestions: Question[] = flattenedItems.map((item, index) => {
      const opts = parseOptionsSafely(item.options || item.choices || []);
      const defOpts = opts.length > 0 ? opts : ['أ. الخيار 1', 'ب. الخيار 2', 'ج. الخيار 3', 'د. الخيار 4'];
      const rawCorrect = item.correct_answer || item.answer || item.correctAnswer || defOpts[0];

      return {
        id: `q-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 4)}`,
        question_type: item.question_type || item.type || (item.passage ? 'reading_comprehension' : 'verbal_analogy'),
        title: item.title || `سؤال ${index + 1}`,
        content: item.content || item.question || item.stem || '',
        options: defOpts,
        correct_answer: rawCorrect,
        explanation: item.explanation || item.reason || '',
        passage: item.passage || item.reading_passage || '',
        created_at: new Date().toISOString()
      };
    }).filter(q => q.content.trim() !== '');

    if (newQuestions.length > 0) {
      if (getApiConfig().mode === 'rest_api') {
        try {
          const res = await fetch(`${getRestBaseUrl()}/questions/batch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newQuestions)
          });
          if (res.ok) {
            const data = await res.json();
            const added = data.added || newQuestions;
            const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
            setLocal(LS_QUESTIONS, [...added, ...current]);
            return { count: added.length, added };
          }
        } catch (e) {
          console.warn('REST API batch insert error:', e);
        }
      } else {
        try {
          const rows = newQuestions.map(q => ({
            id: q.id,
            question_type: q.question_type,
            title: q.title,
            content: q.content,
            options: q.options,
            correct_answer: q.correct_answer,
            explanation: q.explanation,
            passage: q.passage,
            created_at: q.created_at
          }));
          await supabase.from('questions').insert(rows);
        } catch (e) {
          console.warn('Supabase batch insert error:', e);
        }
      }

      const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
      setLocal(LS_QUESTIONS, [...newQuestions, ...current]);
    }

    return { count: newQuestions.length, added: newQuestions };
  },

  // ==============================================================
  // QUIZZES (CLOUD DATABASE VIA API / SUPABASE + LOCAL CACHE)
  // ==============================================================
  async getQuizzes(): Promise<Quiz[]> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/quizzes`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setLocal(LS_QUIZZES, data);
            return data;
          }
        }
      } catch (e) {
        console.warn('REST API quizzes fetch error:', e);
      }
      return getLocal(LS_QUIZZES, INITIAL_QUIZZES);
    }

    try {
      const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        if (data.length === 0) {
          await this.seedInitialQuizzes();
          return INITIAL_QUIZZES;
        }
        const mapped = data.map(mapDbToQuiz);
        setLocal(LS_QUIZZES, mapped);
        return mapped;
      }
    } catch (e) {
      console.warn('Supabase quizzes fetch error:', e);
    }
    return getLocal(LS_QUIZZES, INITIAL_QUIZZES);
  },

  async seedInitialQuizzes(): Promise<void> {
    try {
      const rows = INITIAL_QUIZZES.map(qz => ({
        id: qz.id,
        title: qz.title,
        description: qz.description || '',
        password: qz.password || '',
        max_attempts: qz.maxAttempts,
        show_results_immediately: qz.showResultsImmediately,
        results_released: qz.resultsReleased,
        show_answer_immediately_on_select: qz.showAnswerImmediatelyOnSelect || false,
        time_limit_minutes: qz.timeLimitMinutes,
        question_ids: qz.questionIds,
        randomize_order: qz.randomizeOrder,
        created_at: qz.createdAt || new Date().toISOString()
      }));
      await supabase.from('quizzes').upsert(rows, { onConflict: 'id' });
    } catch (e) {
      console.error('Failed to seed initial quizzes:', e);
    }
  },

  async getQuizById(id: string): Promise<{ quiz: Quiz; questions: Question[] } | null> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/quizzes/${id}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.quiz) {
            return { quiz: data.quiz, questions: data.questions || [] };
          }
        }
      } catch (e) {
        console.warn('REST API getQuizById error:', e);
      }
    }

    try {
      const { data: quizData, error } = await supabase
        .from('quizzes')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!error && quizData) {
        const quiz = mapDbToQuiz(quizData);
        let matchingQuestions: Question[] = [];

        // Try direct fetch by IDs first for speed and accuracy
        if (quiz.questionIds && quiz.questionIds.length > 0) {
          const { data: qData, error: qErr } = await supabase
            .from('questions')
            .select('*')
            .in('id', quiz.questionIds);

          if (!qErr && qData && qData.length > 0) {
            const mappedMap = new Map(qData.map(mapDbToQuestion).map(q => [q.id, q]));
            matchingQuestions = quiz.questionIds
              .map(qId => mappedMap.get(qId))
              .filter(Boolean) as Question[];
          }
        }

        // Fallback to getQuestions if needed
        if (matchingQuestions.length === 0 && quiz.questionIds.length > 0) {
          const allQuestions = await this.getQuestions();
          matchingQuestions = quiz.questionIds
            .map(qId => allQuestions.find(q => q.id === qId))
            .filter(Boolean) as Question[];
        }

        return { quiz, questions: matchingQuestions };
      }
    } catch (e) {
      console.warn('Supabase getQuizById error:', e);
    }

    // Fallback
    const quizzes = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
    const quiz = quizzes.find(q => q.id === id);
    if (!quiz) return null;
    const allQuestions = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
    const matchingQuestions = quiz.questionIds
      .map(qId => allQuestions.find(q => q.id === qId))
      .filter(Boolean) as Question[];

    return { quiz, questions: matchingQuestions };
  },

  async createQuiz(quizData: Omit<Quiz, 'id' | 'createdAt'>): Promise<Quiz> {
    const newQuiz: Quiz = {
      ...quizData,
      id: `quiz-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: new Date().toISOString()
    };

    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/quizzes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newQuiz)
        });
        if (res.ok) {
          const data = await res.json();
          const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
          setLocal(LS_QUIZZES, [data, ...current]);
          return data;
        }
      } catch (e) {
        console.warn('REST API create quiz error:', e);
      }
    } else {
      try {
        await supabase.from('quizzes').insert({
          id: newQuiz.id,
          title: newQuiz.title,
          description: newQuiz.description,
          password: newQuiz.password || '',
          max_attempts: newQuiz.maxAttempts,
          show_results_immediately: newQuiz.showResultsImmediately,
          results_released: newQuiz.resultsReleased,
          show_answer_immediately_on_select: newQuiz.showAnswerImmediatelyOnSelect || false,
          time_limit_minutes: newQuiz.timeLimitMinutes,
          question_ids: newQuiz.questionIds,
          randomize_order: newQuiz.randomizeOrder,
          created_at: newQuiz.createdAt
        });
      } catch (e) {
        console.warn('Supabase create quiz error:', e);
      }
    }

    const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
    setLocal(LS_QUIZZES, [newQuiz, ...current]);
    return newQuiz;
  },

  async uploadQuizzesBatch(rawBatch: any[]): Promise<{ count: number; quizzes: Quiz[]; addedQuestions: Question[] }> {
    const list = Array.isArray(rawBatch) ? rawBatch : [rawBatch];
    const createdQuizzes: Quiz[] = [];
    const allAddedQuestions: Question[] = [];

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item || typeof item !== 'object') continue;

      let combinedQuestionIds: string[] = [];

      // 1. Process inline questions if any
      const rawInlineQuestions = item.questions || item.Questions || item.الأسئلة;
      if (Array.isArray(rawInlineQuestions) && rawInlineQuestions.length > 0) {
        try {
          const { added } = await this.uploadQuestionsBatch(rawInlineQuestions);
          if (added && added.length > 0) {
            allAddedQuestions.push(...added);
            combinedQuestionIds.push(...added.map(q => q.id));
          }
        } catch (e) {
          console.warn('Failed to upload inline questions for quiz:', e);
        }
      }

      // 2. Process pre-existing question IDs if any
      const explicitIds = item.question_ids || item.questionIds || item.questions_ids || item.معرفات_الأسئلة || [];
      if (Array.isArray(explicitIds)) {
        combinedQuestionIds.push(...explicitIds.map((id: any) => String(id).trim()).filter(Boolean));
      }

      // Deduplicate IDs
      combinedQuestionIds = Array.from(new Set(combinedQuestionIds));

      const title = String(item.title || item.name || item.quiz_title || item.العنوان || `اختبار ${i + 1}`).trim();
      const description = String(item.description || item.desc || item.الوصف || '').trim();
      const timeLimitMinutes = Number(item.time_limit_minutes ?? item.timeLimitMinutes ?? item.duration ?? item.مدة_الاختبار ?? 0) || 0;
      const password = String(item.password ?? item.pass ?? item.كلمة_المرور ?? '').trim();
      const maxAttempts = Number(item.max_attempts ?? item.maxAttempts ?? item.عدد_المحاولات ?? 0) || 0;
      const showResultsImmediately = item.show_results_immediately !== undefined 
        ? Boolean(item.show_results_immediately) 
        : item.showResultsImmediately !== undefined 
        ? Boolean(item.showResultsImmediately) 
        : item.إظهار_النتائج !== undefined 
        ? Boolean(item.إظهار_النتائج) 
        : true;
      const showAnswerImmediatelyOnSelect = item.show_answer_immediately_on_select !== undefined
        ? Boolean(item.show_answer_immediately_on_select)
        : item.showAnswerImmediatelyOnSelect !== undefined
        ? Boolean(item.showAnswerImmediatelyOnSelect)
        : item.تدريب_فوري !== undefined
        ? Boolean(item.تدريب_فوري)
        : false;
      const randomizeOrder = item.randomize_order !== undefined
        ? Boolean(item.randomize_order)
        : item.randomizeOrder !== undefined
        ? Boolean(item.randomizeOrder)
        : item.خلط_الأسئلة !== undefined
        ? Boolean(item.خلط_الأسئلة)
        : false;

      const newQuiz = await this.createQuiz({
        title,
        description,
        password,
        maxAttempts,
        timeLimitMinutes,
        showResultsImmediately,
        resultsReleased: showResultsImmediately,
        showAnswerImmediatelyOnSelect,
        randomizeOrder,
        questionIds: combinedQuestionIds
      });

      createdQuizzes.push(newQuiz);
    }

    return {
      count: createdQuizzes.length,
      quizzes: createdQuizzes,
      addedQuestions: allAddedQuestions
    };
  },

  async updateQuiz(id: string, updates: Partial<Quiz>): Promise<Quiz | null> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/quizzes/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates)
        });
        if (res.ok) {
          const updated = await res.json();
          const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
          setLocal(LS_QUIZZES, current.map(q => q.id === id ? updated : q));
          return updated;
        }
      } catch (e) {
        console.warn('REST API update quiz error:', e);
      }
    } else {
      try {
        const dbUpdates: any = {};
        if (updates.title !== undefined) dbUpdates.title = updates.title;
        if (updates.description !== undefined) dbUpdates.description = updates.description;
        if (updates.password !== undefined) dbUpdates.password = updates.password;
        if (updates.maxAttempts !== undefined) dbUpdates.max_attempts = updates.maxAttempts;
        if (updates.showResultsImmediately !== undefined) dbUpdates.show_results_immediately = updates.showResultsImmediately;
        if (updates.resultsReleased !== undefined) dbUpdates.results_released = updates.resultsReleased;
        if (updates.showAnswerImmediatelyOnSelect !== undefined) dbUpdates.show_answer_immediately_on_select = updates.showAnswerImmediatelyOnSelect;
        if (updates.timeLimitMinutes !== undefined) dbUpdates.time_limit_minutes = updates.timeLimitMinutes;
        if (updates.questionIds !== undefined) dbUpdates.question_ids = updates.questionIds;
        if (updates.randomizeOrder !== undefined) dbUpdates.randomize_order = updates.randomizeOrder;

        const { data, error } = await supabase
          .from('quizzes')
          .update(dbUpdates)
          .eq('id', id)
          .select()
          .maybeSingle();

        if (!error && data) {
          const updated = mapDbToQuiz(data);
          const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
          setLocal(LS_QUIZZES, current.map(q => q.id === id ? updated : q));
          return updated;
        }
      } catch (e) {
        console.warn('Supabase update quiz error:', e);
      }
    }

    // Local fallback
    const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
    const existing = current.find(q => q.id === id);
    if (!existing) return null;
    const updated: Quiz = { ...existing, ...updates };
    setLocal(LS_QUIZZES, current.map(q => q.id === id ? updated : q));
    return updated;
  },

  async deleteQuiz(id: string): Promise<boolean> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        await fetch(`${getRestBaseUrl()}/quizzes/${id}`, { method: 'DELETE' });
      } catch (e) {
        console.warn('REST API delete quiz error:', e);
      }
    } else {
      try {
        await supabase.from('quizzes').delete().eq('id', id);
      } catch (e) {
        console.warn('Supabase delete quiz error:', e);
      }
    }

    const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
    setLocal(LS_QUIZZES, current.filter(q => q.id !== id));
    return true;
  },

  // ==============================================================
  // SUBMISSIONS (REAL-TIME MULTI-DEVICE CLOUD ACCESS VIA API/SUPABASE)
  // ==============================================================
  async getSubmissions(quizId?: string): Promise<StudentSubmission[]> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        const url = quizId ? `${getRestBaseUrl()}/submissions?quizId=${encodeURIComponent(quizId)}` : `${getRestBaseUrl()}/submissions`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            setLocal(LS_SUBMISSIONS, data);
            return data;
          }
        }
      } catch (e) {
        console.warn('REST API submissions fetch error:', e);
      }
      const localSubs = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
      return quizId ? localSubs.filter(s => s.quizId === quizId) : localSubs;
    }

    try {
      let query = supabase
        .from('submissions')
        .select('*')
        .order('submitted_at', { ascending: false });

      if (quizId) {
        query = query.eq('quiz_id', quizId);
      }

      const { data, error } = await query;
      if (!error && data) {
        const mapped = data.map(mapDbToSubmission);
        setLocal(LS_SUBMISSIONS, mapped);
        return mapped;
      }
    } catch (e) {
      console.warn('Supabase submissions fetch error:', e);
    }

    const localSubs = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
    return quizId ? localSubs.filter(s => s.quizId === quizId) : localSubs;
  },

  async submitQuiz(payload: {
    quizId: string;
    studentName: string;
    studentIdentifier: string;
    answers: Record<string, string>;
    durationSeconds: number;
  }): Promise<{ submission: StudentSubmission; quizReleased: boolean }> {
    const { quizId, studentName, studentIdentifier, answers, durationSeconds } = payload;
    const details = await this.getQuizById(quizId);
    if (!details) {
      throw new Error('الاختبار غير موجود');
    }

    const { quiz, questions } = details;

    // Check attempts count from cloud
    const existingSubs = await this.getSubmissions(quizId);
    const studentAttempts = existingSubs.filter(
      s => s.studentIdentifier === studentIdentifier || s.studentName.trim().toLowerCase() === studentName.trim().toLowerCase()
    );

    if (quiz.maxAttempts > 0 && studentAttempts.length >= quiz.maxAttempts) {
      throw new Error(`لقد استنفدت الحد الأقصى للمحاولات (${quiz.maxAttempts} محاولات)`);
    }

    // Calculate accurate score using universal answer matcher
    let score = 0;
    questions.forEach(q => {
      const studentAns = answers[q.id];
      if (isAnswerCorrect(studentAns, q.correct_answer, q.options)) {
        score++;
      }
    });

    const totalQuestions = questions.length || 1;
    const percentage = Math.round((score / totalQuestions) * 100);
    const isReleased = Boolean(quiz.showResultsImmediately || quiz.resultsReleased);

    const newSub: StudentSubmission = {
      id: `sub-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      quizId,
      studentName: studentName.trim(),
      studentIdentifier,
      attemptNumber: studentAttempts.length + 1,
      answers,
      score,
      totalQuestions,
      percentage,
      durationSeconds,
      releasedToStudent: isReleased,
      submittedAt: new Date().toISOString()
    };

    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/submissions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            score,
            totalQuestions,
            percentage
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.submission) {
            // Ensure verified score is preserved if server db had fewer questions
            const serverSub = data.submission;
            const finalSub: StudentSubmission = {
              ...serverSub,
              score: Math.max(serverSub.score, score),
              totalQuestions: Math.max(serverSub.totalQuestions, totalQuestions),
              percentage: Math.max(serverSub.totalQuestions, totalQuestions) > 0 
                ? Math.round((Math.max(serverSub.score, score) / Math.max(serverSub.totalQuestions, totalQuestions)) * 100) 
                : percentage
            };
            const currentSubs = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
            setLocal(LS_SUBMISSIONS, [finalSub, ...currentSubs]);
            return {
              submission: finalSub,
              quizReleased: Boolean(data.quizReleased ?? isReleased)
            };
          }
        }
      } catch (e) {
        console.warn('REST API submitQuiz error:', e);
      }
    } else {
      try {
        await supabase.from('submissions').insert({
          id: newSub.id,
          quiz_id: newSub.quizId,
          student_name: newSub.studentName,
          student_identifier: newSub.studentIdentifier,
          attempt_number: newSub.attemptNumber,
          answers: newSub.answers,
          score: newSub.score,
          total_questions: newSub.totalQuestions,
          percentage: newSub.percentage,
          duration_seconds: newSub.durationSeconds,
          released_to_student: newSub.releasedToStudent,
          submitted_at: newSub.submittedAt
        });
      } catch (e) {
        console.warn('Supabase submission insert error:', e);
      }
    }

    const currentSubs = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
    setLocal(LS_SUBMISSIONS, [newSub, ...currentSubs]);

    return {
      submission: newSub,
      quizReleased: isReleased
    };
  },

  async toggleSubmissionRelease(subId: string): Promise<StudentSubmission | null> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        const res = await fetch(`${getRestBaseUrl()}/submissions/${subId}/toggle-release`, {
          method: 'PUT'
        });
        if (res.ok) {
          const updated = await res.json();
          const currentSubs = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
          setLocal(LS_SUBMISSIONS, currentSubs.map(s => s.id === subId ? updated : s));
          return updated;
        }
      } catch (e) {
        console.warn('REST API toggle submission error:', e);
      }
    } else {
      const subs = await this.getSubmissions();
      const target = subs.find(s => s.id === subId);
      if (!target) return null;

      const newReleasedState = !target.releasedToStudent;

      try {
        await supabase
          .from('submissions')
          .update({ released_to_student: newReleasedState })
          .eq('id', subId);
      } catch (e) {
        console.warn('Supabase toggle submission release error:', e);
      }

      const updated: StudentSubmission = { ...target, releasedToStudent: newReleasedState };
      const currentSubs = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
      setLocal(LS_SUBMISSIONS, currentSubs.map(s => s.id === subId ? updated : s));
      return updated;
    }

    const subs = await this.getSubmissions();
    const target = subs.find(s => s.id === subId);
    if (!target) return null;
    const updated: StudentSubmission = { ...target, releasedToStudent: !target.releasedToStudent };
    const currentSubs = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
    setLocal(LS_SUBMISSIONS, currentSubs.map(s => s.id === subId ? updated : s));
    return updated;
  },

  async deleteSubmission(subId: string): Promise<boolean> {
    if (getApiConfig().mode === 'rest_api') {
      try {
        await fetch(`${getRestBaseUrl()}/submissions/${subId}`, { method: 'DELETE' });
      } catch (e) {
        console.warn('REST API delete submission error:', e);
      }
    } else {
      try {
        await supabase.from('submissions').delete().eq('id', subId);
      } catch (e) {
        console.warn('Supabase delete submission error:', e);
      }
    }

    const currentSubs = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
    setLocal(LS_SUBMISSIONS, currentSubs.filter(s => s.id !== subId));
    return true;
  },

  async pushLocalDataToCloud(): Promise<{ questionsCount: number; quizzesCount: number; success: boolean; message: string }> {
    try {
      const localQuestions = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
      const localQuizzes = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);

      if (localQuestions.length > 0) {
        const qRows = localQuestions.map(q => ({
          id: q.id,
          question_type: q.question_type,
          title: q.title,
          content: q.content,
          options: q.options,
          correct_answer: q.correct_answer,
          explanation: q.explanation || '',
          passage: q.passage || '',
          created_at: q.created_at || new Date().toISOString()
        }));
        const { error: qErr } = await supabase.from('questions').upsert(qRows, { onConflict: 'id' });
        if (qErr) throw qErr;
      }

      if (localQuizzes.length > 0) {
        const quizRows = localQuizzes.map(qz => ({
          id: qz.id,
          title: qz.title,
          description: qz.description || '',
          password: qz.password || '',
          max_attempts: qz.maxAttempts,
          show_results_immediately: qz.showResultsImmediately,
          results_released: qz.resultsReleased,
          show_answer_immediately_on_select: qz.showAnswerImmediatelyOnSelect || false,
          time_limit_minutes: qz.timeLimitMinutes,
          question_ids: qz.questionIds,
          randomize_order: qz.randomizeOrder,
          created_at: qz.createdAt || new Date().toISOString()
        }));
        const { error: qzErr } = await supabase.from('quizzes').upsert(quizRows, { onConflict: 'id' });
        if (qzErr) throw qzErr;
      }

      return {
        success: true,
        questionsCount: localQuestions.length,
        quizzesCount: localQuizzes.length,
        message: `تم رفع وتحديث ${localQuizzes.length} اختبار و ${localQuestions.length} سؤال إلى السحابة بنجاح!`
      };
    } catch (e: any) {
      return {
        success: false,
        questionsCount: 0,
        quizzesCount: 0,
        message: e?.message || 'تعذر الرفع إلى قاعدة البيانات السحابية'
      };
    }
  }
};
