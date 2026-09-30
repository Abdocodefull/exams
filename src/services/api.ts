import { Question, Quiz, StudentSubmission } from '../types';
import { INITIAL_QUESTIONS, INITIAL_QUIZZES } from '../data/initialData';

// Local storage keys for resilient fallback & caching
const LS_QUESTIONS = 'qudrat_questions_v1';
const LS_QUIZZES = 'qudrat_quizzes_v1';
const LS_SUBMISSIONS = 'qudrat_submissions_v1';
const LS_ADMIN_AUTH = 'qudrat_admin_auth_v1';
const LS_ADMIN_PWD = 'qudrat_admin_password_custom_v1';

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

export const api = {
  // --- Admin Auth ---
  async verifyAdmin(password: string): Promise<boolean> {
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      if (res.ok) {
        localStorage.setItem(LS_ADMIN_AUTH, 'true');
        return true;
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
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      if (res.ok) {
        localStorage.setItem(LS_ADMIN_PWD, newPassword);
        return { success: true, message: 'تم تغيير كلمة المرور بنجاح' };
      } else {
        const data = await res.json();
        return { success: false, message: data.message || 'كلمة المرور الحالية غير صحيحة' };
      }
    } catch {
      // Offline fallback
      const savedCustomPwd = localStorage.getItem(LS_ADMIN_PWD) || 'admin123';
      if (currentPassword === savedCustomPwd || currentPassword === 'admin' || currentPassword === 'admin123') {
        localStorage.setItem(LS_ADMIN_PWD, newPassword);
        return { success: true, message: 'تم تغيير كلمة المرور بنجاح' };
      } else {
        return { success: false, message: 'كلمة المرور الحالية غير صحيحة' };
      }
    }
  },

  isAdminLoggedIn(): boolean {
    return localStorage.getItem(LS_ADMIN_AUTH) === 'true';
  },

  adminLogout(): void {
    localStorage.removeItem(LS_ADMIN_AUTH);
  },

  // --- Questions ---
  async getQuestions(): Promise<Question[]> {
    try {
      const res = await fetch('/api/questions');
      if (res.ok) {
        const data = await res.json();
        setLocal(LS_QUESTIONS, data);
        return data;
      }
    } catch {
      // Offline fallback
    }
    return getLocal(LS_QUESTIONS, INITIAL_QUESTIONS);
  },

  async addQuestion(question: Omit<Question, 'id'>): Promise<Question> {
    const newQ: Question = {
      ...question,
      id: `q-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      created_at: new Date().toISOString()
    };
    try {
      const res = await fetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newQ)
      });
      if (res.ok) {
        const saved = await res.json();
        const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
        setLocal(LS_QUESTIONS, [saved, ...current.filter(q => q.id !== saved.id)]);
        return saved;
      }
    } catch {
      // Fallback
    }
    const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
    const updated = [newQ, ...current];
    setLocal(LS_QUESTIONS, updated);
    return newQ;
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

    const formatted: Question[] = batch.map((item, idx) => {
      const parsedOptions = parseOptionsSafely(item.options);
      return {
        id: item.id || `q-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
        question_type: item.question_type || 'verbal_analogy',
        title: item.title || `سؤال ${idx + 1}`,
        content: item.content || '',
        options: parsedOptions,
        explanation: item.explanation || '',
        passage: item.passage || '',
        course_id: item.course_id || '',
        created_by: item.created_by || '',
        correct_answer: item.correct_answer || parsedOptions[0] || '',
        created_at: item.created_at || new Date().toISOString()
      };
    });

    try {
      const res = await fetch('/api/questions/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formatted)
      });
      if (res.ok) {
        const result = await res.json();
        const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
        setLocal(LS_QUESTIONS, [...result.added, ...current]);
        return result;
      }
    } catch {
      // Fallback
    }
    const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
    const updated = [...formatted, ...current];
    setLocal(LS_QUESTIONS, updated);
    return { count: formatted.length, added: formatted };
  },

  async updateQuestion(id: string, updates: Partial<Question>): Promise<Question | null> {
    try {
      const res = await fetch(`/api/questions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        const updated = await res.json();
        const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
        setLocal(LS_QUESTIONS, current.map(q => q.id === id ? updated : q));
        return updated;
      }
    } catch {
      // Fallback
    }
    const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
    const idx = current.findIndex(q => q.id === id);
    if (idx === -1) return null;
    const updated = { ...current[idx], ...updates };
    current[idx] = updated;
    setLocal(LS_QUESTIONS, [...current]);
    return updated;
  },

  async deleteQuestion(id: string): Promise<boolean> {
    try {
      await fetch(`/api/questions/${id}`, { method: 'DELETE' });
    } catch {
      // Fallback
    }
    const current = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS);
    setLocal(LS_QUESTIONS, current.filter(q => q.id !== id));
    return true;
  },

  async clearAllQuestions(): Promise<boolean> {
    try {
      const res = await fetch('/api/questions/all', { method: 'DELETE' });
      if (res.ok) {
        setLocal(LS_QUESTIONS, []);
        return true;
      }
    } catch {
      // Fallback
    }
    setLocal(LS_QUESTIONS, []);
    return true;
  },

  // --- Quizzes ---
  async getQuizzes(): Promise<Quiz[]> {
    try {
      const res = await fetch('/api/quizzes');
      if (res.ok) {
        const data = await res.json();
        setLocal(LS_QUIZZES, data);
        return data;
      }
    } catch {
      // Fallback
    }
    return getLocal(LS_QUIZZES, INITIAL_QUIZZES);
  },

  async getQuizById(id: string): Promise<{ quiz: Quiz; questions: Question[] } | null> {
    try {
      const res = await fetch(`/api/quizzes/${id}`);
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Fallback
    }
    const quizzes = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
    const quiz = quizzes.find(q => q.id === id);
    if (!quiz) return null;
    const questions = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS).filter(q => quiz.questionIds.includes(q.id));
    return { quiz, questions };
  },

  async createQuiz(quizData: Omit<Quiz, 'id' | 'createdAt'>): Promise<Quiz> {
    const newQuiz: Quiz = {
      ...quizData,
      id: `quiz-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: new Date().toISOString()
    };
    try {
      const res = await fetch('/api/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newQuiz)
      });
      if (res.ok) {
        const saved = await res.json();
        const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
        setLocal(LS_QUIZZES, [saved, ...current.filter(q => q.id !== saved.id)]);
        return saved;
      }
    } catch {
      // Fallback
    }
    const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
    setLocal(LS_QUIZZES, [newQuiz, ...current]);
    return newQuiz;
  },

  async updateQuiz(id: string, updates: Partial<Quiz>): Promise<Quiz | null> {
    try {
      const res = await fetch(`/api/quizzes/${id}`, {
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
    } catch {
      // Fallback
    }
    const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
    const idx = current.findIndex(q => q.id === id);
    if (idx === -1) return null;
    const updated = { ...current[idx], ...updates };
    current[idx] = updated;
    setLocal(LS_QUIZZES, [...current]);
    return updated;
  },

  async deleteQuiz(id: string): Promise<boolean> {
    try {
      await fetch(`/api/quizzes/${id}`, { method: 'DELETE' });
    } catch {
      // Fallback
    }
    const current = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
    setLocal(LS_QUIZZES, current.filter(q => q.id !== id));
    return true;
  },

  // --- Submissions ---
  async getSubmissions(quizId?: string): Promise<StudentSubmission[]> {
    try {
      const url = quizId ? `/api/submissions?quizId=${encodeURIComponent(quizId)}` : '/api/submissions';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setLocal(LS_SUBMISSIONS, data);
        return data;
      }
    } catch {
      // Fallback
    }
    const all = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
    return quizId ? all.filter(s => s.quizId === quizId) : all;
  },

  async submitQuiz(data: {
    quizId: string;
    studentName: string;
    studentIdentifier: string;
    answers: Record<string, string>;
    durationSeconds: number;
  }): Promise<{ submission: StudentSubmission; quizReleased: boolean }> {
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (res.ok) {
        const result = await res.json();
        const current = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
        setLocal(LS_SUBMISSIONS, [result.submission, ...current]);
        return result;
      } else {
        const err = await res.json();
        throw new Error(err.error || 'فشل في تسليم الاختبار');
      }
    } catch (e: any) {
      if (e.message && e.message.includes('المحاولات')) {
        throw e;
      }
      // Local calculation fallback
      const quizzes = getLocal<Quiz[]>(LS_QUIZZES, INITIAL_QUIZZES);
      const quiz = quizzes.find(q => q.id === data.quizId);
      const questions = getLocal<Question[]>(LS_QUESTIONS, INITIAL_QUESTIONS).filter(
        q => quiz?.questionIds.includes(q.id)
      );
      
      let score = 0;
      questions.forEach(q => {
        if ((data.answers[q.id] || '').trim() === (q.correct_answer || '').trim()) {
          score++;
        }
      });
      const totalQuestions = questions.length;
      const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
      const released = quiz?.showResultsImmediately || quiz?.resultsReleased || false;

      const sub: StudentSubmission = {
        id: `sub-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        quizId: data.quizId,
        studentName: data.studentName.trim(),
        studentIdentifier: data.studentIdentifier,
        attemptNumber: 1,
        answers: data.answers,
        score,
        totalQuestions,
        percentage,
        durationSeconds: data.durationSeconds,
        submittedAt: new Date().toISOString(),
        releasedToStudent: released
      };

      const current = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
      setLocal(LS_SUBMISSIONS, [sub, ...current]);
      return { submission: sub, quizReleased: released };
    }
  },

  async deleteSubmission(id: string): Promise<boolean> {
    try {
      await fetch(`/api/submissions/${id}`, { method: 'DELETE' });
    } catch {
      // Fallback
    }
    const current = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
    setLocal(LS_SUBMISSIONS, current.filter(s => s.id !== id));
    return true;
  },

  async toggleSubmissionRelease(id: string): Promise<StudentSubmission | null> {
    try {
      const res = await fetch(`/api/submissions/${id}/toggle-release`, { method: 'PUT' });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Fallback
    }
    const current = getLocal<StudentSubmission[]>(LS_SUBMISSIONS, []);
    const sub = current.find(s => s.id === id);
    if (!sub) return null;
    sub.releasedToStudent = !sub.releasedToStudent;
    setLocal(LS_SUBMISSIONS, [...current]);
    return sub;
  }
};
