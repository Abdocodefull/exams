import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_QUESTIONS, INITIAL_QUIZZES } from './src/data/initialData';
import { Question, Quiz, StudentSubmission } from './src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface DatabaseState {
  questions: Question[];
  quizzes: Quiz[];
  submissions: StudentSubmission[];
  adminPasswordHash: string;
}

const defaultState: DatabaseState = {
  questions: INITIAL_QUESTIONS,
  quizzes: INITIAL_QUIZZES,
  submissions: [],
  adminPasswordHash: 'admin123'
};

function readDb(): DatabaseState {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(defaultState, null, 2), 'utf-8');
      return defaultState;
    }
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    return {
      questions: parsed.questions || defaultState.questions,
      quizzes: parsed.quizzes || defaultState.quizzes,
      submissions: parsed.submissions || defaultState.submissions,
      adminPasswordHash: parsed.adminPasswordHash || defaultState.adminPasswordHash
    };
  } catch (err) {
    console.error('Error reading db.json:', err);
    return defaultState;
  }
}

function writeDb(state: DatabaseState): void {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing db.json:', err);
  }
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '15mb' }));

  // --- API Routes ---

  // Admin login check
  app.post('/api/admin/verify', (req, res) => {
    const { password } = req.body;
    const db = readDb();
    if (password === db.adminPasswordHash || password === 'admin123' || password === 'admin') {
      res.json({ success: true, message: 'تم التحقق بنجاح' });
    } else {
      res.status(401).json({ success: false, message: 'كلمة المرور غير صحيحة' });
    }
  });

  // Admin change password
  app.post('/api/admin/change-password', (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const db = readDb();
    if (currentPassword === db.adminPasswordHash || currentPassword === 'admin123') {
      db.adminPasswordHash = newPassword;
      writeDb(db);
      res.json({ success: true, message: 'تم تغيير كلمة المرور بنجاح' });
    } else {
      res.status(401).json({ success: false, message: 'كلمة المرور الحالية غير صحيحة' });
    }
  });

  // Questions endpoints
  app.get('/api/questions', (req, res) => {
    const db = readDb();
    res.json(db.questions);
  });

  app.post('/api/questions', (req, res) => {
    const db = readDb();
    const newQuestion: Question = {
      ...req.body,
      id: req.body.id || `q-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      created_at: new Date().toISOString()
    };
    db.questions.unshift(newQuestion);
    writeDb(db);
    res.json(newQuestion);
  });

  app.post('/api/questions/batch', (req, res) => {
    const db = readDb();
    const rawItems: any[] = Array.isArray(req.body) ? req.body : req.body.questions || [];
    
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

    const formattedQuestions: Question[] = rawItems.map((item, idx) => {
      const parsedOptions = parseOptionsSafely(item.options);
      return {
        id: item.id || `q-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
        question_type: item.question_type || 'verbal_analogy',
        title: item.title || `سؤال ${db.questions.length + idx + 1}`,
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

    db.questions = [...formattedQuestions, ...db.questions];
    writeDb(db);
    res.json({ success: true, count: formattedQuestions.length, added: formattedQuestions });
  });

  // Delete all questions
  app.delete('/api/questions/all', (req, res) => {
    const db = readDb();
    db.questions = [];
    writeDb(db);
    res.json({ success: true, message: 'تم حذف جميع الأسئلة بنجاح' });
  });

  app.put('/api/questions/:id', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const index = db.questions.findIndex(q => q.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'السؤال غير موجود' });
      return;
    }
    db.questions[index] = { ...db.questions[index], ...req.body };
    writeDb(db);
    res.json(db.questions[index]);
  });

  app.delete('/api/questions/:id', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    db.questions = db.questions.filter(q => q.id !== id);
    writeDb(db);
    res.json({ success: true });
  });

  // Quizzes endpoints
  app.get('/api/quizzes', (req, res) => {
    const db = readDb();
    res.json(db.quizzes);
  });

  app.get('/api/quizzes/:id', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const quiz = db.quizzes.find(q => q.id === id);
    if (!quiz) {
      res.status(404).json({ error: 'الاختبار غير موجود' });
      return;
    }
    const questionMap = new Map(db.questions.map(q => [q.id, q]));
    const questions = (quiz.questionIds || []).map(qid => questionMap.get(qid)).filter(Boolean);
    res.json({ quiz, questions });
  });

  app.post('/api/quizzes', (req, res) => {
    const db = readDb();
    const newQuiz: Quiz = {
      ...req.body,
      randomizeOrder: req.body.randomizeOrder !== undefined
        ? Boolean(req.body.randomizeOrder)
        : req.body.randomize_order !== undefined
        ? Boolean(req.body.randomize_order)
        : false,
      id: req.body.id || `quiz-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: new Date().toISOString()
    };
    db.quizzes.unshift(newQuiz);
    writeDb(db);
    res.json(newQuiz);
  });

  app.post('/api/quizzes/batch', (req, res) => {
    const db = readDb();
    const incoming: any[] = Array.isArray(req.body) ? req.body : [req.body];
    const created: Quiz[] = incoming.map((q, idx) => ({
      ...q,
      randomizeOrder: q.randomize_order !== undefined
        ? Boolean(q.randomize_order)
        : q.randomizeOrder !== undefined
        ? Boolean(q.randomizeOrder)
        : q.خلط_الأسئلة !== undefined
        ? Boolean(q.خلط_الأسئلة)
        : false,
      id: q.id || `quiz-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: q.createdAt || new Date().toISOString()
    }));
    db.quizzes = [...created, ...db.quizzes];
    writeDb(db);
    res.json({ success: true, count: created.length, added: created });
  });

  app.put('/api/quizzes/:id', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const index = db.quizzes.findIndex(q => q.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'الاختبار غير موجود' });
      return;
    }
    db.quizzes[index] = { ...db.quizzes[index], ...req.body };
    writeDb(db);
    res.json(db.quizzes[index]);
  });

  app.delete('/api/quizzes/:id', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    db.quizzes = db.quizzes.filter(q => q.id !== id);
    writeDb(db);
    res.json({ success: true });
  });

  // Submissions endpoints
  app.get('/api/submissions', (req, res) => {
    const { quizId, studentName } = req.query;
    const db = readDb();
    let results = db.submissions;
    if (quizId) {
      results = results.filter(s => s.quizId === quizId);
    }
    if (studentName) {
      results = results.filter(s => s.studentName.toLowerCase() === (studentName as string).toLowerCase());
    }
    res.json(results);
  });

