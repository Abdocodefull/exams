import React, { useState, useEffect } from 'react';
import { Question, Quiz, StudentSubmission } from '../types';
import { api } from '../services/api';
import { BrandLogo } from './BrandLogo';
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
  KeyRound
} from 'lucide-react';

interface AdminDashboardProps {
  onBackToPortal: () => void;
  onOpenQuizAsStudent: (quizId: string) => void;
}

function cleanOptionText(option: string): string {
  if (!option) return '';
  return option.replace(/^[أ-يA-Za-z0-9][\.\-\:\)]\s*/, '').trim();
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ 
  onBackToPortal, 
  onOpenQuizAsStudent 
}) => {
  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(api.isAdminLoggedIn());
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  // Active Tab: 'quizzes' | 'questions' | 'submissions'
  const [activeTab, setActiveTab] = useState<'quizzes' | 'questions' | 'submissions'>('quizzes');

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
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState<Quiz | null>(null);
  const [viewingSubmission, setViewingSubmission] = useState<StudentSubmission | null>(null);

  // Change Password Modal State
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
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

  // Form states for manual question creation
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

  // JSON upload file state
  const [uploadJsonText, setUploadJsonText] = useState('');
  const [uploadParsedQuestions, setUploadParsedQuestions] = useState<any[]>([]);
  const [uploadError, setUploadError] = useState('');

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

  // Save manual single question
  const handleSaveSingleQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQContent.trim()) {
      alert('الرجاء كتابة نص السؤال');
      return;
    }
    if (!newQCorrectAnswer.trim()) {
      alert('الرجاء اختيار أو تحديد الإجابة الصحيحة');
      return;
    }

    const created = await api.addQuestion({
      title: newQTitle.trim() || `سؤال ${questions.length + 1}`,
      question_type: newQType,
      content: newQContent.trim(),
      options: newQOptions.map(o => o.trim()).filter(Boolean),
      correct_answer: newQCorrectAnswer.trim(),
      explanation: newQExplanation.trim(),
      passage: newQPassage.trim()
    });

    setQuestions(prev => [created, ...prev]);
    setShowAddQuestionModal(false);
    triggerToast('تمت إضافة السؤال بنجاح ✨');

    // Reset form
    setNewQTitle('');
    setNewQContent('');
    setNewQExplanation('');
    setNewQPassage('');
    setNewQOptions(['أ. ', 'ب. ', 'ج. ', 'د. ']);
    setNewQCorrectAnswer('');
  };

  const handleDeleteQuestion = async (id: string) => {
    if (window.confirm('هل أنت متأكد من حذف هذا السؤال من بنك الأسئلة؟')) {
      await api.deleteQuestion(id);
      setQuestions(prev => prev.filter(q => q.id !== id));
      triggerToast('تم حذف السؤال');
    }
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
        const parsed = JSON.parse(text);
        const list = Array.isArray(parsed) ? parsed : parsed.questions || [];
        if (!Array.isArray(list) || list.length === 0) {
          throw new Error('لم يتم العثور على مصفوفة أسئلة صالحة داخل الملف');
        }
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
  // QUIZZES HANDLERS (CREATE & EDIT & VIEW RESULTS)
  // =========================================================
  const handleOpenCreateQuiz = () => {
    setEditingQuizId(null);
    setQuizFormTitle('');
    setQuizFormDesc('');
    setQuizFormPassword('');
    setQuizFormMaxAttempts(1);
    setQuizFormTimeLimit(15);
    setQuizFormShowResultsImmediately(true);
    setQuizFormRandomizeOrder(false);
    setQuizFormSelectedQuestions([]);
    setShowCreateQuizModal(true);
  };

  const handleOpenEditQuiz = (quiz: Quiz) => {
    setEditingQuizId(quiz.id);
    setQuizFormTitle(quiz.title);
    setQuizFormDesc(quiz.description || '');
    setQuizFormPassword(quiz.password || '');
    setQuizFormMaxAttempts(quiz.maxAttempts);
    setQuizFormTimeLimit(quiz.timeLimitMinutes);
    setQuizFormShowResultsImmediately(quiz.showResultsImmediately);
    setQuizFormRandomizeOrder(quiz.randomizeOrder);
    setQuizFormSelectedQuestions([...quiz.questionIds]);
    setShowCreateQuizModal(true);
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizFormTitle.trim()) {
      alert('الرجاء كتابة عنوان الاختبار');
      return;
    }
    if (quizFormSelectedQuestions.length === 0) {
      alert('الرجاء تحديد سؤال واحد على الأقل للاختبار');
      return;
    }

    if (editingQuizId) {
      // Update existing quiz
      const updated = await api.updateQuiz(editingQuizId, {
        title: quizFormTitle.trim(),
        description: quizFormDesc.trim(),
        password: quizFormPassword.trim(),
        maxAttempts: Number(quizFormMaxAttempts),
        timeLimitMinutes: Number(quizFormTimeLimit),
        showResultsImmediately: quizFormShowResultsImmediately,
        randomizeOrder: quizFormRandomizeOrder,
        questionIds: quizFormSelectedQuestions
      });

      if (updated) {
        setQuizzes(prev => prev.map(q => q.id === editingQuizId ? updated : q));
        setShowCreateQuizModal(false);
        setEditingQuizId(null);
        triggerToast('تم حفظ تعديلات الاختبار بنجاح ✅');
      }
    } else {
      // Create new quiz
      const created = await api.createQuiz({
        title: quizFormTitle.trim(),
        description: quizFormDesc.trim(),
        password: quizFormPassword.trim(),
        maxAttempts: Number(quizFormMaxAttempts),
        timeLimitMinutes: Number(quizFormTimeLimit),
        showResultsImmediately: quizFormShowResultsImmediately,
        resultsReleased: quizFormShowResultsImmediately,
        randomizeOrder: quizFormRandomizeOrder,
        questionIds: quizFormSelectedQuestions
      });

      setQuizzes(prev => [created, ...prev]);
      setShowCreateQuizModal(false);
      triggerToast('تم إنشاء الاختبار بنجاح 🚀');
    }

    // Reset
    setQuizFormTitle('');
    setQuizFormDesc('');
    setQuizFormPassword('');
    setQuizFormSelectedQuestions([]);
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

  const handleDeleteQuiz = async (id: string) => {
    if (window.confirm('هل تريد حذف هذا الاختبار نهائياً؟')) {
      await api.deleteQuiz(id);
      setQuizzes(prev => prev.filter(q => q.id !== id));
      triggerToast('تم حذف الاختبار');
    }
  };

  const handleRandomSelectQuestions = () => {
    const available = [...questions];
    available.sort(() => Math.random() - 0.5);
    const chosen = available.slice(0, Math.min(randomSelectCount, available.length)).map(q => q.id);
    setQuizFormSelectedQuestions(chosen);
    triggerToast(`تم اختيار ${chosen.length} أسئلة عشوائياً`);
  };

  // Submissions Handlers
  const handleToggleSubmissionRelease = async (subId: string) => {
    const updated = await api.toggleSubmissionRelease(subId);
    if (updated) {
      setSubmissions(prev => prev.map(s => s.id === subId ? updated : s));
      triggerToast('تم تحديث حالة إظهار النتيجة للطالب');
    }
  };

  const handleDeleteSubmission = async (subId: string) => {
    if (window.confirm('هل تريد حذف محاولة هذا الطالب؟ سيمكنه ذلك من إعادة الاختبار مجدداً.')) {
      await api.deleteSubmission(subId);
      setSubmissions(prev => prev.filter(s => s.id !== subId));
      triggerToast('تم حذف المحاولة بنجاح');
    }
  };

  const handleExportCsv = () => {
    if (submissions.length === 0) {
      alert('لا توجد نتائج للتصدير');
      return;
    }
    const headers = ['اسم الطالب', 'اسم الاختبار', 'الدرجة', 'الإجمالي', 'النسبة المئوية %', 'رقم المحاولة', 'الوقت المستغرق (ثواني)', 'تاريخ التسليم'];
    const rows = submissions.map(s => {
      const q = quizzes.find(qz => qz.id === s.quizId);
      return [
        `"${s.studentName}"`,
        `"${q?.title || s.quizId}"`,
        s.score,
        s.totalQuestions,
        `${s.percentage}%`,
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

  // Summary stats
  const totalSubmissions = submissions.length;
  const avgScore = totalSubmissions > 0 
    ? Math.round(submissions.reduce((acc, cur) => acc + cur.percentage, 0) / totalSubmissions) 
    : 0;
  const passCount = submissions.filter(s => s.percentage >= 60).length;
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
  // MAIN DASHBOARD (LIGHT MODE WITH SIGNATURE BLUE)
  // ==============================================================
  return (
    <div className="min-h-screen bg-[#f4f8fc] text-slate-800 flex flex-col select-none">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 transform -translate-x-1/2 z-50 bg-amber-400 text-slate-950 font-black px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-2 animate-bounce border-2 border-slate-900">
          <Sparkles className="w-5 h-5 text-slate-950" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Navbar in Signature Blue */}
      <header className="bg-[#1777c5] text-white px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-0 z-40 shadow-md">
        <div className="flex items-center gap-4">
          <BrandLogo size="sm" />
          <span className="hidden sm:inline-block bg-white/20 text-white text-xs px-2.5 py-1 rounded-full border border-white/30 font-bold">
            لوحة المعلم والإدارة
          </span>
        </div>

        {/* Tabs switcher */}
        <nav className="flex items-center gap-1 sm:gap-2 bg-white/15 p-1 rounded-2xl border border-white/25">
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'quizzes' ? 'bg-amber-400 text-slate-950 shadow-md' : 'text-white hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>الاختبارات ({quizzes.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('questions')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'questions' ? 'bg-amber-400 text-slate-950 shadow-md' : 'text-white hover:bg-white/10'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>بنك الأسئلة ({questions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('submissions')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'submissions' ? 'bg-amber-400 text-slate-950 shadow-md' : 'text-white hover:bg-white/10'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>نتائج الطلاب ({submissions.length})</span>
          </button>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Change Password Button */}
          <button
            onClick={() => {
              setChangePasswordError('');
              setCurrentPasswordInput('');
              setNewPasswordInput('');
              setConfirmPasswordInput('');
              setShowChangePasswordModal(true);
            }}
            className="flex items-center gap-1.5 bg-white/20 hover:bg-white/30 text-white border border-white/30 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer"
            title="تغيير كلمة مرور المعلم"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">تغيير كلمة المرور</span>
          </button>

          <button
            onClick={onBackToPortal}
            className="hidden md:flex items-center gap-1 bg-white/20 hover:bg-white/30 text-white border border-white/30 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>معاينة صفحة الطالب</span>
          </button>

          <button
            onClick={handleLogout}
            title="تسجيل الخروج"
            className="p-2 bg-white/15 hover:bg-rose-500 text-white rounded-xl transition border border-white/25 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8">
        
        {/* ==================================================== */}
        {/* TAB 1: QUIZZES MANAGEMENT                            */}
        {/* ==================================================== */}
        {activeTab === 'quizzes' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-black text-slate-900 font-['Cairo',sans-serif]">
                  إدارة الاختبارات ومشاركة الروابط
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  تحكم بأسئلة الاختبار، التعديل المباشر، ومتابعة ورصد نتائج الطلاب
                </p>
              </div>

              <button
                onClick={handleOpenCreateQuiz}
                className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-sm transition flex items-center gap-2 shadow-md cursor-pointer font-['Cairo',sans-serif]"
              >
                <Plus className="w-4 h-4" />
                <span>إنشاء اختبار جديد</span>
              </button>
            </div>

            {/* Quizzes List */}
            {quizzes.length === 0 ? (
              <div className="bg-white border-2 border-slate-200 rounded-3xl p-12 text-center shadow-sm">
                <BookOpen className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-slate-800 mb-1">لا توجد اختبارات مضافة حالياً</h3>
                <p className="text-xs text-slate-500 mb-4">ابدأ بإنشاء اختبار وتحديد الأسئلة من بنك الأسئلة</p>
                <button
                  onClick={handleOpenCreateQuiz}
                  className="px-5 py-2.5 bg-amber-400 text-slate-950 font-bold rounded-xl text-xs cursor-pointer"
                >
                  إنشاء اختبارك الأول
                </button>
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
                        {/* Status bar */}
                        <div className="flex items-center justify-between">
                          <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-lg font-bold">
                            {quiz.questionIds.length} أسئلة
                          </span>

                          <div className="flex items-center gap-1.5">
                            {quiz.password && (
                              <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1">
                                <Lock className="w-3 h-3 text-amber-600" />
                                محمي
                              </span>
                            )}
                            <span className="bg-slate-100 text-slate-700 text-[11px] font-semibold px-2 py-0.5 rounded-lg">
                              {quiz.maxAttempts > 0 ? `${quiz.maxAttempts} محاولات` : 'مفتوح'}
                            </span>
                          </div>
                        </div>

                        {/* Title & Desc */}
                        <div>
                          <h3 className="text-lg font-black text-slate-900 font-['Cairo',sans-serif] group-hover:text-blue-700 transition">
                            {quiz.title}
                          </h3>
                          {quiz.description && (
                            <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                              {quiz.description}
                            </p>
                          )}
                        </div>

                        {/* Two Key Action Buttons Requested by User: Edit & View Results */}
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          {/* Button 1: Edit Quiz (تعديل الاختبار) */}
                          <button
                            onClick={() => handleOpenEditQuiz(quiz)}
                            className="w-full py-2 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <Pencil className="w-3.5 h-3.5 text-blue-600" />
                            <span>تعديل الاختبار</span>
                          </button>

                          {/* Button 2: View Results for this Quiz (عرض نتائج الاختبار) */}
                          <button
                            onClick={() => handleViewQuizResults(quiz.id)}
                            className="w-full py-2 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <BarChart2 className="w-3.5 h-3.5 text-amber-700" />
                            <span>عرض النتائج ({quizSubmissions.length})</span>
                          </button>
                        </div>

                        {/* Results Visibility Toggle Button (Teacher Control) */}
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
                            title={isResultsVisible ? 'اضغط لحجب النتيجة' : 'اضغط لإظهار النتيجة للطلاب الآن'}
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
        {/* TAB 2: QUESTIONS BANK                                */}
        {/* ==================================================== */}
        {activeTab === 'questions' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-black text-slate-900 font-['Cairo',sans-serif]">
                  بنك الأسئلة المركزي
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  ارفع ملفات JSON بصيغة الأسئلة، أو أضف يدوياً مع التصنيفات والشروحات
                </p>
              </div>

              {/* Action Buttons */}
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
                  onClick={() => setShowAddQuestionModal(true)}
                  className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs sm:text-sm transition flex items-center gap-2 shadow-md cursor-pointer font-['Cairo',sans-serif]"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة سؤال يدوي</span>
                </button>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div className="bg-white rounded-2xl p-4 border-2 border-slate-200 flex flex-col sm:flex-row gap-3 items-center justify-between shadow-sm">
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

            {/* Questions Table / List */}
            <div className="space-y-4">
              {filteredQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="bg-white border-2 border-slate-200 hover:border-slate-300 rounded-2xl p-5 transition space-y-3 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 text-xs font-black flex items-center justify-center border border-blue-200">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200">
                        {q.question_type === 'verbal_analogy' ? 'تناظر لفظي' :
                         q.question_type === 'sentence_completion' ? 'إكمال الجمل' :
                         q.question_type === 'contextual_error' ? 'الخطأ السياقي' :
                         q.question_type === 'reading_comprehension' ? 'استيعاب المقروء' :
                         q.question_type === 'quantitative' ? 'كمي' : q.question_type}
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm">{q.title}</h3>
                    </div>

                    <button
                      onClick={() => handleDeleteQuestion(q.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                      title="حذف السؤال"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Stem */}
                  <p className="text-base font-bold text-slate-900 pr-11 leading-relaxed">
                    {q.content}
                  </p>

                  {/* Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pr-11 pt-1">
                    {q.options.map((opt, optI) => {
                      const isCorrect = (opt || '').trim() === (q.correct_answer || '').trim();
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

                  {/* Explanation if present */}
                  {q.explanation && (
                    <div className="pr-11 text-xs text-amber-900 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                      <span className="font-black">الشرح: </span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 3: SUBMISSIONS & ANALYTICS                       */}
        {/* ==================================================== */}
        {activeTab === 'submissions' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-black text-slate-900 font-['Cairo',sans-serif]">
                  نتائج وتحليلات أداء الطلاب
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  استعرض تسليمات الطلاب فورياً، ورقة الإجابة، وتحكم بإظهار أو إعادة المحاولات
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadAllData}
                  className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200 shadow-sm cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>تحديث</span>
                </button>

                <button
                  onClick={handleExportCsv}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تصدير Excel / CSV</span>
                </button>
              </div>
            </div>

            {/* Quick Analytics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 shadow-sm">
                <span className="text-slate-500 text-xs font-bold block mb-1">إجمالي التسليمات</span>
                <span className="text-3xl font-black text-slate-900 font-['Cairo',sans-serif]">{totalSubmissions}</span>
              </div>

              <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 shadow-sm">
                <span className="text-slate-500 text-xs font-bold block mb-1">متوسط الدرجات</span>
                <span className="text-3xl font-black text-amber-600 font-['Cairo',sans-serif]">%{avgScore}</span>
              </div>

              <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 shadow-sm">
                <span className="text-slate-500 text-xs font-bold block mb-1">نسبة النجاح (+60%)</span>
                <span className="text-3xl font-black text-emerald-600 font-['Cairo',sans-serif]">%{passRate}</span>
              </div>

              <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 shadow-sm">
                <span className="text-slate-500 text-xs font-bold block mb-1">عدد الاختبارات</span>
                <span className="text-3xl font-black text-blue-600 font-['Cairo',sans-serif]">{quizzes.length}</span>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white rounded-2xl p-4 border-2 border-slate-200 flex flex-col sm:flex-row gap-3 items-center justify-between shadow-sm">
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
              <div className="bg-white border-2 border-slate-200 rounded-3xl p-12 text-center shadow-sm">
                <Users className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-slate-800 mb-1">لا توجد تسليمات لهذا الاختبار بعد</h3>
                <p className="text-xs text-slate-500">شارك رابط الاختبار مع الطلاب لبدء تلقي الإجابات وتحليلها</p>
              </div>
            ) : (
              <div className="bg-white border-2 border-slate-200 rounded-3xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 text-slate-700 border-b border-slate-200 uppercase">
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

                        return (
                          <tr key={sub.id} className="hover:bg-slate-50/70 transition">
                            <td className="p-4 font-bold text-slate-900 text-sm">
                              {sub.studentName}
                            </td>
                            <td className="p-4 text-slate-700 font-semibold">
                              {quiz?.title || sub.quizId}
                            </td>
                            <td className="p-4 text-center font-bold text-slate-800">
                              {sub.score} / {sub.totalQuestions}
                            </td>
                            <td className="p-4 text-center">
                              <span className={`px-2.5 py-1 rounded-full font-black text-xs ${
                                sub.percentage >= 80 ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                                sub.percentage >= 60 ? 'bg-amber-100 text-amber-800 border border-amber-300' :
                                'bg-rose-100 text-rose-800 border border-rose-300'
                              }`}>
                                %{sub.percentage}
                              </span>
                            </td>
                            <td className="p-4 text-center text-slate-600 font-bold">
                              المحاولة {sub.attemptNumber}
                            </td>
                            <td className="p-4 text-center text-slate-500">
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
      </main>

      {/* ==================================================== */}
      {/* MODAL 1: CREATE / EDIT QUIZ (WITH FULL OPTIONS LIST) */}
      {/* ==================================================== */}
      {showCreateQuizModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
              <h2 className="text-xl font-black text-slate-900 font-['Cairo',sans-serif] flex items-center gap-2">
                {editingQuizId ? <Pencil className="w-5 h-5 text-blue-600" /> : <Plus className="w-5 h-5 text-amber-500" />}
                <span>{editingQuizId ? 'تعديل الاختبار والإعدادات' : 'إنشاء اختبار قدرات جديد'}</span>
              </h2>
              <button
                onClick={() => {
                  setShowCreateQuizModal(false);
                  setEditingQuizId(null);
                }}
                className="text-slate-400 hover:text-slate-700 cursor-pointer font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuiz} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  عنوان الاختبار <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={quizFormTitle}
                  onChange={e => setQuizFormTitle(e.target.value)}
                  placeholder="مثال: الاختبار التجريبي الأول - قسم التناظر والكمي"
                  required
                  className="w-full px-4 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-blue-600 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  وصف أو تعليمات الاختبار
                </label>
                <textarea
                  value={quizFormDesc}
                  onChange={e => setQuizFormDesc(e.target.value)}
                  placeholder="مثال: يرجى حل جميع الأسئلة خلال الوقت المحدد..."
                  rows={2}
                  className="w-full px-4 py-2 bg-white border-2 border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-blue-600 text-xs"
                />
              </div>

              {/* Security & Time Limit Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-amber-600" />
                    <span>كلمة المرور للدخول (اختياري)</span>
                  </label>
                  <input
                    type="text"
                    value={quizFormPassword}
                    onChange={e => setQuizFormPassword(e.target.value)}
                    placeholder="اتركه فارغاً إن كان عاماً"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-blue-600" />
                    <span>عدد المحاولات المسموحة</span>
                  </label>
                  <select
                    value={quizFormMaxAttempts}
                    onChange={e => setQuizFormMaxAttempts(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs font-bold"
                  >
                    <option value={1}>محاولة واحدة فقط (رسمي)</option>
                    <option value={2}>محاولتان</option>
                    <option value={3}>3 محاولات</option>
                    <option value={0}>محاولات غير محدودة (تدريبي)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>الوقت المحدد للاختبار</span>
                  </label>
                  <select
                    value={quizFormTimeLimit}
                    onChange={e => setQuizFormTimeLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs font-bold"
                  >
                    <option value={0}>بدون وقت محدد (مفتوح)</option>
                    <option value={5}>5 دقائق</option>
                    <option value={10}>10 دقائق</option>
                    <option value={15}>15 دقيقة</option>
                    <option value={30}>30 دقيقة</option>
                    <option value={45}>45 دقيقة</option>
                    <option value={60}>ساعة كاملة (60 دقيقة)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5 text-purple-600" />
                    <span>ظهور النتائج والإجابات بعد التسليم</span>
                  </label>
                  <select
                    value={quizFormShowResultsImmediately ? 'yes' : 'no'}
                    onChange={e => setQuizFormShowResultsImmediately(e.target.value === 'yes')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs font-bold"
                  >
                    <option value="yes">تظهر النتيجة للطالب فور الانتهاء مباشرة</option>
                    <option value="no">تُخفى النتيجة حتى يعتمدها المعلم لاحقاً</option>
                  </select>
                </div>
              </div>

              {/* Questions Picker with FULL OPTIONS SHOWN AS REQUESTED */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black text-slate-900">
                    اختر الأسئلة للاختبار (محدد حالياً: {quizFormSelectedQuestions.length} سؤال من أصل {questions.length})
                  </label>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">أو عشوائي:</span>
                    <input
                      type="number"
                      min={1}
                      max={questions.length}
                      value={randomSelectCount}
                      onChange={e => setRandomSelectCount(Number(e.target.value))}
                      className="w-14 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs text-center text-slate-900 font-bold"
                    />
                    <button
                      type="button"
                      onClick={handleRandomSelectQuestions}
                      className="px-2.5 py-1 bg-[#1777c5] hover:bg-[#1361a2] text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>اختيار عشوائي</span>
                    </button>
                  </div>
                </div>

                {/* Question List showing each question WITH ITS OPTIONS */}
                <div className="max-h-72 overflow-y-auto space-y-3 bg-slate-50 p-3 rounded-2xl border-2 border-slate-200">
                  {questions.map((q, qIndex) => {
                    const isChecked = quizFormSelectedQuestions.includes(q.id);
                    return (
                      <div
                        key={q.id}
                        className={`p-3.5 rounded-2xl border-2 transition ${
                          isChecked 
                            ? 'bg-blue-50/90 border-blue-500 shadow-sm' 
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            id={`q-check-${q.id}`}
                            onChange={() => {
                              if (isChecked) {
                                setQuizFormSelectedQuestions(prev => prev.filter(id => id !== q.id));
                              } else {
                                setQuizFormSelectedQuestions(prev => [...prev, q.id]);
                              }
                            }}
                            className="mt-1 w-4 h-4 rounded text-blue-600 focus:ring-0 cursor-pointer"
                          />
                          <div className="flex-1">
                            <label htmlFor={`q-check-${q.id}`} className="cursor-pointer block">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                                  {q.question_type === 'verbal_analogy' ? 'تناظر لفظي' :
                                   q.question_type === 'sentence_completion' ? 'إكمال الجمل' :
                                   q.question_type === 'contextual_error' ? 'الخطأ السياقي' :
                                   q.question_type === 'reading_comprehension' ? 'استيعاب المقروء' :
                                   q.question_type === 'quantitative' ? 'كمي' : q.question_type}
                                </span>
                                <span className="text-xs text-slate-500 font-semibold">{q.title}</span>
                              </div>
                              <p className="font-black text-slate-900 text-sm mb-2 leading-relaxed">
                                {q.content}
                              </p>
                            </label>

                            {/* Full Options Display for this question */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                              {q.options.map((opt, optIdx) => {
                                const isCorrect = (opt || '').trim() === (q.correct_answer || '').trim();
                                const letters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                                const letter = letters[optIdx] || `${optIdx + 1}`;
                                const cleanText = cleanOptionText(opt);

                                return (
                                  <div
                                    key={optIdx}
                                    className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border flex items-center justify-between ${
                                      isCorrect
                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                                        : 'bg-slate-100/70 border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5 truncate">
                                      <span className="font-bold text-slate-500">{letter}.</span>
                                      <span className="truncate">{cleanText}</span>
                                    </div>
                                    {isCorrect && (
                                      <span className="text-emerald-600 font-bold flex-shrink-0 mr-1 text-[11px]">✓ الإجابة</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateQuizModal(false);
                    setEditingQuizId(null);
                  }}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs shadow-md font-['Cairo',sans-serif] cursor-pointer"
                >
                  {editingQuizId ? 'حفظ تعديلات الاختبار' : 'حفظ ونشر الاختبار'}
                </button>
              </div>
            </form>
          </div>
        </div>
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

            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              يدعم الملف الصيغة المعتمدة:
              <code className="text-blue-900 font-mono text-[11px] block mt-1 bg-blue-50 p-2 rounded-lg border border-blue-100">
                [{`{"question_type": "...", "title": "...", "content": "...", "options": [...], "correct_answer": "..."}`}]
              </code>
            </p>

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
                  setUploadJsonText(e.target.value);
                  try {
                    const parsed = JSON.parse(e.target.value);
                    const list = Array.isArray(parsed) ? parsed : parsed.questions || [];
                    setUploadParsedQuestions(list);
                    setUploadError('');
                  } catch {
                    setUploadParsedQuestions([]);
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
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
              <div>
                <span className="text-xs text-blue-600 font-bold">ورقة إجابة الطالب</span>
                <h3 className="text-xl font-black text-slate-900 font-['Cairo',sans-serif]">
                  {viewingSubmission.studentName}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <span className="px-3 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-xl font-black text-sm">
                  %{viewingSubmission.percentage} ({viewingSubmission.score}/{viewingSubmission.totalQuestions})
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
              {questions
                .filter(q => {
                  const quiz = quizzes.find(qz => qz.id === viewingSubmission.quizId);
                  return quiz?.questionIds.includes(q.id);
                })
                .map((q, idx) => {
                  const studentAns = (viewingSubmission.answers[q.id] || '').trim();
                  const correctAns = (q.correct_answer || '').trim();
                  const isCorrect = studentAns === correctAns;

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
                          <span>{studentAns || 'لم يجب'}</span>
                        </div>

                        <div className="p-3 rounded-xl border bg-emerald-50 border-emerald-300 text-emerald-950 font-bold">
                          <span className="block opacity-75 mb-0.5 text-[11px]">الإجابة النموذجية:</span>
                          <span>{correctAns}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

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
    </div>
  );
};
