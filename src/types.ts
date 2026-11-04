export type QuestionType = 
  | 'verbal_analogy' // تناظر لفظي
  | 'sentence_completion' // إكمال الجمل
  | 'contextual_error' // الخطأ السياقي
  | 'reading_comprehension' // استيعاب المقروء
  | 'quantitative' // كمي
  | 'general'; // عام

export interface Question {
  id: string;
  question_type: string;
  title: string;
  content: string;
  options: string[];
  explanation?: string;
  passage?: string;
  passage_title?: string;
  passage_category?: string;
  course_id?: string;
  created_by?: string;
  correct_answer: string;
  created_at?: string;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  password?: string; // empty means no password required
  maxAttempts: number; // 0 for unlimited, 1, 2, etc.
  showResultsImmediately: boolean; // true = show on submit, false = teacher must release
  resultsReleased: boolean; // teacher manual unlock switch
  showAnswerImmediatelyOnSelect?: boolean; // true = reveal right/wrong & explanation immediately upon choosing an option
  timeLimitMinutes: number; // 0 for no time limit
  questionIds: string[];
  randomizeOrder: boolean;
  createdAt: string;
}

export interface StudentSubmission {
  id: string;
  quizId: string;
  studentName: string;
  studentIdentifier: string; // unique browser/student ID
  attemptNumber: number;
  answers: Record<string, string>; // questionId -> selected answer string
  score: number;
  totalQuestions: number;
  percentage: number;
  durationSeconds: number;
  submittedAt: string;
  releasedToStudent: boolean;
}

export interface TeacherUser {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'teacher';
}

export interface PPTXSlide {
  id: string;
  slideNumber: number;
  title: string;
  subTitle?: string;
  contentParagraphs: string[];
  bulletPoints?: string[];
  images?: string[]; // data URLs
  tables?: string[][][]; // array of tables, each table is rows x cells
  notes?: string;
  accentColor?: string;
  layout?: 'title' | 'content' | 'split' | 'hero' | 'table';
}

export interface PPTXPresentation {
  id: string;
  title: string;
  fileName: string;
  slideCount: number;
  slides: PPTXSlide[];
  uploadedAt: string;
}