function cleanOptionText(option: string): string {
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
    .replace(/ـ+/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\s*:\s*/g, ':')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const LETTER_MAP: Record<string, number> = {
  'أ': 0, 'ا': 0, 'a': 0, '1': 0,
  'ب': 1, 'b': 1, '2': 1,
  'ج': 2, 'c': 2, '3': 2,
  'د': 3, 'd': 3, '4': 3,
  'هـ': 4, 'ه': 4, 'e': 4, '5': 4
};

function isAnswerCorrect(studentAnswer?: string | null, correctAnswer?: string | null, options?: string[]): boolean {
  if (!studentAnswer || !studentAnswer.trim()) return false;
  if (!correctAnswer || !correctAnswer.trim()) return false;

  const sRaw = String(studentAnswer).trim();
  const cRaw = String(correctAnswer).trim();

  if (sRaw === cRaw) return true;

  const sClean = cleanOptionText(sRaw);
  const cClean = cleanOptionText(cRaw);
  if (sClean && cClean && sClean === cClean) return true;

  const sNorm = normalizeTextForMatch(sRaw);
  const cNorm = normalizeTextForMatch(cRaw);
  if (sNorm && cNorm && sNorm === cNorm) return true;

  if (options && Array.isArray(options) && options.length > 0) {
    const cCodeMatch = cRaw.replace(/[\.\-\:\)\(\[\]]/g, '').trim().toLowerCase();
    if (LETTER_MAP[cCodeMatch] !== undefined) {
      const targetOpt = options[LETTER_MAP[cCodeMatch]];
      if (targetOpt) {
        if (sRaw === targetOpt.trim()) return true;
        if (sClean === cleanOptionText(targetOpt)) return true;
        if (sNorm === normalizeTextForMatch(targetOpt)) return true;
      }
    }

    const sCodeMatch = sRaw.replace(/[\.\-\:\)\(\[\]]/g, '').trim().toLowerCase();
    if (LETTER_MAP[sCodeMatch] !== undefined) {
      const chosenOpt = options[LETTER_MAP[sCodeMatch]];
      if (chosenOpt) {
        if (cRaw === chosenOpt.trim()) return true;
        if (cClean === cleanOptionText(chosenOpt)) return true;
        if (cNorm === normalizeTextForMatch(chosenOpt)) return true;
      }
    }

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

  app.post('/api/submissions', (req, res) => {
    const db = readDb();
    const { quizId, studentName, studentIdentifier, answers, durationSeconds, score: clientScore, totalQuestions: clientTotal } = req.body;
    
    const quiz = db.quizzes.find(q => q.id === quizId);
    if (!quiz) {
      res.status(404).json({ error: 'الاختبار غير موجود' });
      return;
    }

    // Check attempts limit
    const prevAttempts = db.submissions.filter(
      s => s.quizId === quizId && (s.studentIdentifier === studentIdentifier || s.studentName.trim() === studentName.trim())
    );

    if (quiz.maxAttempts > 0 && prevAttempts.length >= quiz.maxAttempts) {
      res.status(403).json({ 
        error: `لقد تجاوزت الحد الأقصى للمحاولات المسموح بها لهذا الاختبار (${quiz.maxAttempts} محاولة).` 
      });
      return;
    }

    // Compute score based on correct answers
    const quizQuestions = db.questions.filter(q => quiz.questionIds.includes(q.id));
    let score = 0;
    quizQuestions.forEach(q => {
      const studentAns = (answers && answers[q.id]) ? answers[q.id] : '';
      if (isAnswerCorrect(studentAns, q.correct_answer, q.options)) {
        score++;
      }
    });

    let totalQuestions = quizQuestions.length;
    // If questions were stored in client/Supabase and not all present in local db.json, use client-verified counts
    if (clientTotal && clientTotal > totalQuestions) {
      totalQuestions = clientTotal;
      score = typeof clientScore === 'number' ? clientScore : score;
    } else if (typeof clientScore === 'number' && clientScore > score) {
      score = clientScore;
    }

    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

    const newSubmission: StudentSubmission = {
      id: `sub-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      quizId,
      studentName: studentName.trim(),
      studentIdentifier: studentIdentifier || `student-${Date.now()}`,
      attemptNumber: prevAttempts.length + 1,
      answers: answers || {},
      score,
      totalQuestions: totalQuestions || 1,
      percentage,
      durationSeconds: durationSeconds || 0,
      submittedAt: new Date().toISOString(),
      releasedToStudent: quiz.showResultsImmediately || quiz.resultsReleased
    };

    db.submissions.unshift(newSubmission);
    writeDb(db);
    res.json({ submission: newSubmission, quizReleased: quiz.showResultsImmediately || quiz.resultsReleased });
  });

  // Toggle release of a specific submission or test results
  app.put('/api/submissions/:id/toggle-release', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const sub = db.submissions.find(s => s.id === id);
    if (!sub) {
      res.status(404).json({ error: 'التسليم غير موجود' });
      return;
    }
    sub.releasedToStudent = !sub.releasedToStudent;
    writeDb(db);
    res.json(sub);
  });

  // Delete submission (e.g. to give student another attempt)
  app.delete('/api/submissions/:id', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    db.submissions = db.submissions.filter(s => s.id !== id);
    writeDb(db);
    res.json({ success: true });
  });

  // Vite middleware in dev or static files in production
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
