import React, { useState, useEffect } from 'react';
import { Question, Quiz, StudentSubmission } from '../types';
import { 
  api, 
  cleanOptionText, 
  isAnswerCorrect, 
  resolveCorrectAnswerDisplay, 
  recalculateSubmissionScore 
} from '../services/api';
import { BrandLogo } from './BrandLogo';
import { ConfirmModal } from './ConfirmModal';
import { QuizBuilderStudio } from './QuizBuilderStudio';
import { OpenBoardStudio } from './OpenBoardStudio';
import { AppLoader, QuizzesSkeletonGrid, QuestionsSkeletonList } from './AppLoader';
import { 
  FileText, 
  HelpCircle, 
  Plus, 
  Upload, 
  Download, 
  Trash2, 
  Share2, 
  Copy, 
  Check, 
  Eye, 
  EyeOff, 
  Lock, 
  Users, 
  BarChart, 
  BarChart2, 
  Settings, 
  LogOut, 
  Search, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  Shuffle, 
  ExternalLink, 
  Clock, 
  Sparkles,
  BookOpen,
  ArrowRight,
  RefreshCw,
  Award,
  RotateCcw,
  Edit,
  Pencil,
  KeyRound,
  Cloud,
  FileCode,
  MonitorPlay,
  LayoutDashboard,
  Layers
} from 'lucide-react';
import { CloudSyncModal } from './CloudSyncModal';

interface AdminDashboardProps {
  onBackToPortal: () => void;
  onOpenQuizAsStudent: (quizId: string) => void;
  initialOpenBoardQuizId?: string | null;
}

