import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { INITIAL_QUESTIONS, INITIAL_QUIZZES } from '../src/data/initialData';
import { Question, Quiz, StudentSubmission } from '../src/types';

const app = express();
app.use(express.json({ limit: '15mb' }));

// Vercel serverless temporary directory for persistence
const DATA_DIR = process.env.VERCEL ? '/tmp' : path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');

interface DatabaseState {
  questions: Question[];
  quizzes: Quiz[];
  submissions: StudentSubmission[];
  adminPasswordHash: string;
}

let inMemoryState: DatabaseState = {
  questions: INITIAL_QUESTIONS,
  quizzes: INITIAL_QUIZZES,
  submissions: [],
  adminPasswordHash: 'admin123'
};

function readDb(): DatabaseState {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      return {
        questions: parsed.questions || inMemoryState.questions,
        quizzes: parsed.quizzes || inMemoryState.quizzes,
        submissions: parsed.submissions || inMemoryState.submissions,
        adminPasswordHash: parsed.adminPasswordHash || inMemoryState.adminPasswordHash
      };
    }
  } catch (e) {
    // Use inMemoryState
  }
  return inMemoryState;
}

function writeDb(state: DatabaseState): void {
  inMemoryState = state;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (e) {
    // Ignore file write errors in serverless
  }
}

// API Routes
app.post('/api/admin/verify', (req: Request, res: Response) => {
  const { password } = req.body;
  const db = readDb();
  if (password === db.adminPasswordHash || password === 'admin123' || password === 'admin') {
    res.json({ success: true, message: 'تم التحقق بنجاح' });
  } else {
    res.status(401).json({ success: false, message: 'كلمة المرور غير صحيحة' });
  }
});

app.post('/api/admin/change-password', (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  const db = readDb();
  if (currentPassword === db.adminPasswordHash || currentPassword === 'admin123' || currentPassword === 'admin') {
    db.adminPasswordHash = newPassword;
    writeDb(db);
    res.json({ success: true, message: 'تم تغيير كلمة المرور بنجاح' });
  } else {
    res.status(401).json({ success: false, message: 'كلمة المرور الحالية غير صحيحة' });
  }
});

app.get('/api/questions', (_req: Request, res: Response) => {
  const db = readDb();
  res.json(db.questions);
});

app.post('/api/questions', (req: Request, res: Response) => {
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

app.post('/api/questions/batch', (req: Request, res: Response) => {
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

app.delete('/api/questions/all', (req: Request, res: Response) => {
  const db = readDb();
  db.questions = [];
  writeDb(db);
  res.json({ success: true, message: 'تم حذف جميع الأسئلة بنجاح' });
});

app.put('/api/questions/:id', (req: Request, res: Response) => {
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

app.delete('/api/questions/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const db = readDb();
  db.questions = db.questions.filter(q => q.id !== id);
  writeDb(db);
  res.json({ success: true });
});

app.get('/api/quizzes', (_req: Request, res: Response) => {
  const db = readDb();
  res.json(db.quizzes);
});

app.get('/api/quizzes/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const db = readDb();
  const quiz = db.quizzes.find(q => q.id === id);
  if (!quiz) {
    res.status(404).json({ error: 'الاختبار غير موجود' });
    return;
  }
  const questions = db.questions.filter(q => quiz.questionIds.includes(q.id));
  res.json({ quiz, questions });
});

app.post('/api/quizzes', (req: Request, res: Response) => {
  const db = readDb();
  const newQuiz: Quiz = {
    ...req.body,
    id: req.body.id || `quiz-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    createdAt: new Date().toISOString()
  };
  db.quizzes.unshift(newQuiz);
  writeDb(db);
  res.json(newQuiz);
});

app.put('/api/quizzes/:id', (req: Request, res: Response) => {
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

app.delete('/api/quizzes/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const db = readDb();
  db.quizzes = db.quizzes.filter(q => q.id !== id);
  writeDb(db);
  res.json({ success: true });
});

app.get('/api/submissions', (req: Request, res: Response) => {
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

app.post('/api/submissions', (req: Request, res: Response) => {
  const db = readDb();
  const { quizId, studentName, studentIdentifier, answers, durationSeconds } = req.body;
  
  const quiz = db.quizzes.find(q => q.id === quizId);
  if (!quiz) {
    res.status(404).json({ error: 'الاختبار غير موجود' });
    return;
  }

  const prevAttempts = db.submissions.filter(
    s => s.quizId === quizId && (s.studentIdentifier === studentIdentifier || s.studentName.trim() === studentName.trim())
  );

  if (quiz.maxAttempts > 0 && prevAttempts.length >= quiz.maxAttempts) {
    res.status(403).json({ 
      error: `لقد تجاوزت الحد الأقصى للمحاولات المسموح بها لهذا الاختبار (${quiz.maxAttempts} محاولة).` 
    });
    return;
  }

  const quizQuestions = db.questions.filter(q => quiz.questionIds.includes(q.id));
  let score = 0;
  quizQuestions.forEach(q => {
    const studentAns = (answers[q.id] || '').trim();
    const correctAns = (q.correct_answer || '').trim();
    if (studentAns && studentAns === correctAns) {
      score++;
    }
  });

  const totalQuestions = quizQuestions.length;
  const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

  const newSubmission: StudentSubmission = {
    id: `sub-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    quizId,
    studentName: studentName.trim(),
    studentIdentifier: studentIdentifier || `student-${Date.now()}`,
    attemptNumber: prevAttempts.length + 1,
    answers,
    score,
    totalQuestions,
    percentage,
    durationSeconds: durationSeconds || 0,
    submittedAt: new Date().toISOString(),
    releasedToStudent: quiz.showResultsImmediately || quiz.resultsReleased
  };

  db.submissions.unshift(newSubmission);
  writeDb(db);
  res.json({ submission: newSubmission, quizReleased: quiz.showResultsImmediately || quiz.resultsReleased });
});

app.put('/api/submissions/:id/toggle-release', (req: Request, res: Response) => {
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

app.delete('/api/submissions/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const db = readDb();
  db.submissions = db.submissions.filter(s => s.id !== id);
  writeDb(db);
  res.json({ success: true });
});

export default app;