function parseSmartOptions(rawOptions: any): string[] {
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

function smartParseQuestionsJson(rawText: string): any[] {
  if (!rawText || !rawText.trim()) return [];
  let cleaned = rawText.trim();
  
  // 1. Remove trailing commas before } or ]
  cleaned = cleaned.replace(/,\s*([\]}])/g, '$1');
  
  // 2. If it ends with a comma, strip trailing comma and ensure brackets match
  cleaned = cleaned.replace(/,\s*$/, '');
  if (cleaned.startsWith('[') && !cleaned.endsWith(']')) {
    cleaned += ']';
  } else if (cleaned.startsWith('{') && !cleaned.endsWith('}') && !cleaned.includes(']')) {
    cleaned += '}';
  }

  // 3. Try parsing
  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err: any) {
    if (cleaned.startsWith('{') && cleaned.endsWith('}')) {
      try {
        parsed = JSON.parse(`[${cleaned}]`);
      } catch {
        throw new Error(err.message || 'خطأ في بنية كود الـ JSON');
      }
    } else {
      throw new Error(err.message || 'خطأ في بنية كود الـ JSON');
    }
  }

  const rawList = Array.isArray(parsed) ? parsed : (parsed.questions || [parsed]);
  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw new Error('لم يتم العثور على مصفوفة أسئلة صالحة');
  }

  // 4. Flatten any passage bundles: [ { passage, questions: [...] } ]
  const flattenedList: any[] = [];
  rawList.forEach((item: any) => {
    if (item && Array.isArray(item.questions)) {
      const commonPassage = item.passage || item.text || item.reading_passage || item.content || '';
      const passageTitle = item.passage_title || item.title || '';
      const passageCategory = item.passage_category || item.category || item.classification || 'عامة';
      item.questions.forEach((subQ: any, qIdx: number) => {
        flattenedList.push({
          ...subQ,
          question_type: subQ.question_type || subQ.type || 'reading_comprehension',
          title: subQ.title || (passageTitle ? `${passageTitle} (سؤال ${qIdx + 1})` : `استيعاب المقروء (سؤال ${qIdx + 1})`),
          passage: subQ.passage || commonPassage,
          passage_title: subQ.passage_title || passageTitle,
          passage_category: subQ.passage_category || passageCategory || 'عامة'
        });
      });
    } else if (item) {
      flattenedList.push(item);
    }
  });

  // 5. Normalize every question so options and fields are 100% clean
  return flattenedList.map((item: any, idx: number) => {
    const options = parseSmartOptions(item.options || item.choices);
    return {
      id: item.id || `q-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
      question_type: item.question_type || (item.passage ? 'reading_comprehension' : 'verbal_analogy'),
      title: item.title || `سؤال ${idx + 1}`,
      content: item.content || item.question || '',
      options,
      correct_answer: item.correct_answer || item.answer || options[0] || '',
      explanation: item.explanation || item.reason || '',
      passage: item.passage || '',
      passage_title: item.passage_title || '',
      passage_category: item.passage_category || '',
      course_id: item.course_id || '',
      created_by: item.created_by || ''
    };
  });
}

export function smartParseQuizzesJson(jsonStr: string): any[] {
  let cleaned = jsonStr.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\n?/, '').replace(/\n?```$/, '').trim();
  }
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err: any) {
    if (cleaned.startsWith('{') && cleaned.endsWith('}')) {
      try {
        parsed = JSON.parse(`[${cleaned}]`);
      } catch {
        throw new Error(err.message || 'خطأ في بنية كود الـ JSON');
      }
    } else {
      throw new Error(err.message || 'خطأ في بنية كود الـ JSON');
    }
  }

  const rawList = Array.isArray(parsed) ? parsed : (parsed.quizzes || [parsed]);
  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw new Error('لم يتم العثور على مصفوفة أو كائن اختبار صالح في ملف الـ JSON');
  }

  return rawList.map((item: any, idx: number) => {
    const title = String(item.title || item.name || item.quiz_title || item.العنوان || `اختبار تجريبي جديد ${idx + 1}`).trim();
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

    const rawInline = item.questions || item.Questions || item.الأسئلة;
    let inlineQuestions: any[] = [];
    if (Array.isArray(rawInline)) {
      inlineQuestions = rawInline;
    }

    const rawIds = item.question_ids || item.questionIds || item.questions_ids || item.معرفات_الأسئلة;
    let questionIds: string[] = [];
    if (Array.isArray(rawIds)) {
      questionIds = rawIds.map((id: any) => String(id).trim()).filter(Boolean);
    }

    return {
      title,
      description,
      timeLimitMinutes,
      password,
      maxAttempts,
      showResultsImmediately,
      showAnswerImmediatelyOnSelect,
      randomizeOrder,
      inlineQuestions,
      questionIds,
      rawItem: item
    };
  });
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ 
  onBackToPortal, 
  onOpenQuizAsStudent,
  initialOpenBoardQuizId
}) => {
  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(api.isAdminLoggedIn());
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  // Active Page in Multi-Page Admin Workspace
  const [activeTab, setActiveTab] = useState<'overview' | 'quizzes' | 'questions' | 'submissions' | 'settings'>('overview');
  const [showOpenBoard, setShowOpenBoard] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('openboard') === 'true' || Boolean(params.get('boardQuiz')) || Boolean(initialOpenBoardQuizId);
    } catch {
      return Boolean(initialOpenBoardQuizId);
    }
  });
  const [openBoardQuizId, setOpenBoardQuizId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return initialOpenBoardQuizId || params.get('boardQuiz') || (params.get('openboard') === 'true' ? params.get('quiz') : null) || null;
    } catch {
      return initialOpenBoardQuizId || null;
    }
  });

  // Keep synced with incoming initialOpenBoardQuizId
  useEffect(() => {
    if (initialOpenBoardQuizId) {
      setOpenBoardQuizId(initialOpenBoardQuizId);
      setShowOpenBoard(true);
    }
  }, [initialOpenBoardQuizId]);

  const handleOpenQuizInWhiteboard = (quizId: string) => {
    setOpenBoardQuizId(quizId);
    setShowOpenBoard(true);
  };

  // Data states
  const [questions, setQuestions] = useState<Question[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('all');
  const [selectedSubmissionQuizFilter, setSelectedSubmissionQuizFilter] = useState('all');

  // Modals
  const [showAddQuestionModal, setShowAddQuestionModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showCreateQuizModal, setShowCreateQuizModal] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [showShareModal, setShowShareModal] = useState<Quiz | null>(null);
  const [viewingSubmission, setViewingSubmission] = useState<StudentSubmission | null>(null);

  // In-app Confirmation Modal State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const openConfirmModal = (opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }) => {
    setConfirmModal({
      isOpen: true,
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.confirmLabel || 'تأكيد الحذف',
      isDestructive: opts.isDestructive !== false,
      onConfirm: () => {
        opts.onConfirm();
        setConfirmModal(null);
      }
    });
  };

  // Change Password Modal State
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showCloudSyncModal, setShowCloudSyncModal] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [changePasswordError, setChangePasswordError] = useState('');
  const [changePasswordLoading, setChangePasswordLoading] = useState(false);

  // Notification Toast
  const [toastMessage, setToastMessage] = useState('');

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // Form states for manual question creation & editing
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [newQTitle, setNewQTitle] = useState('');
  const [newQType, setNewQType] = useState('verbal_analogy');
  const [newQContent, setNewQContent] = useState('');
  const [newQOptions, setNewQOptions] = useState<string[]>([
    'أ. ',
    'ب. ',
    'ج. ',
    'د. '
  ]);
  const [newQCorrectAnswer, setNewQCorrectAnswer] = useState('');
  const [newQExplanation, setNewQExplanation] = useState('');
  const [newQPassage, setNewQPassage] = useState('');

  // Form states for quiz creation & editing
  const [quizFormTitle, setQuizFormTitle] = useState('');
  const [quizFormDesc, setQuizFormDesc] = useState('');
  const [quizFormPassword, setQuizFormPassword] = useState('');
  const [quizFormMaxAttempts, setQuizFormMaxAttempts] = useState<number>(1);
  const [quizFormTimeLimit, setQuizFormTimeLimit] = useState<number>(15);
  const [quizFormShowResultsImmediately, setQuizFormShowResultsImmediately] = useState<boolean>(true);
  const [quizFormRandomizeOrder, setQuizFormRandomizeOrder] = useState<boolean>(false);
  const [quizFormSelectedQuestions, setQuizFormSelectedQuestions] = useState<string[]>([]);
  const [randomSelectCount, setRandomSelectCount] = useState<number>(5);

  // JSON upload file state (Questions)
  const [uploadJsonText, setUploadJsonText] = useState('');
  const [uploadParsedQuestions, setUploadParsedQuestions] = useState<any[]>([]);
  const [uploadError, setUploadError] = useState('');

  // JSON upload file state (Quizzes)
  const [showQuizJsonModal, setShowQuizJsonModal] = useState(false);
  const [uploadQuizJsonText, setUploadQuizJsonText] = useState('');
  const [uploadQuizParsedList, setUploadQuizParsedList] = useState<any[]>([]);
  const [uploadQuizError, setUploadQuizError] = useState('');
  const [isImportingQuizzes, setIsImportingQuizzes] = useState(false);

  // Load all data
  useEffect(() => {
    if (isAuthenticated) {
      loadAllData();
    }
  }, [isAuthenticated]);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [qs, qzs, subs] = await Promise.all([
        api.getQuestions(),
        api.getQuizzes(),
        api.getSubmissions()
      ]);
      setQuestions(qs);
      setQuizzes(qzs);
      setSubmissions(subs);
    } finally {
      setLoading(false);
    }
  };

  // Admin login handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!passwordInput) {
      setAuthError('الرجاء إدخال كلمة المرور');
      return;
    }
    const success = await api.verifyAdmin(passwordInput);
    if (success) {
      setIsAuthenticated(true);
    } else {
      setAuthError('كلمة المرور غير صحيحة (يمكنك تجربة: admin123)');
    }
  };

  const handleLogout = () => {
    api.adminLogout();
    setIsAuthenticated(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePasswordError('');
    if (!currentPasswordInput) {
      setChangePasswordError('الرجاء إدخال كلمة المرور الحالية');
      return;
    }
    if (newPasswordInput.length < 4) {
      setChangePasswordError('يجب ألا تقل كلمة المرور الجديدة عن 4 خانات');
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setChangePasswordError('كلمتا المرور غير متطابقتين');
      return;
    }

    setChangePasswordLoading(true);
    try {
      const res = await api.changeAdminPassword(currentPasswordInput, newPasswordInput);
      if (res.success) {
        triggerToast('تم تغيير كلمة مرور المعلم بنجاح! 🔐');
        setShowChangePasswordModal(false);
        setCurrentPasswordInput('');
        setNewPasswordInput('');
        setConfirmPasswordInput('');
      } else {
        setChangePasswordError(res.message);
      }
    } catch {
      setChangePasswordError('حدث خطأ أثناء تغيير كلمة المرور');
    } finally {
      setChangePasswordLoading(false);
    }
  };

  const handleOpenEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setNewQTitle(q.title || '');
    setNewQType(q.question_type || 'verbal_analogy');
    setNewQContent(q.content || '');
    setNewQOptions(q.options && q.options.length > 0 ? [...q.options] : ['أ. ', 'ب. ', 'ج. ', 'د. ']);
    setNewQCorrectAnswer(q.correct_answer || (q.options && q.options[0]) || '');
    setNewQExplanation(q.explanation || '');
    setNewQPassage(q.passage || '');
    setShowAddQuestionModal(true);
  };

  const handleOpenAddQuestion = () => {
    setEditingQuestionId(null);
    setNewQTitle('');
    setNewQType('verbal_analogy');
    setNewQContent('');
    setNewQExplanation('');
    setNewQPassage('');
    setNewQOptions(['أ. ', 'ب. ', 'ج. ', 'د. ']);
    setNewQCorrectAnswer('');
    setShowAddQuestionModal(true);
  };

  // Save manual single question (Add or Update)
  const handleSaveSingleQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQContent.trim()) {
      triggerToast('الرجاء كتابة نص السؤال');
      return;
    }
    const cleanOpts = newQOptions.map(o => o.trim()).filter(Boolean);
    if (cleanOpts.length === 0) {
      triggerToast('الرجاء كتابة خيارات السؤال');
      return;
    }
    const correctAns = newQCorrectAnswer.trim() || cleanOpts[0];

    if (editingQuestionId) {
      const updated = await api.updateQuestion(editingQuestionId, {
        title: newQTitle.trim() || 'سؤال',
        question_type: newQType,
        content: newQContent.trim(),
        options: cleanOpts,
        correct_answer: correctAns,
        explanation: newQExplanation.trim(),
        passage: newQPassage.trim()
      });
      if (updated) {
        setQuestions(prev => prev.map(q => q.id === editingQuestionId ? updated : q));
        setShowAddQuestionModal(false);
        setEditingQuestionId(null);
        triggerToast('تم حفظ تعديلات السؤال بنجاح ✨');
      }
    } else {
      const created = await api.addQuestion({
        title: newQTitle.trim() || `سؤال ${questions.length + 1}`,
        question_type: newQType,
        content: newQContent.trim(),
        options: cleanOpts,
        correct_answer: correctAns,
        explanation: newQExplanation.trim(),
        passage: newQPassage.trim()
      });

      setQuestions(prev => [created, ...prev]);
      setShowAddQuestionModal(false);
      triggerToast('تمت إضافة السؤال بنجاح ✨');
    }

    // Reset form
    setNewQTitle('');
    setNewQContent('');
    setNewQExplanation('');
    setNewQPassage('');
    setNewQOptions(['أ. ', 'ب. ', 'ج. ', 'د. ']);
    setNewQCorrectAnswer('');
    setEditingQuestionId(null);
  };

  const handleDeleteQuestion = (id: string) => {
    const q = questions.find(item => item.id === id);
    openConfirmModal({
      title: 'حذف السؤال من بنك الأسئلة',
      message: `هل أنت متأكد من رغبتك في حذف السؤال "${q?.title || q?.content || id}"؟`,
      confirmLabel: 'تأكيد الحذف',
      isDestructive: true,
      onConfirm: async () => {
        await api.deleteQuestion(id);
        setQuestions(prev => prev.filter(item => item.id !== id));
        triggerToast('تم حذف السؤال بنجاح 🗑️');
      }
    });
  };

  const handleClearAllQuestions = () => {
    if (questions.length === 0) {
      triggerToast('بنك الأسئلة فارغ بالفعل!');
      return;
    }
    openConfirmModal({
      title: '⚠️ تحذير: حذف جميع الأسئلة',
      message: `هل أنت متأكد تماماً من رغبتك في حذف جميع الأسئلة (${questions.length} سؤال) نهائياً من بنك الأسئلة؟ لا يمكن التراجع عن هذا الإجراء.`,
      confirmLabel: 'نعم، احذف جميع الأسئلة',
      isDestructive: true,
      onConfirm: async () => {
        setLoading(true);
        try {
          await api.clearAllQuestions();
          setQuestions([]);
          triggerToast('تم إفراغ وحذف جميع الأسئلة من البنك بنجاح 🗑️');
        } catch {
          triggerToast('حدث خطأ أثناء حذف الأسئلة');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  // Handle JSON file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        setUploadJsonText(text);
        const list = smartParseQuestionsJson(text);
        setUploadParsedQuestions(list);
      } catch (err: any) {
        setUploadError(`خطأ في قراءة ملف JSON: ${err.message}`);
        setUploadParsedQuestions([]);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmUpload = async () => {
    if (uploadParsedQuestions.length === 0) return;
    setLoading(true);
    try {
      const res = await api.uploadQuestionsBatch(uploadParsedQuestions);
      setQuestions(prev => [...res.added, ...prev]);
      setShowUploadModal(false);
      setUploadJsonText('');
      setUploadParsedQuestions([]);
      triggerToast(`تم استيراد ${res.count} سؤال بنجاح! 🎉`);
    } catch {
      alert('حدث خطأ أثناء رفع الأسئلة');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSampleJson = () => {
    const sample = [
      {
        question_type: "verbal_analogy",
        title: "تناظر لفظي (1)",
        content: "سراج المؤمنين : الهدى",
        options: [
          "أ. سراج البيت : الدابة المطيعة",
          "ب. سراج النهار : الشمس المضيئة",
          "ج. السراج الكاشف : شاحب الوجه",
          "د. السراج الوهاج : النجم الصغير"
        ],
        explanation: "سراج المؤمنين هو الهدى المنير لبصيرته، كما أن سراج النهار هو الشمس المضيئة.",
        passage: "",
        course_id: "144ba938-f9cd-4ad1-8f93-bc6ef2045494",
        created_by: "a849644b-e41d-40dd-bf00-cc4a0ab1de1f",
        correct_answer: "ب. سراج النهار : الشمس المضيئة"
      },
      {
        question_type: "verbal_analogy",
        title: "تناظر لفظي (2)",
        content: "طبيعة : نسيم",
        options: [
          "أ- فوح : عطر",
          "ب- شقق : سماء",
          "ج- نغم : ايقاع",
          "د. غسق : غروب"
        ],
        explanation: "النسيم جزء لطيف ومميز للطبيعة، والنغم يعتمد على الإيقاع.",
        passage: "",
        course_id: "144ba938-f9cd-4ad1-8f93-bc6ef2045494",
        created_by: "a849644b-e41d-40dd-bf00-cc4a0ab1de1f",
        correct_answer: "ج- نغم : ايقاع"
      }
    ];

    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'نموذج_أسئلة_قدراتك.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  // =========================================================
  // QUIZ JSON IMPORT HANDLERS
  // =========================================================
  const getSampleQuizJson = () => {
    return JSON.stringify([
      {
        "title": "اختبار القدرات التجريبي الشامل (النموذج الذهبي)",
        "description": "اختبار تدريبي يشمل التناظر اللفظي، إكمال الجمل، الخطأ السياقي، استيعاب المقروء، ومسائل كمية مع الشروحات.",
        "time_limit_minutes": 25,
        "password": "",
        "max_attempts": 2,
        "show_results_immediately": true,
        "show_answer_immediately_on_select": false,
        "randomize_order": false,
        "questions": [
          {
            "question_type": "verbal_analogy",
            "title": "تناظر لفظي: شمس : ضياء",
            "content": "شمس : ضياء",
            "options": ["أ. نار : دفء", "ب. قمر : ليل", "ج. سحاب : مطر", "د. عين : بصر"],
            "correct_answer": "نار : دفء",
            "explanation": "العلاقة مصدرية؛ فالشمس مصدر الضياء كما أن النار مصدر الدفء."
          },
          {
            "question_type": "sentence_completion",
            "title": "إكمال الجمل: حسن الخلق",
            "content": "حُسن الخلق يذيب .......... كما تذيب الشمس ..........",
            "options": ["أ. الخطايا - الجليد", "ب. القلوب - الحديد", "ج. النفوس - الصخور", "د. الصداقة - الثلج"],
            "correct_answer": "الخطايا - الجليد",
            "explanation": "المعنى الصحيح هو أن حسن الخلق يمحو الخطايا كما تذيب الشمس الجليد."
          },
          {
            "question_type": "contextual_error",
            "title": "خطأ سياقي: الصفح",
            "content": "من علامات الذكاء أن تغفر لمن أساء إليك متعمداً لتشجيعه على التكرار.",
            "options": ["أ. علامات", "ب. الذكاء", "ج. أساء", "د. لتشجيعه"],
            "correct_answer": "لتشجيعه",
            "explanation": "الكلمة الخاطئة هي 'لتشجيعه'، والصواب: 'لردعه' أو 'لتأليفه'."
          },
          {
            "passage_title": "قطعة بلوتو والمجموعة الشمسية",
            "passage_category": "علمية",
            "passage": "في عام 1930 اكتشف الفلكي الأمريكي كلايد تومبو كوكب بلوتو، وظل يُعتبر الكوكب التاسع لنحو 76 عاماً، حتى قرر الاتحاد الفلكي الدولي عام 2006 إعادة تصنيفه ككوكب قزم.",
            "questions": [
              {
                "question_type": "reading_comprehension",
                "content": "في أي عام تم تغيير التصنيف الرسمي لكوكب بلوتو؟",
                "options": ["أ. عام 1930", "ب. عام 2006", "ج. عام 1976", "د. عام 2015"],
                "correct_answer": "عام 2006",
                "explanation": "ذكر النص أن الاتحاد الفلكي قرر إعادة تصنيفه في عام 2006 ككوكب قزم."
              }
            ]
          },
          {
            "question_type": "quantitative",
            "title": "كمي: مسألة الأعمار",
            "content": "إذا كان عمر فهد ثلاثة أضعاف عمر ابنه، ومجموع عمريهما 48 سنة، فكم عمر الابن؟",
            "options": ["أ. 10 سنوات", "ب. 12 سنة", "ج. 14 سنة", "د. 16 سنة"],
            "correct_answer": "12 سنة",
            "explanation": "س + 3س = 48 => 4س = 48 => س = 12 سنة."
          }
        ]
      }
    ], null, 2);
  };

  const handleQuizFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadQuizError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        setUploadQuizJsonText(text);
        const list = smartParseQuizzesJson(text);
        setUploadQuizParsedList(list);
      } catch (err: any) {
        setUploadQuizError(`خطأ في قراءة ملف JSON: ${err.message}`);
        setUploadQuizParsedList([]);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmQuizUpload = async () => {
    if (uploadQuizParsedList.length === 0) return;
    setIsImportingQuizzes(true);
    setUploadQuizError('');
    try {
      let parsedPayload: any;
      try {
        let cleaned = uploadQuizJsonText.trim();
        if (cleaned.startsWith('```')) {
          cleaned = cleaned.replace(/^```[a-zA-Z]*\n?/, '').replace(/\n?```$/, '').trim();
        }
        cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');
        parsedPayload = JSON.parse(cleaned);
      } catch {
        parsedPayload = uploadQuizParsedList.map(q => q.rawItem || q);
      }

      const res = await api.uploadQuizzesBatch(parsedPayload);
      if (res.addedQuestions && res.addedQuestions.length > 0) {
        setQuestions(prev => [...res.addedQuestions, ...prev]);
      }
      if (res.quizzes && res.quizzes.length > 0) {
        setQuizzes(prev => [...res.quizzes, ...prev]);
      }

      setShowQuizJsonModal(false);
      setUploadQuizJsonText('');
      setUploadQuizParsedList([]);
      triggerToast(`تم استيراد ${res.count} اختبار(ات) و ${res.addedQuestions.length} سؤال بنجاح! 🚀`);
    } catch (err: any) {
      setUploadQuizError(`حدث خطأ أثناء حفظ الاختبارات: ${err.message || 'خطأ غير متوقع'}`);
    } finally {
      setIsImportingQuizzes(false);
    }
  };

  const handleDownloadSampleQuizJson = () => {
    const sample = getSampleQuizJson();
    const blob = new Blob([sample], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'نموذج_اختبار_شامل_قدراتك.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  // =========================================================
  // QUIZZES HANDLERS (CREATE & EDIT & VIEW RESULTS)
  // =========================================================
  const handleOpenCreateQuiz = () => {
    setEditingQuiz(null);
    setShowCreateQuizModal(true);
  };

  const handleOpenEditQuiz = (quiz: Quiz) => {
    setEditingQuiz(quiz);
    setShowCreateQuizModal(true);
  };

  const handleSaveStudioQuiz = async (quizData: {
    title: string;
    description: string;
    password?: string;
    maxAttempts: number;
    timeLimitMinutes: number;
    showResultsImmediately: boolean;
    showAnswerImmediatelyOnSelect?: boolean;
    randomizeOrder: boolean;
    questionIds: string[];
  }) => {
    if (editingQuiz) {
      // Update existing
      const updated = await api.updateQuiz(editingQuiz.id, quizData);
      if (updated) {
        setQuizzes(prev => prev.map(q => q.id === editingQuiz.id ? updated : q));
        setShowCreateQuizModal(false);
        setEditingQuiz(null);
        triggerToast('تم حفظ تعديلات الاختبار بنجاح ✅');
      }
    } else {
      // Create new
      const created = await api.createQuiz({
        ...quizData,
        resultsReleased: quizData.showResultsImmediately
      });
      setQuizzes(prev => [created, ...prev]);
      setShowCreateQuizModal(false);
      triggerToast('تم إنشاء الاختبار ونشره بنجاح 🚀');
    }
  };

  const handleStudioUpdateQuestion = async (qId: string, updates: Partial<Question>): Promise<Question | null> => {
    const updated = await api.updateQuestion(qId, updates);
    if (updated) {
      setQuestions(prev => prev.map(q => q.id === qId ? updated : q));
    }
    return updated;
  };

  const handleStudioAddQuestion = async (newQ: Omit<Question, 'id'>): Promise<Question> => {
    const created = await api.addQuestion(newQ);
    setQuestions(prev => [created, ...prev]);
    return created;
  };

  const handleStudioDeleteQuestion = async (qId: string): Promise<void> => {
    await api.deleteQuestion(qId);
    setQuestions(prev => prev.filter(q => q.id !== qId));
  };

  const handleViewQuizResults = (quizId: string) => {
    setSelectedSubmissionQuizFilter(quizId);
    setActiveTab('submissions');
    const q = quizzes.find(qz => qz.id === quizId);
    triggerToast(`عرض نتائج: ${q?.title || ''}`);
  };

  const handleToggleQuizResults = async (quiz: Quiz) => {
    const updated = await api.updateQuiz(quiz.id, {
      resultsReleased: !quiz.resultsReleased
    });
    if (updated) {
      setQuizzes(prev => prev.map(q => q.id === quiz.id ? updated : q));
      triggerToast(
        updated.resultsReleased
          ? 'تم تفعيل إظهار النتائج للطلاب الآن ✅'
          : 'تم حجب النتائج عن الطلاب مؤقتاً 🔒'
      );
    }
  };

  const handleDeleteQuiz = (id: string) => {
    const q = quizzes.find(item => item.id === id);
    openConfirmModal({
      title: 'حذف الاختبار نهائياً',
      message: `هل أنت متأكد من رغبتك في حذف اختبار "${q?.title || id}"؟ سيتم حذف الاختبار وسيبقى بنك الأسئلة محفوظاً كما هو.`,
      confirmLabel: 'تأكيد الحذف',
      isDestructive: true,
      onConfirm: async () => {
        await api.deleteQuiz(id);
        setQuizzes(prev => prev.filter(item => item.id !== id));
        triggerToast('تم حذف الاختبار بنجاح 🗑️');
      }
    });
  };

  // Submissions Handlers
  const handleToggleSubmissionRelease = async (subId: string) => {
    const updated = await api.toggleSubmissionRelease(subId);
    if (updated) {
      setSubmissions(prev => prev.map(s => s.id === subId ? updated : s));
      triggerToast('تم تحديث حالة إظهار النتيجة للطالب');
    }
  };

  const handleDeleteSubmission = (subId: string) => {
    const sub = submissions.find(s => s.id === subId);
    openConfirmModal({
      title: 'حذف محاولة الطالب',
      message: `هل تريد حذف محاولة الطالب "${sub?.studentName}"؟ سيمكنه ذلك من أداء الاختبار مجدداً.`,
      confirmLabel: 'حذف المحاولة',
      isDestructive: true,
      onConfirm: async () => {
        await api.deleteSubmission(subId);
        setSubmissions(prev => prev.filter(s => s.id !== subId));
        if (viewingSubmission?.id === subId) setViewingSubmission(null);
        triggerToast('تم حذف المحاولة بنجاح');
      }
    });
  };

  const handleExportCsv = () => {
    if (submissions.length === 0) {
      alert('لا توجد نتائج للتصدير');
      return;
    }
    const headers = ['اسم الطالب', 'اسم الاختبار', 'الدرجة', 'الإجمالي', 'النسبة المئوية %', 'رقم المحاولة', 'الوقت المستغرق (ثواني)', 'تاريخ التسليم'];
    const rows = submissions.map(s => {
      const q = quizzes.find(qz => qz.id === s.quizId);
      const quizQuestions = questions.filter(item => q?.questionIds.includes(item.id));
      const verified = recalculateSubmissionScore(s, quizQuestions);
      return [
        `"${s.studentName}"`,
        `"${q?.title || s.quizId}"`,
        verified.score,
        verified.totalQuestions,
        `${verified.percentage}%`,
        s.attemptNumber,
        s.durationSeconds,
        `"${new Date(s.submittedAt).toLocaleString('ar-SA')}"`
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `نتائج_الطلاب_قدراتك_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Filtered lists
  const filteredQuestions = questions.filter(q => {
    const matchesSearch = q.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          q.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = selectedTypeFilter === 'all' || q.question_type === selectedTypeFilter;
    return matchesSearch && matchesType;
  });

  const filteredSubmissions = submissions.filter(s => {
    const matchesQuiz = selectedSubmissionQuizFilter === 'all' || s.quizId === selectedSubmissionQuizFilter;
    const matchesSearch = s.studentName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesQuiz && matchesSearch;
  });

  // Summary stats with verified percentage
  const totalSubmissions = submissions.length;
  const verifiedPercentages = submissions.map(s => {
    const q = quizzes.find(qz => qz.id === s.quizId);
    const quizQuestions = questions.filter(item => q?.questionIds.includes(item.id));
    return recalculateSubmissionScore(s, quizQuestions).percentage;
  });
  const avgScore = totalSubmissions > 0 
    ? Math.round(verifiedPercentages.reduce((acc, cur) => acc + cur, 0) / totalSubmissions) 
    : 0;
  const passCount = verifiedPercentages.filter(pct => pct >= 60).length;
  const passRate = totalSubmissions > 0 ? Math.round((passCount / totalSubmissions) * 100) : 0;

  // ==============================================================
  // LOGIN SCREEN
  // ==============================================================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#1777c5] flex flex-col items-center justify-center p-4">
        {/* Brand */}
        <div className="mb-6">
          <BrandLogo size="lg" showSubtitle />
        </div>

        <div className="w-full max-w-md bg-white rounded-3xl p-8 border-4 border-yellow-400 shadow-2xl">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-blue-100 text-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-black text-slate-900 font-['Cairo',sans-serif]">
              لوحة تحكم المعلم / الإدارة
            </h2>
            <p className="text-slate-500 text-xs mt-1">
              تسجيل الدخول لإدارة بنك الأسئلة والاختبارات ومتابعة النتائج
            </p>
          </div>

          {authError && (
            <div className="p-3 mb-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                كلمة مرور المعلم
              </label>
              <input
                type="password"
                value={passwordInput}
                onChange={e => setPasswordInput(e.target.value)}
                placeholder="أدخل كلمة المرور (الافتراضية: admin123)"
                className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-blue-600 transition font-semibold"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl transition shadow-lg cursor-pointer font-['Cairo',sans-serif]"
            >
              تسجيل الدخول
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200 text-center">
            <button
              onClick={onBackToPortal}
              className="text-xs text-blue-700 hover:text-blue-900 font-bold"
            >
              العودة إلى بوابة الطلاب
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==============================================================
  // MULTI-PAGE ADMIN WORKSPACE (SIDEBAR + INDEPENDENT PAGES)
  // ==============================================================
  const pageTitleMap: Record<typeof activeTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'الرئيسية ومركز التحكم السريع',
      subtitle: 'نظرة عامة شاملة، تشغيل السبورة التفاعلية OpenBoard، وإدارة الاختبارات'
    },
    quizzes: {
      title: 'صفحة إدارة الاختبارات والروابط',
      subtitle: 'إنشاء الاختبارات، استيراد JSON، فتح الاختبار في السبورة التفاعلية، ومشاركة الروابط'
    },
    questions: {
      title: 'صفحة بنك الأسئلة والقطع الاستيعابية',
      subtitle: 'إدارة الأسئلة المصنفة، قطع استيعاب المقروء، والرفع الجماعي عبر JSON'
    },
    submissions: {
      title: 'صفحة سجل نتائج الطلاب والتقارير',
      subtitle: 'متابعة تسليمات الطلاب، كشف الإجابات النموذجية، وتصدير ملفات الدرجات'
    },
    settings: {
      title: 'صفحة الإعدادات والربط السحابي',
      subtitle: 'إدارة أمان حساب المعلم، مزامنة قاعدة البيانات السحابية، وأدوات النظام'
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#f4f8fc] text-slate-800 flex flex-col lg:flex-row select-none font-['Cairo',sans-serif]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 transform -translate-x-1/2 z-50 bg-amber-400 text-slate-950 font-black px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-2 animate-bounce border-2 border-slate-900">
          <Sparkles className="w-5 h-5 text-slate-950" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ==================================================== */}
      {/* RIGHT SIDEBAR NAVIGATION (DEDICATED MULTI-PAGE MENU) */}
      {/* ==================================================== */}
      <aside className="w-full lg:w-72 bg-[#1777c5] text-white flex flex-col justify-between lg:min-h-screen lg:sticky lg:top-0 z-40 shadow-xl shrink-0">
        <div>
          {/* Brand Header */}
          <div className="p-5 border-b border-white/15 flex items-center justify-between">
            <BrandLogo size="sm" showSubtitle />
            <button
              onClick={handleLogout}
              title="تسجيل الخروج"
              className="lg:hidden p-2 bg-white/15 hover:bg-rose-500 text-white rounded-xl transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Dedicated OpenBoard Studio Quick Launch Button */}
          <div className="p-4 border-b border-white/15">
            <button
              type="button"
              onClick={() => {
                setOpenBoardQuizId(quizzes[0]?.id || null);
                setShowOpenBoard(true);
              }}
              className="w-full py-3.5 px-4 bg-gradient-to-l from-amber-400 via-amber-300 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 rounded-2xl font-black text-xs sm:text-sm shadow-lg flex items-center justify-between gap-2 cursor-pointer transition group"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-950/10 flex items-center justify-center">
                  <MonitorPlay className="w-5 h-5 text-slate-950" />
                </div>
                <div className="text-right">
                  <span className="block leading-tight font-black">السبورة التفاعلية</span>
                  <span className="text-[10px] font-bold text-slate-800 block">
                    OpenBoard Studio
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>

          {/* Multi-Page Navigation Links */}
          <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
            {[
              {
                id: 'overview',
                label: 'الرئيسية والملخص',
                icon: LayoutDashboard,
                badge: null
              },
              {
                id: 'quizzes',
                label: 'صفحة الاختبارات',
                icon: BookOpen,
                badge: quizzes.length
              },
              {
                id: 'questions',
                label: 'صفحة بنك الأسئلة',
                icon: HelpCircle,
                badge: questions.length
              },
              {
                id: 'submissions',
                label: 'صفحة نتائج الطلاب',
                icon: Users,
                badge: submissions.length
              },
              {
                id: 'settings',
                label: 'الإعدادات والسحابة',
                icon: Settings,
                badge: null
              }
            ].map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as typeof activeTab)}
                  className={`px-4 py-3 rounded-2xl text-xs sm:text-sm font-black transition flex items-center justify-between gap-3 cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-white text-[#1777c5] shadow-md'
                      : 'text-white/90 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-[#1777c5]' : 'text-amber-300'}`} />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </div>
                  {item.badge !== null && (
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-lg font-bold tabular-nums ${
                        isActive
                          ? 'bg-blue-50 text-[#1777c5]'
                          : 'bg-white/15 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Footer Actions */}
        <div className="hidden lg:flex flex-col gap-2 p-4 border-t border-white/15 bg-black/10">
          <button
            onClick={onBackToPortal}
            className="w-full py-2.5 px-3.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
            <span>الانتقال لبوابة الطالب</span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full py-2.5 px-3.5 bg-rose-500/20 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* ==================================================== */}
      {/* MAIN PAGE VIEWPORT                                   */}
      {/* ==================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Page Header Bar */}
        <header className="bg-white border-b border-slate-200 px-5 sm:px-8 py-4 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-2xs">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#1777c5] mb-0.5">
              <span>لوحة المعلم</span>
              <span>/</span>
              <span>{pageTitleMap[activeTab].title}</span>
            </div>
            <h1 className="text-lg sm:text-2xl font-black text-slate-900">
              {pageTitleMap[activeTab].title}
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block">
              {pageTitleMap[activeTab].subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOpenBoardQuizId(quizzes[0]?.id || null);
                setShowOpenBoard(true);
              }}
              className="px-4 py-2 bg-gradient-to-l from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 font-black rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer shadow-sm"
              title="فتح السبورة التفاعلية الذكية (OpenBoard)"
            >
              <MonitorPlay className="w-4 h-4 text-slate-950" />
              <span>السبورة الذكية (OpenBoard)</span>
            </button>

            <button
              type="button"
              onClick={loadAllData}
              disabled={loading}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              title="تحديث وتحميل الاختبارات والأسئلة"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#1777c5]' : ''}`} />
              <span className="hidden sm:inline">{loading ? 'جارٍ التحميل...' : 'تحديث البيانات'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCloudSyncModal(true)}
              className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-[#1777c5] border border-blue-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">الربط السحابي</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8">
          {/* Global Initial Loader if everything is loading for the first time */}
          {loading && quizzes.length === 0 && questions.length === 0 ? (
            <AppLoader
              title="جارٍ تحميل الاختبارات وبنك الأسئلة..."
              subtitle="يتم الآن جلب الاختبارات، قطع استيعاب المقروء، وسجلات الطلاب"
            />
          ) : (
            <>
              {/* ==================================================== */}
              {/* PAGE 0: OVERVIEW HUB                                 */}
              {/* ==================================================== */}
              {activeTab === 'overview' && (
                <div className="space-y-8">
                  {/* Hero Banner for OpenBoard Smartboard */}
                  <div className="bg-gradient-to-l from-[#1777c5] via-[#1361a2] to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 border border-blue-400/30">
                    <div className="space-y-2 max-w-2xl">
                      <div className="inline-flex items-center gap-2 bg-amber-400 text-slate-950 px-3 py-1 rounded-xl text-xs font-black">
                        <MonitorPlay className="w-4 h-4" />
                        <span>ميزة العرض والشرح التفاعلي — OpenBoard</span>
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-black leading-snug">
                        افتح أي اختبار على السبورة التفاعلية الذكية واشرح لطلابك بتنظيم احترافي
                      </h2>
                      <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                        تصميم مطابق لهوية &quot;قدراتك&quot;، حيث تظهر قطعة الاستيعاب في الجهة اليمنى والسؤال والخيارات في الجهة اليسرى، مع كامل أدوات القلم، التظليل، الليزر، الأسهم، المسطرة، وإظهار الحل النموذجي.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenBoardQuizId(quizzes[0]?.id || null);
                          setShowOpenBoard(true);
                        }}
                        className="px-6 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-2xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer transition"
                      >
                        <MonitorPlay className="w-5 h-5" />
                        <span>تشغيل السبورة التفاعلية (OpenBoard)</span>
                      </button>
                    </div>
                  </div>

                  {/* KPI Summary Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div
                      onClick={() => setActiveTab('quizzes')}
                      className="bg-white border border-slate-200 hover:border-blue-400 rounded-3xl p-5 shadow-2xs cursor-pointer transition group"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-slate-500">إجمالي الاختبارات</span>
                        <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1777c5] flex items-center justify-center">
                          <BookOpen className="w-4 h-4" />
                        </div>
                      </div>
                      <span className="text-3xl font-black text-slate-900 tabular-nums">{quizzes.length}</span>
                      <span className="block text-[11px] font-bold text-[#1777c5] mt-2 group-hover:underline">
                        فتح صفحة الاختبارات ←
                      </span>
                    </div>

                    <div
                      onClick={() => setActiveTab('questions')}
                      className="bg-white border border-slate-200 hover:border-amber-400 rounded-3xl p-5 shadow-2xs cursor-pointer transition group"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-slate-500">أسئلة البنك والقطع</span>
                        <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                          <HelpCircle className="w-4 h-4" />
                        </div>
                      </div>
                      <span className="text-3xl font-black text-slate-900 tabular-nums">{questions.length}</span>
                      <span className="block text-[11px] font-bold text-amber-700 mt-2 group-hover:underline">
                        فتح بنك الأسئلة ←
                      </span>
                    </div>

                    <div
                      onClick={() => setActiveTab('submissions')}
                      className="bg-white border border-slate-200 hover:border-emerald-400 rounded-3xl p-5 shadow-2xs cursor-pointer transition group"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-slate-500">تسليمات الطلاب</span>
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                          <Users className="w-4 h-4" />
                        </div>
                      </div>
                      <span className="text-3xl font-black text-slate-900 tabular-nums">{totalSubmissions}</span>
                      <span className="block text-[11px] font-bold text-emerald-700 mt-2 group-hover:underline">
                        استعراض النتائج ←
                      </span>
                    </div>

                    <div
                      onClick={() => setActiveTab('submissions')}
                      className="bg-white border border-slate-200 hover:border-purple-400 rounded-3xl p-5 shadow-2xs cursor-pointer transition group"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold text-slate-500">متوسط الدرجات العام</span>
                        <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                          <Award className="w-4 h-4" />
                        </div>
                      </div>
                      <span className="text-3xl font-black text-amber-600 tabular-nums">%{avgScore}</span>
                      <span className="block text-[11px] font-bold text-purple-700 mt-2 group-hover:underline">
                        نسبة النجاح %{passRate}
                      </span>
                    </div>
                  </div>

                  {/* Quick Quizzes List for Direct OpenBoard Launch */}
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h3 className="text-lg font-black text-slate-900">
                          الاختبارات الجاهزة للعرض على السبورة (OpenBoard)
                        </h3>
                        <p className="text-xs text-slate-500">
                          اختر أي اختبار لفتحه فوراً في السبورة التفاعلية أو لتعديله
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('quizzes')}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold cursor-pointer transition"
                      >
                        عرض وإدارة كل الاختبارات ({quizzes.length})
                      </button>
                    </div>

                    {loading ? (
                      <QuizzesSkeletonGrid count={2} />
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {quizzes.slice(0, 6).map(quiz => (
                          <div
                            key={quiz.id}
                            className="p-4 rounded-2xl border border-slate-200 hover:border-blue-400 bg-slate-50/60 flex flex-col justify-between gap-4 transition"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span className="text-xs font-bold text-[#1777c5]">
                                  {quiz.questionIds.length} سؤال
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {quiz.timeLimitMinutes > 0 ? `${quiz.timeLimitMinutes} دقيقة` : 'وقت مفتوح'}
                                </span>
                              </div>
                              <h4 className="font-black text-slate-900 text-sm">{quiz.title}</h4>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenQuizInWhiteboard(quiz.id)}
                                className="flex-1 py-2 px-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer transition shadow-2xs"
                              >
                                <MonitorPlay className="w-3.5 h-3.5" />
                                <span>فتح الاختبار في السبورة فوري</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditQuiz(quiz)}
                                className="p-2 bg-white hover:bg-blue-50 text-blue-700 border border-slate-200 rounded-xl cursor-pointer transition"
                                title="تعديل الاختبار"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ==================================================== */}
              {/* PAGE 1: QUIZZES MANAGEMENT                           */}
              {/* ==================================================== */}
              {activeTab === 'quizzes' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs">
                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        قائمة الاختبارات المنشورة ({quizzes.length})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        يمكنك فتح أي اختبار في شاشة الشرح التفاعلية OpenBoard أو مشاركته مع الطلاب
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setUploadQuizJsonText('');
                          setUploadQuizParsedList([]);
                          setUploadQuizError('');
                          setShowQuizJsonModal(true);
                        }}
                        className="px-4 py-2.5 bg-white hover:bg-blue-50 text-[#1777c5] font-black rounded-xl text-xs sm:text-sm border-2 border-blue-200 hover:border-blue-300 transition flex items-center gap-2 shadow-xs cursor-pointer"
                      >
                        <FileCode className="w-4 h-4 text-[#1777c5]" />
                        <span>إضافة اختبار عبر JSON</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenCreateQuiz}
                        className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs sm:text-sm transition flex items-center gap-2 shadow-md cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إنشاء اختبار جديد</span>
                      </button>
                    </div>
                  </div>

                  {loading ? (
                    <QuizzesSkeletonGrid count={4} />
                  ) : quizzes.length === 0 ? (
                    <div className="bg-white border-2 border-slate-200 rounded-3xl p-12 text-center shadow-sm">
                      <BookOpen className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                      <h3 className="text-lg font-bold text-slate-800 mb-1">لا توجد اختبارات مضافة حالياً</h3>
                      <p className="text-xs text-slate-500 mb-5">ابدأ بإنشاء اختبار وتحديد الأسئلة أو قم باستيراد اختبار جاهز بصيغة JSON</p>
                      <div className="flex items-center justify-center gap-3 flex-wrap">
                        <button
                          onClick={handleOpenCreateQuiz}
                          className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs cursor-pointer shadow-sm"
                        >
                          إنشاء اختبارك الأول
                        </button>
                        <button
                          onClick={() => {
                            setUploadQuizJsonText('');
                            setUploadQuizParsedList([]);
                            setUploadQuizError('');
                            setShowQuizJsonModal(true);
                          }}
                          className="px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-[#1777c5] border border-blue-200 font-bold rounded-xl text-xs cursor-pointer shadow-sm flex items-center gap-1.5"
                        >
                          <FileCode className="w-4 h-4" />
                          <span>إضافة اختبار عبر JSON</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {quizzes.map(quiz => {
                        const quizSubmissions = submissions.filter(s => s.quizId === quiz.id);
                        const isResultsVisible = quiz.resultsReleased || quiz.showResultsImmediately;

                        return (
                          <div
                            key={quiz.id}
                            className="bg-white border-2 border-slate-200 hover:border-blue-500 rounded-3xl p-6 transition flex flex-col justify-between shadow-sm hover:shadow-md relative overflow-hidden group"
                          >
                            <div className="space-y-4">
                              {/* Status line */}
                              <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
                                <span className="text-[#1777c5] font-black">
                                  {quiz.questionIds.length} أسئلة
                                </span>
                                <div className="flex items-center gap-2">
                                  {quiz.showAnswerImmediatelyOnSelect && (
                                    <span className="text-emerald-700">تدريب فوري</span>
                                  )}
                                  {quiz.password && (
                                    <span className="text-amber-700 flex items-center gap-0.5">
                                      <Lock className="w-3 h-3" /> محمي
                                    </span>
                                  )}
                                  <span>·</span>
                                  <span>{quiz.maxAttempts > 0 ? `${quiz.maxAttempts} محاولات` : 'مفتوح'}</span>
                                </div>
                              </div>

                              {/* Title & Desc (Clickable to open in whiteboard directly) */}
                              <div
                                onClick={() => handleOpenQuizInWhiteboard(quiz.id)}
                                className="cursor-pointer group/title"
                                title="انقر لفتح هذا الاختبار فوراً في السبورة التفاعلية"
                              >
                                <h3 className="text-lg font-black text-slate-900 group-hover/title:text-blue-700 transition flex items-center justify-between">
                                  <span>{quiz.title}</span>
                                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">فتح في السبورة</span>
                                </h3>
                                {quiz.description && (
                                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                                    {quiz.description}
                                  </p>
                                )}
                              </div>

                              {/* Primary OpenBoard Launch Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenQuizInWhiteboard(quiz.id)}
                                className="w-full py-3 px-4 bg-gradient-to-l from-amber-400 via-yellow-300 to-amber-400 hover:from-amber-300 hover:to-yellow-200 text-slate-950 font-black rounded-2xl text-sm transition flex items-center justify-center gap-2.5 cursor-pointer shadow-md hover:shadow-lg transform hover:-translate-y-0.5 active:translate-y-0"
                              >
                                <MonitorPlay className="w-5 h-5 text-slate-950" />
                                <span>فتح الاختبار في السبورة فوراً (OpenBoard)</span>
                              </button>

                              {/* Edit & View Results */}
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  onClick={() => handleOpenEditQuiz(quiz)}
                                  className="w-full py-2 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-blue-600" />
                                  <span>تعديل الاختبار</span>
                                </button>

                                <button
                                  onClick={() => handleViewQuizResults(quiz.id)}
                                  className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <BarChart2 className="w-3.5 h-3.5 text-slate-700" />
                                  <span>النتائج ({quizSubmissions.length})</span>
                                </button>
                              </div>

                              {/* Results Visibility Toggle */}
                              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex items-center justify-between">
                                <div className="text-right">
                                  <span className="block text-xs font-bold text-slate-800">إظهار النتائج للطلاب:</span>
                                  <span className={`text-[11px] font-bold ${isResultsVisible ? 'text-emerald-700' : 'text-amber-700'}`}>
                                    {isResultsVisible ? 'النتائج معلنة للطلاب' : 'النتائج محجوبة مؤقتاً'}
                                  </span>
                                </div>

                                <button
                                  onClick={() => handleToggleQuizResults(quiz)}
                                  className={`p-2 rounded-xl transition cursor-pointer ${
                                    isResultsVisible
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                  }`}
                                >
                                  {isResultsVisible ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                                </button>
                              </div>
                            </div>

                            {/* Card Bottom Actions */}
                            <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                              <button
                                onClick={() => setShowShareModal(quiz)}
                                className="flex-1 py-2 bg-[#1777c5] hover:bg-[#1361a2] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>مشاركة الرابط</span>
                              </button>

                              <button
                                onClick={() => onOpenQuizAsStudent(quiz.id)}
                                className="p-2 bg-slate-100 hover:bg-blue-50 text-blue-700 rounded-xl transition border border-slate-200 cursor-pointer"
                                title="تجربة الاختبار كطالب"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleDeleteQuiz(quiz.id)}
                                className="p-2 bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-xl transition border border-slate-200 cursor-pointer"
                                title="حذف الاختبار"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ==================================================== */}
              {/* PAGE 2: QUESTIONS BANK                               */}
              {/* ==================================================== */}
              {activeTab === 'questions' && (
                <div className="space-y-6">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs">
                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        إدارة بنك الأسئلة والقطع ({questions.length})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        ارفع ملفات JSON بصيغة الأسئلة أو أضف يدوياً مع التصنيفات والشروحات
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setShowUploadModal(true)}
                        className="px-4 py-2.5 bg-[#1777c5] hover:bg-[#1361a2] text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center gap-2 shadow-sm cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>رفع ملف JSON</span>
                      </button>

                      <button
                        onClick={handleDownloadSampleJson}
                        className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border-2 border-slate-200 font-bold rounded-xl text-xs sm:text-sm transition flex items-center gap-2 shadow-sm cursor-pointer"
                      >
                        <Download className="w-4 h-4 text-blue-600" />
                        <span>تحميل نموذج JSON</span>
                      </button>

                      <button
                        onClick={handleOpenAddQuestion}
                        className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs sm:text-sm transition flex items-center gap-2 shadow-md cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>إضافة سؤال يدوي</span>
                      </button>

                      {questions.length > 0 && (
                        <button
                          onClick={handleClearAllQuestions}
                          className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold rounded-xl text-xs sm:text-sm transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 text-rose-600" />
                          <span>حذف الكل ({questions.length})</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Search & Filter Bar */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row gap-3 items-center justify-between shadow-2xs">
                    <div className="relative w-full sm:w-80">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder="ابحث في نص السؤال أو العنوان..."
                        className="w-full px-4 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-600 font-medium"
                      />
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <span className="text-xs font-bold text-slate-600">التصنيف:</span>
                      <select
                        value={selectedTypeFilter}
                        onChange={e => setSelectedTypeFilter(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-bold focus:outline-none focus:border-blue-600"
                      >
                        <option value="all">جميع الأسئلة ({questions.length})</option>
                        <option value="verbal_analogy">تناظر لفظي</option>
                        <option value="sentence_completion">إكمال الجمل</option>
                        <option value="contextual_error">الخطأ السياقي</option>
                        <option value="reading_comprehension">استيعاب المقروء</option>
                        <option value="quantitative">كمي وحساب</option>
                      </select>
                    </div>
                  </div>

                  {/* Questions List or Skeleton */}
                  {loading ? (
                    <QuestionsSkeletonList count={5} />
                  ) : (
                    <div className="space-y-4">
                      {filteredQuestions.map((q, idx) => (
                        <div
                          key={q.id}
                          className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 transition space-y-3 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 text-xs font-black flex items-center justify-center border border-blue-200 tabular-nums">
                                {idx + 1}
                              </span>
                              <span className="text-xs font-bold text-blue-800">
                                {q.question_type === 'verbal_analogy' ? 'تناظر لفظي' :
                                 q.question_type === 'sentence_completion' ? 'إكمال الجمل' :
                                 q.question_type === 'contextual_error' ? 'الخطأ السياقي' :
                                 q.question_type === 'reading_comprehension' ? 'استيعاب المقروء' :
                                 q.question_type === 'quantitative' ? 'كمي' : q.question_type}
                              </span>
                              <span className="text-slate-300">·</span>
                              <h3 className="font-bold text-slate-900 text-sm">{q.title}</h3>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleOpenEditQuestion(q)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                title="تعديل السؤال"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleDeleteQuestion(q.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                title="حذف السؤال"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <p className="text-base font-bold text-slate-900 pr-11 leading-relaxed">
                            {q.content}
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pr-11 pt-1">
                            {q.options.map((opt, optI) => {
                              const isCorrect = isAnswerCorrect(opt, q.correct_answer, q.options);
                              const cleanText = cleanOptionText(opt);
                              const letters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                              const letter = letters[optI] || `${optI + 1}`;

                              return (
                                <div
                                  key={optI}
                                  className={`p-2.5 rounded-xl text-xs font-bold border ${
                                    isCorrect
                                      ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                      : 'bg-slate-50 border-slate-200 text-slate-700'
                                  }`}
                                >
                                  <span className="text-slate-400 ml-1.5">{letter}.</span>
                                  <span>{cleanText}</span>
                                  {isCorrect && <span className="text-emerald-600 mr-1">✓</span>}
                                </div>
                              );
                            })}
                          </div>

                          {q.explanation && (
                            <div className="pr-11 text-xs text-amber-900 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                              <span className="font-black">الشرح: </span>
                              {q.explanation}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ==================================================== */}
              {/* PAGE 3: SUBMISSIONS & ANALYTICS                      */}
              {/* ==================================================== */}
              {activeTab === 'submissions' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs">
                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        سجل تسليمات الطلاب والتقارير ({filteredSubmissions.length})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        استعرض أوراق إجابات الطلاب وتحكم بإظهار النتيجة أو السماح بإعادة المحاولة
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleExportCsv}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تصدير Excel / CSV</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Analytics Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                      <span className="text-slate-500 text-xs font-bold block mb-1">إجمالي التسليمات</span>
                      <span className="text-3xl font-black text-slate-900 tabular-nums">{totalSubmissions}</span>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                      <span className="text-slate-500 text-xs font-bold block mb-1">متوسط الدرجات</span>
                      <span className="text-3xl font-black text-amber-600 tabular-nums">%{avgScore}</span>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                      <span className="text-slate-500 text-xs font-bold block mb-1">نسبة النجاح (+60%)</span>
                      <span className="text-3xl font-black text-emerald-600 tabular-nums">%{passRate}</span>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                      <span className="text-slate-500 text-xs font-bold block mb-1">عدد الاختبارات</span>
                      <span className="text-3xl font-black text-blue-600 tabular-nums">{quizzes.length}</span>
                    </div>
                  </div>

                  {/* Filter Bar */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row gap-3 items-center justify-between shadow-2xs">
                    <div className="relative w-full sm:w-80">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder="ابحث باسم الطالب..."
                        className="w-full px-4 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-600 font-medium"
                      />
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <span className="text-xs font-bold text-slate-600">تصفية حسب الاختبار:</span>
                      <select
                        value={selectedSubmissionQuizFilter}
                        onChange={e => setSelectedSubmissionQuizFilter(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-bold focus:outline-none focus:border-blue-600"
                      >
                        <option value="all">كل الاختبارات ({submissions.length} نتيجة)</option>
                        {quizzes.map(q => {
                          const count = submissions.filter(s => s.quizId === q.id).length;
                          return (
                            <option key={q.id} value={q.id}>{q.title} ({count} طالب)</option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  {/* Submissions Table */}
                  {filteredSubmissions.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-2xs">
                      <Users className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                      <h3 className="text-lg font-bold text-slate-800 mb-1">لا توجد تسليمات لهذا الاختبار بعد</h3>
                      <p className="text-xs text-slate-500">شارك رابط الاختبار مع الطلاب لبدء تلقي الإجابات وتحليلها</p>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-2xs">
                      <div className="overflow-x-auto">
                        <table className="w-full text-right text-xs">
                          <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                            <tr>
                              <th className="p-4 font-bold">اسم الطالب</th>
                              <th className="p-4 font-bold">الاختبار</th>
                              <th className="p-4 font-bold text-center">الدرجة</th>
                              <th className="p-4 font-bold text-center">النسبة</th>
                              <th className="p-4 font-bold text-center">المحاولة</th>
                              <th className="p-4 font-bold text-center">تاريخ التسليم</th>
                              <th className="p-4 font-bold text-center">ظهور النتيجة للطالب</th>
                              <th className="p-4 font-bold text-center">إجراءات</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredSubmissions.map(sub => {
                              const quiz = quizzes.find(q => q.id === sub.quizId);
                              const isReleased = sub.releasedToStudent || quiz?.resultsReleased || quiz?.showResultsImmediately;
                              const quizQuestions = questions.filter(q => quiz?.questionIds.includes(q.id));
                              const verified = recalculateSubmissionScore(sub, quizQuestions);
                              const displayScore = verified.score;
                              const displayTotal = verified.totalQuestions;
                              const displayPercentage = verified.percentage;

                              return (
                                <tr key={sub.id} className="hover:bg-slate-50/70 transition">
                                  <td className="p-4 font-bold text-slate-900 text-sm">
                                    {sub.studentName}
                                  </td>
                                  <td className="p-4 text-slate-700 font-semibold">
                                    {quiz?.title || sub.quizId}
                                  </td>
                                  <td className="p-4 text-center font-bold text-slate-800 tabular-nums">
                                    {displayScore} / {displayTotal}
                                  </td>
                                  <td className="p-4 text-center tabular-nums">
                                    <span className={`font-black text-xs ${
                                      displayPercentage >= 80 ? 'text-emerald-700' :
                                      displayPercentage >= 60 ? 'text-amber-700' :
                                      'text-rose-700'
                                    }`}>
                                      %{displayPercentage}
                                    </span>
                                  </td>
                                  <td className="p-4 text-center text-slate-600 font-bold tabular-nums">
                                    المحاولة {sub.attemptNumber}
                                  </td>
                                  <td className="p-4 text-center text-slate-500 tabular-nums">
                                    {new Date(sub.submittedAt).toLocaleDateString('ar-SA')}
                                  </td>
                                  <td className="p-4 text-center">
                                    <button
                                      onClick={() => handleToggleSubmissionRelease(sub.id)}
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 mx-auto cursor-pointer ${
                                        isReleased
                                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                          : 'bg-amber-100 text-amber-800 border border-amber-300'
                                      }`}
                                    >
                                      {isReleased ? <Eye className="w-3.5 h-3.5 text-emerald-700" /> : <EyeOff className="w-3.5 h-3.5 text-amber-700" />}
                                      <span>{isReleased ? 'ظاهرة' : 'محجوبة (تفعيل)'}</span>
                                    </button>
                                  </td>
                                  <td className="p-4 text-center">
                                    <div className="flex items-center justify-center gap-1.5">
                                      <button
                                        onClick={() => setViewingSubmission(sub)}
                                        className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition border border-blue-200 cursor-pointer"
                                        title="عرض ورقة الإجابة"
                                      >
                                        <FileText className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteSubmission(sub.id)}
                                        className="p-1.5 bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-lg transition border border-slate-200 cursor-pointer"
                                        title="إتاحة إعادة الاختبار للطالب"
                                      >
                                        <RotateCcw className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ==================================================== */}
              {/* PAGE 4: SETTINGS & CLOUD SYNC                        */}
              {/* ==================================================== */}
              {activeTab === 'settings' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#1777c5] flex items-center justify-center">
                        <Cloud className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-slate-900">الربط السحابي ومزامنة الأجهزة</h3>
                        <p className="text-xs text-slate-500">إعداد قاعدة البيانات السحابية لمزامنة الاختبارات والنتائج</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCloudSyncModal(true)}
                      className="w-full py-3 bg-[#1777c5] hover:bg-[#1361a2] text-white font-black rounded-xl text-xs cursor-pointer transition"
                    >
                      فتح إعدادات الربط السحابي
                    </button>
                  </div>

                  <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                        <KeyRound className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-slate-900">أمان حساب المعلم</h3>
                        <p className="text-xs text-slate-500">تحديث كلمة المرور الخاصة بدخول لوحة الإدارة</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setChangePasswordError('');
                        setCurrentPasswordInput('');
                        setNewPasswordInput('');
                        setConfirmPasswordInput('');
                        setShowChangePasswordModal(true);
                      }}
                      className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs cursor-pointer transition"
                    >
                      تغيير كلمة مرور المعلم
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ==================================================== */}
      {/* FULL-SCREEN OPENBOARD INTERACTIVE SMARTBOARD STUDIO  */}
      {/* ==================================================== */}
      {showOpenBoard && (
        <OpenBoardStudio
          quizzes={quizzes}
          allQuestions={questions}
          initialQuizId={openBoardQuizId}
          onClose={() => setShowOpenBoard(false)}
        />
      )}

      {/* ==================================================== */}
      {/* FULL-PAGE QUIZ BUILDER STUDIO                        */}
      {/* ==================================================== */}
      {showCreateQuizModal && (
        <QuizBuilderStudio
          initialQuiz={editingQuiz}
          questions={questions}
          onSaveQuiz={handleSaveStudioQuiz}
          onUpdateQuestion={handleStudioUpdateQuestion}
          onAddQuestion={handleStudioAddQuestion}
          onDeleteQuestion={handleStudioDeleteQuestion}
          onClose={() => {
            setShowCreateQuizModal(false);
            setEditingQuiz(null);
          }}
        />
      )}

      {/* ==================================================== */}
      {/* IN-APP CONFIRMATION MODAL                            */}
      {/* ==================================================== */}
      {confirmModal && (
        <ConfirmModal
          isOpen={confirmModal.isOpen}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel={confirmModal.confirmLabel}
          isDestructive={confirmModal.isDestructive}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}

      {/* ==================================================== */}
      {/* MODAL 2: UPLOAD JSON BATCH                           */}
      {/* ==================================================== */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-xl font-black text-slate-900 font-['Cairo',sans-serif] flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-600" />
                <span>رفع أسئلة بصيغة JSON</span>
              </h2>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <div className="mb-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">الصيغ المدعومة للاستيراد:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const samplePassageJson = JSON.stringify([
                        {
                          "passage_title": "قطعة بلوتو والمجموعة الشمسية",
                          "passage_category": "علمية",
                          "passage": "في عام 1930 اكتشف الفلكي الأمريكي كلايد تومبو كوكب بلوتو، وظل يُعتبر الكوكب التاسع لنحو 76 عاماً. وفي عام 2006 قرر الاتحاد الفلكي الدولي إعادة تصنيفه ككوكب قزم نظراً لصغر كتلته وعدم قدرته على إخلاء مداره من الأجرام المجاورة...",
                          "questions": [
                            {
                              "content": "في أي عام تم تغيير التصنيف الرسمي لكوكب بلوتو؟",
                              "options": ["عام 1930", "عام 2006", "عام 1976", "عام 2015"],
                              "correct_answer": "عام 2006",
                              "explanation": "ذكر النص أن الاتحاد الفلكي قرر إعادة تصنيفه في عام 2006 ككوكب قزم."
                            },
                            {
                              "content": "السبب المباشر لتصنيف بلوتو ككوكب قزم هو:",
                              "options": ["صغر كتلته ومداره المشترك", "بعده عن الشمس", "لونه وشكله", "عدم وجود أقمار تتبعه"],
                              "correct_answer": "صغر كتلته ومداره المشترك",
                              "explanation": "أوضح النص أن ذلك يرجع لصغر كتلته وعدم قدرته على إخلاء مداره."
                            }
                          ]
                        }
                      ], null, 2);
                      setUploadJsonText(samplePassageJson);
                      try {
                        const list = smartParseQuestionsJson(samplePassageJson);
                        setUploadParsedQuestions(list);
                        setUploadError('');
                      } catch {}
                      triggerToast('تم إدراج نموذج أسئلة القطع للتجربة 📋');
                    }}
                    className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-lg cursor-pointer"
                  >
                    📖 تجربة نموذج أسئلة القطع
                  </button>
                </div>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
                <div>• <strong>صيغة أسئلة القطع (مجموعة أسئلة تابعة لقطعة):</strong> <code>[{`{"passage_title": "عنوان القطعة", "passage_category": "علمية", "passage": "نص القطعة...", "questions": [...]}`}]</code></div>
                <div>• <strong>صيغة الأسئلة الفردية العادية:</strong> <code>[{`{"content": "...", "options": [...], "correct_answer": "..."}`}]</code></div>
              </div>
            </div>

            {uploadError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl">
                {uploadError}
              </div>
            )}

            <div className="border-2 border-dashed border-blue-300 bg-blue-50/40 rounded-2xl p-6 text-center hover:border-blue-500 transition mb-4">
              <Upload className="w-10 h-10 text-blue-500 mx-auto mb-2" />
              <label className="text-xs font-black text-blue-700 hover:text-blue-900 cursor-pointer block mb-1">
                اختر ملف .json من جهازك
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-slate-500">أو يمكنك لصق كود الـ JSON بالأسفل مباشرة</span>
            </div>

            {/* Paste Textarea */}
            <div className="mb-4">
              <textarea
                value={uploadJsonText}
                onChange={e => {
                  const val = e.target.value;
                  setUploadJsonText(val);
                  if (!val.trim()) {
                    setUploadParsedQuestions([]);
                    setUploadError('');
                    return;
                  }
                  try {
                    const list = smartParseQuestionsJson(val);
                    setUploadParsedQuestions(list);
                    setUploadError('');
                  } catch (err: any) {
                    setUploadParsedQuestions([]);
                    if (val.trim().length > 15) {
                      setUploadError(err.message || 'خطأ في تنسيق كود الـ JSON');
                    }
                  }
                }}
                rows={5}
                placeholder="ألصق كود الـ JSON هنا مباشرة..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            {uploadParsedQuestions.length > 0 && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-800 font-bold mb-4 flex items-center justify-between">
                <span>تم التعرف على <strong className="text-emerald-950 font-black">{uploadParsedQuestions.length}</strong> سؤال صالح للاستيراد</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmUpload}
                disabled={uploadParsedQuestions.length === 0}
                className="flex-1 py-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-black rounded-xl text-xs shadow-md font-['Cairo',sans-serif] cursor-pointer"
              >
                استيراد الأسئلة للبنك
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 2.5: IMPORT QUIZZES VIA JSON                   */}
      {/* ==================================================== */}
      {showQuizJsonModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl animate-in fade-in duration-200">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#1777c5] flex items-center justify-center border border-blue-200">
                  <FileCode className="w-5 h-5 text-[#1777c5]" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 font-['Cairo',sans-serif]">
                    إضافة اختبارات بصيغة JSON
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    استيراد اختبارات متكاملة بإعداداتها وأسئلتها المضمنة بنقرة واحدة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQuizJsonModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center text-sm font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Quick Actions Bar */}
            <div className="mb-4 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold text-slate-700">الصيغ المدعومة للاستيراد:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const sample = getSampleQuizJson();
                      setUploadQuizJsonText(sample);
                      try {
                        const list = smartParseQuizzesJson(sample);
                        setUploadQuizParsedList(list);
                        setUploadQuizError('');
                      } catch {}
                      triggerToast('تم إدراج نموذج الاختبار التجريبي للتجربة 📋');
                    }}
                    className="text-[11px] font-bold text-[#1777c5] hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg cursor-pointer transition flex items-center gap-1 shadow-2xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>تحميل نموذج اختبار متكامل للتجربة</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSampleQuizJson}
                    className="text-[11px] font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 px-2.5 py-1 rounded-lg cursor-pointer transition flex items-center gap-1 shadow-2xs"
                    title="تنزيل ملف JSON كملف إلى جهازك"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>تنزيل الملف</span>
                  </button>
                </div>
              </div>

              {/* Supported format breakdown */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-[11px] text-slate-600 space-y-1.5">
                <div>
                  • <strong>إضافة اختبار مع أسئلته كاملة (Inline):</strong>{' '}
                  <code className="text-blue-700 bg-blue-50/80 px-1 py-0.5 rounded text-[10px]">
                    {`[{"title": "عنوان الاختبار", "time_limit_minutes": 30, "questions": [...]}]`}
                  </code>
                </div>
                <div>
                  • <strong>إضافة اختبار بربط أسئلة موجودة مسبقاً:</strong>{' '}
                  <code className="text-blue-700 bg-blue-50/80 px-1 py-0.5 rounded text-[10px]">
                    {`[{"title": "عنوان الاختبار", "question_ids": ["q-1", "q-2"]}]`}
                  </code>
                </div>
                <div className="text-[10px] text-slate-500 pt-0.5">
                  ✓ يدعم إضافة اختبار واحد <code className="text-slate-700 font-bold">{`{...}`}</code> أو مصفوفة اختبارات <code className="text-slate-700 font-bold">{`[...]`}</code>.
                  ترتيب الأسئلة متسلسل حسب ورودها في الملف وغير عشوائي (<code className="text-blue-700 font-semibold">randomize_order: false</code>).
                </div>
              </div>
            </div>

            {uploadQuizError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
                <XCircle className="w-4 h-4 flex-shrink-0" />
                <span>{uploadQuizError}</span>
              </div>
            )}

            {/* File Drag & Drop / Upload */}
            <div className="border-2 border-dashed border-blue-300 bg-blue-50/30 rounded-2xl p-5 text-center hover:border-blue-500 transition mb-4">
              <Upload className="w-8 h-8 text-[#1777c5] mx-auto mb-2" />
              <label className="text-xs font-black text-[#1777c5] hover:text-blue-900 cursor-pointer block mb-1">
                اختر ملف .json من جهازك
                <input
                  type="file"
                  accept=".json"
                  onChange={handleQuizFileUpload}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-slate-500">أو يمكنك لصق كود الـ JSON في الصندوق أدناه</span>
            </div>

            {/* Textarea */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">كود الـ JSON:</label>
                {uploadQuizJsonText && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadQuizJsonText('');
                      setUploadQuizParsedList([]);
                      setUploadQuizError('');
                    }}
                    className="text-[10px] text-slate-400 hover:text-rose-600 font-bold transition"
                  >
                    مسح النص ✕
                  </button>
                )}
              </div>
              <textarea
                value={uploadQuizJsonText}
                onChange={e => {
                  const val = e.target.value;
                  setUploadQuizJsonText(val);
                  if (!val.trim()) {
                    setUploadQuizParsedList([]);
                    setUploadQuizError('');
                    return;
                  }
                  try {
                    const list = smartParseQuizzesJson(val);
                    setUploadQuizParsedList(list);
                    setUploadQuizError('');
                  } catch (err: any) {
                    setUploadQuizParsedList([]);
                    if (val.trim().length > 15) {
                      setUploadQuizError(err.message || 'خطأ في تنسيق كود الـ JSON');
                    }
                  }
                }}
                rows={7}
                placeholder="ألصق كود الـ JSON للاختبارات هنا مباشرة..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white transition"
              />
            </div>

            {/* Parsing Summary Preview */}
            {uploadQuizParsedList.length > 0 && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-2xl text-xs text-emerald-900 font-bold mb-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>
                      تم التعرف على <strong className="text-emerald-950 font-black">{uploadQuizParsedList.length}</strong> اختبار(ات) صالح(ة) للاستيراد
                    </span>
                  </div>
                  <span className="text-[11px] bg-emerald-200 text-emerald-950 px-2 py-0.5 rounded-full font-black">
                    جاهز للحفظ
                  </span>
                </div>

                <div className="space-y-1.5 pt-1 border-t border-emerald-200/70 text-[11px]">
                  {uploadQuizParsedList.map((qz, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-white/70 p-2 rounded-xl">
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-black flex-shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-black text-slate-900 truncate">{qz.title}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-600 flex-shrink-0">
                        {qz.randomizeOrder ? (
                          <span className="bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded font-bold">
                            🔀 ترتيب عشوائي
                          </span>
                        ) : (
                          <span className="bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded font-bold">
                            🔢 ترتيب متسلسل (غير عشوائي)
                          </span>
                        )}
                        {qz.timeLimitMinutes > 0 && (
                          <span className="bg-blue-100 text-blue-900 px-1.5 py-0.5 rounded font-bold">
                            ⏱️ {qz.timeLimitMinutes} دقيقة
                          </span>
                        )}
                        {qz.inlineQuestions.length > 0 && (
                          <span className="bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded font-bold">
                            {qz.inlineQuestions.length} سؤال مدمج
                          </span>
                        )}
                        {qz.questionIds.length > 0 && (
                          <span className="bg-purple-100 text-purple-900 px-1.5 py-0.5 rounded font-bold">
                            {qz.questionIds.length} سؤال مرتبط
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowQuizJsonModal(false)}
                disabled={isImportingQuizzes}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-bold rounded-xl text-xs cursor-pointer transition"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmQuizUpload}
                disabled={uploadQuizParsedList.length === 0 || isImportingQuizzes}
                className="flex-1 py-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-black rounded-xl text-xs shadow-md font-['Cairo',sans-serif] cursor-pointer transition flex items-center justify-center gap-2"
              >
                {isImportingQuizzes ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جارٍ معالجة وحفظ الاختبارات والأسئلة...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>
                      {uploadQuizParsedList.length > 0
                        ? `حفظ ونشر ${uploadQuizParsedList.length} اختبار 🚀`
                        : 'استيراد الاختبارات'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 3: ADD SINGLE QUESTION MANUALLY               */}
      {/* ==================================================== */}
      {showAddQuestionModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-xl font-black text-slate-900 font-['Cairo',sans-serif]">
                إضافة سؤال يدوي لبنك الأسئلة
              </h2>
              <button onClick={() => setShowAddQuestionModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer font-bold">✕</button>
            </div>

            <form onSubmit={handleSaveSingleQuestion} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">نوع السؤال</label>
                  <select
                    value={newQType}
                    onChange={e => setNewQType(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-bold"
                  >
                    <option value="verbal_analogy">تناظر لفظي</option>
                    <option value="sentence_completion">إكمال الجمل</option>
                    <option value="contextual_error">الخطأ السياقي</option>
                    <option value="reading_comprehension">استيعاب المقروء</option>
                    <option value="quantitative">كمي وحسابي</option>
                    <option value="general">عام</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">عنوان السؤال</label>
                  <input
                    type="text"
                    value={newQTitle}
                    onChange={e => setNewQTitle(e.target.value)}
                    placeholder="مثال: تناظر لفظي (1)"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 font-medium"
                  />
                </div>
              </div>

              {/* Passage for reading comprehension */}
              {newQType === 'reading_comprehension' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">النص القرائي (القطعة)</label>
                  <textarea
                    value={newQPassage}
                    onChange={e => setNewQPassage(e.target.value)}
                    rows={3}
                    placeholder="أدخل نص القراءة هنا..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs"
                  />
                </div>
              )}

              {/* Question stem */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  نص السؤال (رأس المسألة أو الكلمتين) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newQContent}
                  onChange={e => setNewQContent(e.target.value)}
                  placeholder="مثال: سراج المؤمنين : الهدى"
                  required
                  className="w-full px-3 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-slate-900 text-sm font-bold"
                />
              </div>

              {/* 4 Options */}
              <div className="space-y-2">
                <label className="block font-bold text-slate-700">
                  الخيارات الأربعة (حدد الإجابة الصحيحة بالضغط على الحرف):
                </label>
                {newQOptions.map((opt, i) => {
                  const letters = ['أ', 'ب', 'ج', 'د'];
                  const isCorrect = newQCorrectAnswer === opt && opt.trim() !== '';

                  return (
                    <div key={i} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setNewQCorrectAnswer(opt)}
                        className={`w-8 h-8 rounded-lg font-black flex items-center justify-center transition cursor-pointer ${
                          isCorrect ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                        title="تحديد كإجابة صحيحة"
                      >
                        {letters[i]}
                      </button>

                      <input
                        type="text"
                        value={opt}
                        onChange={e => {
                          const updated = [...newQOptions];
                          updated[i] = e.target.value;
                          setNewQOptions(updated);
                          if (isCorrect) setNewQCorrectAnswer(e.target.value);
                        }}
                        placeholder={`الخيار ${letters[i]}...`}
                        className={`flex-1 px-3 py-2 border rounded-xl text-slate-900 font-semibold ${
                          isCorrect ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-300 bg-white'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Explanation */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">شرح الحل وطريقة التفكير (اختياري)</label>
                <textarea
                  value={newQExplanation}
                  onChange={e => setNewQExplanation(e.target.value)}
                  rows={2}
                  placeholder="مثال: العلاقة علاقة سبب بنتيجة..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddQuestionModal(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-amber-400 text-slate-950 font-black rounded-xl font-['Cairo',sans-serif] cursor-pointer"
                >
                  حفظ في البنك
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 4: SHARE QUIZ LINK                             */}
      {/* ==================================================== */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 max-w-md w-full text-center shadow-2xl">
            <div className="w-14 h-14 bg-blue-100 text-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Share2 className="w-7 h-7" />
            </div>

            <h3 className="text-xl font-black text-slate-900 font-['Cairo',sans-serif] mb-1">
              مشاركة رابط الاختبار
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              شارك هذا الرابط مع الطلاب ليدخلوا على هذا الاختبار تحديداً
            </p>

            {/* Link Box */}
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 mb-4 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-800 truncate direction-ltr font-mono text-left flex-1 px-2 font-bold">
                {`${window.location.origin}?quiz=${showShareModal.id}`}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}?quiz=${showShareModal.id}`);
                  triggerToast('تم نسخ الرابط بنجاح! 📋');
                }}
                className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-black transition flex items-center gap-1 cursor-pointer font-['Cairo',sans-serif]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ</span>
              </button>
            </div>

            {/* Test Credentials info */}
            <div className="bg-blue-50/70 rounded-xl p-3 text-xs text-slate-700 mb-5 text-right space-y-1 border border-blue-100">
              <p><strong className="text-slate-900">الاختبار:</strong> {showShareModal.title}</p>
              {showShareModal.password && (
                <p><strong className="text-amber-800">كلمة المرور للدخول:</strong> {showShareModal.password}</p>
              )}
              <p><strong className="text-blue-800">المحاولات:</strong> {showShareModal.maxAttempts > 0 ? `${showShareModal.maxAttempts} محاولة` : 'مفتوحة'}</p>
            </div>

            <div className="space-y-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`السلام عليكم، تفضلوا رابط اختبار القدرات: ${showShareModal.title}\nالرابط: ${window.location.origin}?quiz=${showShareModal.id}${showShareModal.password ? `\nكلمة المرور: ${showShareModal.password}` : ''}`)}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <span>مشاركة عبر واتساب (WhatsApp)</span>
              </a>

              <button
                onClick={() => setShowShareModal(null)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 5: VIEW STUDENT ANSWER SHEET                   */}
      {/* ==================================================== */}
      {viewingSubmission && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            {(() => {
              const modalQuizQuestions = questions.filter(q => {
                const quiz = quizzes.find(qz => qz.id === viewingSubmission.quizId);
                return quiz?.questionIds.includes(q.id);
              });
              const modalVerified = recalculateSubmissionScore(viewingSubmission, modalQuizQuestions);

              return (
                <>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
                    <div>
                      <span className="text-xs text-blue-600 font-bold">ورقة إجابة الطالب</span>
                      <h3 className="text-xl font-black text-slate-900 font-['Cairo',sans-serif]">
                        {viewingSubmission.studentName}
                      </h3>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-xl font-black text-sm">
                        %{modalVerified.percentage} ({modalVerified.score}/{modalVerified.totalQuestions})
                      </span>
                      <button
                        onClick={() => setViewingSubmission(null)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {/* Answer items */}
                  <div className="space-y-4">
                    {modalQuizQuestions.map((q, idx) => {
                      const studentAns = (viewingSubmission.answers[q.id] || '').trim();
                      const correctAns = (q.correct_answer || '').trim();
                      const isCorrect = isAnswerCorrect(studentAns, correctAns, q.options);

                      return (
                        <div
                          key={q.id}
                          className={`p-4 rounded-2xl border-2 ${
                            isCorrect ? 'bg-emerald-50/50 border-emerald-300' : 'bg-rose-50/50 border-rose-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2 text-xs">
                            <span className="font-bold text-slate-900">السؤال {idx + 1}: {q.title}</span>
                            <span className={`font-black ${isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {isCorrect ? '✓ إجابة صحيحة' : '✗ إجابة خاطئة'}
                            </span>
                          </div>

                          <p className="text-sm font-bold text-slate-900 mb-3">{q.content}</p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div className={`p-3 rounded-xl border ${
                              isCorrect ? 'bg-emerald-100/60 border-emerald-300 text-emerald-950 font-bold' : 'bg-rose-100/60 border-rose-300 text-rose-950 font-bold'
                            }`}>
                              <span className="block opacity-75 mb-0.5 text-[11px]">إجابة الطالب:</span>
                              <span>{cleanOptionText(studentAns) || 'لم يجب'}</span>
                            </div>

                            <div className="p-3 rounded-xl border bg-emerald-50 border-emerald-300 text-emerald-950 font-bold">
                              <span className="block opacity-75 mb-0.5 text-[11px]">الإجابة النموذجية:</span>
                              <span>{resolveCorrectAnswerDisplay(correctAns, q.options)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}

            <div className="mt-6 pt-4 border-t border-slate-100">
              <button
                onClick={() => setViewingSubmission(null)}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                إغلاق ورقة الإجابة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 6: CHANGE TEACHER PASSWORD                     */}
      {/* ==================================================== */}
      {showChangePasswordModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-black text-slate-900 font-['Cairo',sans-serif]">
                  تغيير كلمة مرور المعلم
                </h3>
              </div>
              <button
                onClick={() => setShowChangePasswordModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            {changePasswordError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl">
                {changePasswordError}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  كلمة المرور الحالية <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  value={currentPasswordInput}
                  onChange={e => setCurrentPasswordInput(e.target.value)}
                  placeholder="أدخل كلمة المرور الحالية"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-blue-600 font-semibold text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  كلمة المرور الجديدة <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  value={newPasswordInput}
                  onChange={e => setNewPasswordInput(e.target.value)}
                  placeholder="أدخل كلمة المرور الجديدة"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-blue-600 font-semibold text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  تأكيد كلمة المرور الجديدة <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  value={confirmPasswordInput}
                  onChange={e => setConfirmPasswordInput(e.target.value)}
                  placeholder="أعد إدخال كلمة المرور الجديدة"
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-blue-600 font-semibold text-sm"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowChangePasswordModal(false)}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={changePasswordLoading}
                  className="flex-1 py-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-black rounded-xl text-xs shadow-md font-['Cairo',sans-serif] cursor-pointer"
                >
                  {changePasswordLoading ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cloud Sync Center Modal */}
      <CloudSyncModal
        isOpen={showCloudSyncModal}
        onClose={() => setShowCloudSyncModal(false)}
        onSyncCompleted={loadAllData}
      />
    </div>
  );
};
