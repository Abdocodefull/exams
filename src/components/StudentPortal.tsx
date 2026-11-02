import React, { useState, useEffect, useMemo } from 'react';
import { BrandLogo, QudratLogoEmblem } from './BrandLogo';
import { GlossyCornerTubes } from './StudentHeroIllustration';
import { AppLoader } from './AppLoader';
import { Question, Quiz, StudentSubmission } from '../types';
import { 
  api, 
  cleanOptionText, 
  isAnswerCorrect, 
  resolveCorrectAnswerDisplay, 
  recalculateSubmissionScore 
} from '../services/api';
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle, 
  ArrowLeft, 
  ArrowRight, 
  Bookmark, 
  Check, 
  Sparkles, 
  Lock, 
  User, 
  RefreshCw, 
  FileText, 
  KeyRound, 
  BookOpen, 
  Award, 
  RotateCcw, 
  Eye, 
  CheckSquare,
  Maximize2,
  Minimize2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface StudentPortalProps {
  onOpenTeacherLogin: () => void;
  initialQuizId?: string | null;
}

export const StudentPortal: React.FC<StudentPortalProps> = ({ 
  onOpenTeacherLogin, 
  initialQuizId 
}) => {
  // Extract quiz ID from prop or directly from window.location.search
  const effectiveQuizId = useMemo(() => {
    if (initialQuizId) return initialQuizId;
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('quiz') || null;
    } catch {
      return null;
    }
  }, [initialQuizId]);

  // Navigation states: 'landing' | 'entry' | 'taking' | 'pending_results' | 'results'
  const [viewState, setViewState] = useState<'landing' | 'entry' | 'taking' | 'pending_results' | 'results'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (initialQuizId || params.get('quiz')) ? 'entry' : 'landing';
    } catch {
      return initialQuizId ? 'entry' : 'landing';
    }
  });

  // Active quiz data
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<Question[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);

  // Form states
  const [studentName, setStudentName] = useState<string>(() => {
    return localStorage.getItem('qudrat_saved_student_name') || '';
  });
  const [testCodeInput, setTestCodeInput] = useState(effectiveQuizId || '');
  const [quizPassword, setQuizPassword] = useState('');
  const [entryError, setEntryError] = useState('');
  const [loadingQuiz, setLoadingQuiz] = useState(false);

  // Previous Submissions detection for this student on the active quiz
  const [pastSubmissions, setPastSubmissions] = useState<StudentSubmission[]>([]);
  const [latestPastSubmission, setLatestPastSubmission] = useState<StudentSubmission | null>(null);

  // Test session state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<string, boolean>>({});
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [remainingTime, setRemainingTime] = useState<number | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  // Mobile passage height limit: 'quarter' (25%-30% of viewport) or 'half' (45%-50% of viewport)
  const [passageSizeMobile, setPassageSizeMobile] = useState<'quarter' | 'half'>('quarter');

  // Submission results
  const [submission, setSubmission] = useState<StudentSubmission | null>(null);
  const [isCheckingRelease, setIsCheckingRelease] = useState(false);

  // Unique student ID for attempt tracking
  const studentIdentifier = useMemo(() => {
    let id = localStorage.getItem('qudrat_student_uuid');
    if (!id) {
      id = `student-${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('qudrat_student_uuid', id);
    }
    return id;
  }, []);

  // If effectiveQuizId was provided via shared URL, load its details directly
  useEffect(() => {
    if (effectiveQuizId) {
      setViewState('entry');
      setTestCodeInput(effectiveQuizId);
      loadSpecificQuiz(effectiveQuizId);
    }
  }, [effectiveQuizId]);

  // Check past submissions whenever activeQuiz changes or studentName is typed
  useEffect(() => {
    if (activeQuiz?.id) {
      checkPastSubmissions(activeQuiz.id, studentName);
    }
  }, [activeQuiz?.id, studentName]);

  const checkPastSubmissions = async (quizId: string, name?: string) => {
    try {
      const subs = await api.getSubmissions(quizId);
      const targetName = (name || studentName).trim().toLowerCase();
      const matches = subs.filter(
        s => s.studentIdentifier === studentIdentifier || (targetName && s.studentName.trim().toLowerCase() === targetName)
      );
      matches.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
      setPastSubmissions(matches);
      setLatestPastSubmission(matches.length > 0 ? matches[0] : null);
    } catch {
      setPastSubmissions([]);
      setLatestPastSubmission(null);
    }
  };

  const loadSpecificQuiz = async (quizId: string) => {
    setLoadingQuiz(true);
    setEntryError('');
    setViewState('entry');
    try {
      const details = await api.getQuizById(quizId);
      if (details && details.quiz) {
        setActiveQuiz(details.quiz);
        setActiveQuestions(details.questions);
        setTestCodeInput(quizId);
        await checkPastSubmissions(quizId);
      } else {
        setEntryError('رابط الاختبار غير صحيح أو تم حذفه من قِبل المعلم');
      }
    } catch {
      setEntryError('تعذر جلب تفاصيل الاختبار');
    } finally {
      setLoadingQuiz(false);
    }
  };

  // Timer countdown during test
  useEffect(() => {
    let timer: any = null;
    if (viewState === 'taking') {
      timer = setInterval(() => {
        setDurationSeconds(prev => prev + 1);
        setRemainingTime(prev => {
          if (prev === null) return null;
          if (prev <= 1) {
            clearInterval(timer);
            submitTestAnswers();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [viewState, activeQuiz, answers]);

  // Click on "إبداء الأن" on landing page
  const handleLandingStart = () => {
    setEntryError('');
    setViewState('entry');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Open past submission review directly
  const handleReviewPreviousSubmission = async (targetSub?: StudentSubmission) => {
    const subToReview = targetSub || latestPastSubmission;
    if (!subToReview) return;

    setLoadingQuiz(true);
    try {
      const details = await api.getQuizById(subToReview.quizId);
      if (details && details.quiz) {
        setActiveQuiz(details.quiz);
        setActiveQuestions(details.questions);
        setSubmission(subToReview);
        setViewState('results');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setLoadingQuiz(false);
    }
  };

  // Verify and start the test
  const handleStartQuiz = async () => {
    setEntryError('');

    if (!studentName.trim()) {
      setEntryError('الرجاء إدخال اسمك الكريم للمتابعة');
      return;
    }

    // Save student name to localStorage for seamless identification
    localStorage.setItem('qudrat_saved_student_name', studentName.trim());

    // Determine target quiz ID
    let targetQuizId = activeQuiz?.id;
    if (!targetQuizId) {
      const cleanInput = testCodeInput.trim();
      if (!cleanInput) {
        setEntryError('الرجاء إدخال رمز أو رابط الاختبار الذي زودك به المعلم');
        return;
      }
      // Extract quiz ID if student pasted a full URL like "?quiz=..."
      if (cleanInput.includes('quiz=')) {
        const urlParams = new URLSearchParams(cleanInput.split('?')[1] || '');
        targetQuizId = urlParams.get('quiz') || cleanInput;
      } else {
        targetQuizId = cleanInput;
      }
    }

    setLoadingQuiz(true);
    try {
      const details = await api.getQuizById(targetQuizId);
      if (!details || !details.quiz) {
        setEntryError('رمز الاختبار غير صحيح. يرجى التأكد من الرابط الذي شاركه معك المعلم.');
        setLoadingQuiz(false);
        return;
      }

      const quiz = details.quiz;

      // Check password if set
      if (quiz.password && quiz.password.trim() !== '') {
        if (quizPassword.trim() !== quiz.password.trim()) {
          setEntryError('كلمة مرور الاختبار غير صحيحة');
          setLoadingQuiz(false);
          return;
        }
      }

      // Check student attempts limit
      const submissions = await api.getSubmissions(quiz.id);
      const studentAttempts = submissions.filter(
        s => s.studentIdentifier === studentIdentifier || s.studentName.trim().toLowerCase() === studentName.trim().toLowerCase()
      );

      if (quiz.maxAttempts > 0 && studentAttempts.length >= quiz.maxAttempts) {
        setEntryError(`عذراً، لقد استنفدت الحد الأقصى للمحاولات المسموح بها لهذا الاختبار (${quiz.maxAttempts} محاولة).`);
        setLoadingQuiz(false);
        return;
      }

      if (details.questions.length === 0) {
        setEntryError('هذا الاختبار لا يحتوي على أسئلة بعد');
        setLoadingQuiz(false);
        return;
      }

      let questionsToUse = [...details.questions];
      if (quiz.randomizeOrder) {
        questionsToUse.sort(() => Math.random() - 0.5);
      }

      setActiveQuiz(quiz);
      setActiveQuestions(questionsToUse);
      setCurrentQIndex(0);
      setAnswers({});
      setFlaggedQuestions({});
      setDurationSeconds(0);
      setRemainingTime(quiz.timeLimitMinutes > 0 ? quiz.timeLimitMinutes * 60 : null);
      setViewState('taking');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setEntryError('حدث خطأ أثناء تحميل الاختبار');
    } finally {
      setLoadingQuiz(false);
    }
  };

  // Option selection
  const handleSelectOption = (questionId: string, option: string) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: option
    }));
  };

  // Flag toggle
  const toggleFlag = (questionId: string) => {
    setFlaggedQuestions(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };

  // Submit test
  const submitTestAnswers = async () => {
    if (!activeQuiz) return;
    setShowConfirmModal(false);

    try {
      const result = await api.submitQuiz({
        quizId: activeQuiz.id,
        studentName: studentName.trim(),
        studentIdentifier,
        answers,
        durationSeconds
      });

      setSubmission(result.submission);

      if (result.quizReleased) {
        setViewState('results');
      } else {
        setViewState('pending_results');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      alert(err.message || 'حدث خطأ أثناء تسليم الاختبار');
    }
  };

  // Check if teacher has released results
  const checkReleaseStatus = async () => {
    if (!submission) return;
    setIsCheckingRelease(true);
    try {
      const submissions = await api.getSubmissions(submission.quizId);
      const found = submissions.find(s => s.id === submission.id);
      const currentQuiz = await api.getQuizById(submission.quizId);

      const isReleased = found?.releasedToStudent || currentQuiz?.quiz.resultsReleased || currentQuiz?.quiz.showResultsImmediately;

      if (isReleased) {
        setSubmission(prev => prev ? { ...prev, releasedToStudent: true } : null);
        setViewState('results');
      } else {
        setTimeout(() => {
          setIsCheckingRelease(false);
        }, 600);
      }
    } catch {
      setIsCheckingRelease(false);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getQuestionTypeBadge = (type: string) => {
    switch (type) {
      case 'verbal_analogy':
        return { label: 'تناظر لفظي', color: 'bg-amber-100 text-amber-800 border-amber-300' };
      case 'sentence_completion':
        return { label: 'إكمال الجمل', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
      case 'contextual_error':
        return { label: 'الخطأ السياقي', color: 'bg-rose-100 text-rose-800 border-rose-300' };
      case 'reading_comprehension':
        return { label: 'استيعاب المقروء', color: 'bg-indigo-100 text-indigo-800 border-indigo-300' };
      case 'quantitative':
        return { label: 'كمي ومسائل حسابية', color: 'bg-cyan-100 text-cyan-800 border-cyan-300' };
      default:
        return { label: 'قدرات عامة', color: 'bg-blue-100 text-blue-800 border-blue-300' };
    }
  };

  if (loadingQuiz) {
    return (
      <AppLoader
        fullScreen
        title="جارٍ تحميل الاختبار والأسئلة..."
        subtitle="يرجى الانتظار لحظات بينما نقوم بتجهيز ورقة الأسئلة والقطع الاستيعابية"
      />
    );
  }

  // ==============================================================
  // VIEW 1: CLEAN LANDING PAGE (ONLY HERO SECTION WITH USER LOGO)
  // ==============================================================
  if (viewState === 'landing') {
    return (
      <div className="relative min-h-screen w-full bg-[#1777c5] text-white flex flex-col justify-between overflow-hidden select-none">
        {/* 3D Glossy Corner Tubes */}
        <GlossyCornerTubes />

        {/* Top Header */}
        <header className="relative z-10 w-full px-6 py-5 flex flex-row items-center justify-between max-w-7xl mx-auto" dir="rtl">
          {/* Logo "قدراتك" on the Right */}
          <div className="flex items-center">
            <BrandLogo size="md" />
          </div>

          {/* Action button on Left */}
          <button
            onClick={onOpenTeacherLogin}
            className="text-xs sm:text-sm font-bold text-white/90 hover:text-white bg-white/15 hover:bg-white/25 backdrop-blur-md px-4 py-2 rounded-xl transition border border-white/25 cursor-pointer shadow-sm"
          >
            دخول المعلم / لوحة التحكم
          </button>
        </header>

        {/* Center Hero Content: Logo on Right, Headline & Buttons on Left */}
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 max-w-5xl mx-auto w-full py-8" dir="rtl">
          <div className="w-full flex flex-col md:flex-row items-center justify-between gap-8 md:gap-14">
            {/* Right Side: Logo & Emblem */}
            <div className="flex flex-col items-center md:items-start text-center md:text-right flex-shrink-0">
              <div className="transform hover:scale-105 transition duration-300 mb-3">
                <QudratLogoEmblem size={150} className="drop-shadow-[0_20px_35px_rgba(0,0,0,0.35)]" />
              </div>
              <span className="text-4xl sm:text-5xl font-black text-white font-['Cairo',sans-serif] tracking-tight drop-shadow-md">
                قُــدراتـك
              </span>
              <span className="text-xs sm:text-sm font-bold text-yellow-300 mt-1">
                نظام اختبارات القدرات الذكي
              </span>
            </div>

            {/* Left Side: Headline + Action Buttons */}
            <div className="flex-1 flex flex-col items-center md:items-start text-center md:text-right max-w-xl">
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white font-['Cairo',sans-serif] leading-tight sm:leading-snug drop-shadow-md mb-8">
                مرحبا بك في المكان اللذي
                <br />
                يتحقق فيه حلمك
              </h1>

              {/* Action Buttons on Left */}
              <div className="flex flex-col sm:flex-row items-center gap-4 w-full">
                {/* Primary Yellow Button: "إبداء الأن" */}
                <button
                  onClick={handleLandingStart}
                  className="w-full sm:w-auto flex-1 py-4 px-8 bg-amber-400 hover:bg-amber-300 text-slate-900 font-black text-xl rounded-2xl shadow-[0_10px_25px_rgba(251,191,36,0.45)] hover:shadow-[0_15px_30px_rgba(251,191,36,0.65)] transform hover:-translate-y-0.5 active:translate-y-0 transition duration-200 cursor-pointer font-['Cairo',sans-serif]"
                >
                  إبداء الأن
                </button>

                {/* Secondary Transparent Button: "لدي حساب بالفعل" */}
                <button
                  onClick={onOpenTeacherLogin}
                  className="w-full sm:w-auto flex-1 py-4 px-6 bg-white/10 hover:bg-white/20 text-white font-bold text-base rounded-2xl backdrop-blur-sm border-2 border-white/40 hover:border-white transition duration-200 cursor-pointer font-['Cairo',sans-serif]"
                >
                  لدي حساب بالفعل
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Clean Footer */}
        <footer className="relative z-10 py-4 text-center text-xs text-white/70">
          منصة قدراتك التعليمية • نظام إدارة واجتياز اختبارات القدرات العامة
        </footer>
      </div>
    );
  }

  // ==============================================================
  // VIEW 2: STUDENT TEST ENTRY (WITH PAST RESULT & REVIEW SUPPORT)
  // ==============================================================
  if (viewState === 'entry') {
    const isAttemptsMaxed = activeQuiz && activeQuiz.maxAttempts > 0 && pastSubmissions.length >= activeQuiz.maxAttempts;

    return (
      <div className="relative min-h-screen w-full bg-[#1777c5] flex flex-col items-center justify-center p-4">
        <GlossyCornerTubes />

        {/* Top bar */}
        <div className="relative z-10 mb-5 flex items-center justify-between w-full max-w-md">
          <button
            onClick={() => setViewState('landing')}
            className="flex items-center gap-1 text-white bg-white/20 px-3.5 py-2 rounded-xl text-xs font-bold transition border border-white/30 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 ml-1" />
            الرئيسية
          </button>
          <BrandLogo size="sm" />
        </div>

        {/* Entry Card */}
        <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-slate-800 border-4 border-yellow-400">
          <div className="text-center mb-5">
            <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 mb-2 shadow-inner">
              <Sparkles className="w-8 h-8" />
            </span>
            <h2 className="text-2xl font-black text-slate-900 font-['Cairo',sans-serif]">
              {latestPastSubmission ? 'بيانات الاختبار ومراجعة النتيجة' : 'دخول الاختبار'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {latestPastSubmission ? 'يمكنك مراجعة إجاباتك السابقة أو بدء محاولة جديدة' : 'أدخل اسمك الكريم للبدء في حل الاختبار'}
            </p>
          </div>

          {entryError && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{entryError}</span>
            </div>
          )}

          {/* ============================================================== */}
          {/* PAST SUBMISSION HIGHLIGHT CARD IF TAKEN BEFORE                */}
          {/* ============================================================== */}
          {latestPastSubmission && activeQuiz && (
            <div className="mb-5 bg-gradient-to-br from-amber-50 to-blue-50/80 border-2 border-amber-300 rounded-2xl p-4 shadow-sm space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="bg-amber-400 text-slate-950 text-[11px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  <span>نتيجة آخر محاولة لك</span>
                </span>
                <span className="text-[11px] text-slate-500 font-semibold">
                  المحاولة {latestPastSubmission.attemptNumber} {activeQuiz.maxAttempts > 0 ? `من ${activeQuiz.maxAttempts}` : ''}
                </span>
              </div>

              {(() => {
                const pastVerified = recalculateSubmissionScore(latestPastSubmission, activeQuestions);
                return (
                  <div className="flex items-center justify-between bg-white/90 p-3 rounded-xl border border-amber-200">
                    <div>
                      <span className="text-2xl font-black text-slate-900 font-['Cairo',sans-serif]">
                        %{pastVerified.percentage}
                      </span>
                      <span className="text-xs text-slate-600 font-bold block">
                        ({pastVerified.score} من {pastVerified.totalQuestions} إجابة صحيحة)
                      </span>
                    </div>
                    <div className="text-left text-xs text-slate-500 font-semibold space-y-0.5">
                      <div>⏱️ {formatTime(latestPastSubmission.durationSeconds)}</div>
                      <div>📅 {new Date(latestPastSubmission.submittedAt).toLocaleDateString('ar-SA')}</div>
                    </div>
                  </div>
                );
              })()}

              {/* Primary Action 1: Open Detailed Questions & Answers Review */}
              <button
                type="button"
                onClick={() => handleReviewPreviousSubmission(latestPastSubmission)}
                className="w-full py-3 bg-[#1777c5] hover:bg-[#1361a2] text-white font-black text-sm rounded-xl transition flex items-center justify-center gap-2 shadow-md cursor-pointer font-['Cairo',sans-serif]"
              >
                <FileText className="w-4 h-4" />
                <span>🔍 فتح مراجعة الأسئلة وإجاباتك النموذجية</span>
              </button>

              {isAttemptsMaxed && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-center text-xs text-rose-800 font-bold">
                  لقد استنفدت الحد الأقصى للمحاولات المسموح بها لهذا الاختبار ({activeQuiz.maxAttempts} محاولة).
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            {/* Student Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                اسم الطالب / الطالبة <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={studentName}
                  onChange={e => setStudentName(e.target.value)}
                  placeholder="مثال: أحمد محمد الشهري"
                  className="w-full px-4 py-3 pr-10 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-blue-600 transition text-slate-800 font-semibold text-sm"
                />
                <User className="w-5 h-5 text-slate-400 absolute right-3 top-3.5" />
              </div>
            </div>

            {/* If quiz is pre-selected via link: Show locked info only */}
            {activeQuiz ? (
              <div className="bg-blue-50/80 rounded-2xl p-4 border border-blue-100 text-xs text-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
                    الاختبار المخصص لك:
                  </span>
                  <span className="text-slate-500 font-bold">{activeQuiz.questionIds.length} سؤال</span>
                </div>
                <p className="font-black text-blue-950 text-base">{activeQuiz.title}</p>
                {activeQuiz.description && (
                  <p className="text-slate-600">{activeQuiz.description}</p>
                )}
                <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                  <span className="bg-white border border-blue-200 text-blue-800 px-2 py-0.5 rounded-md font-bold">
                    {activeQuiz.timeLimitMinutes > 0 ? `${activeQuiz.timeLimitMinutes} دقيقة` : 'وقت مفتوح'}
                  </span>
                  <span className="bg-white border border-blue-200 text-blue-800 px-2 py-0.5 rounded-md font-bold">
                    {activeQuiz.maxAttempts > 0 ? `${activeQuiz.maxAttempts} محاولة مسموحة` : 'محاولات مفتوحة'}
                  </span>
                  {activeQuiz.showAnswerImmediatelyOnSelect && (
                    <span className="bg-amber-100 border border-amber-300 text-amber-900 px-2 py-0.5 rounded-md font-bold flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-600" />
                      تدريب فوري
                    </span>
                  )}
                </div>

                {api.isAdminLoggedIn() && (
                  <div className="pt-2.5 mt-1 border-t border-blue-200/60 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-600 font-bold">معلم مسجل:</span>
                    <button
                      type="button"
                      onClick={() => {
                        const url = new URL(window.location.href);
                        url.searchParams.set('admin', 'true');
                        url.searchParams.set('openboard', 'true');
                        url.searchParams.set('boardQuiz', activeQuiz.id);
                        window.location.href = url.toString();
                      }}
                      className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs transition cursor-pointer shadow-xs whitespace-nowrap"
                    >
                      فتح هذا الاختبار في السبورة فوراً 🚀
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* If no quiz link provided: ask for Test Code or Link */
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  رمز أو رابط الاختبار <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={testCodeInput}
                    onChange={e => setTestCodeInput(e.target.value)}
                    placeholder="ألصق رابط الاختبار أو أدخل رمزه هنا..."
                    className="w-full px-4 py-3 pr-10 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-blue-600 transition text-slate-800 font-semibold text-sm direction-ltr text-right"
                  />
                  <KeyRound className="w-5 h-5 text-slate-400 absolute right-3 top-3.5" />
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  يرجى استخدام الرابط أو الرمز الذي تم تزويدك به من قِبل المعلم
                </span>
              </div>
            )}

            {/* Password input if quiz is protected */}
            {activeQuiz?.password && activeQuiz.password.trim() !== '' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  كلمة مرور الاختبار <span className="text-amber-600 font-normal">(مطلوبة من المعلم)</span>
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={quizPassword}
                    onChange={e => setQuizPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور لدخول الاختبار"
                    className="w-full px-4 py-3 pr-10 rounded-xl border-2 border-slate-200 focus:outline-none focus:border-amber-500 transition text-sm font-semibold"
                  />
                  <Lock className="w-5 h-5 text-amber-500 absolute right-3 top-3.5" />
                </div>
              </div>
            )}

            {/* Start / Retry Button */}
            {!isAttemptsMaxed && (
              <button
                onClick={handleStartQuiz}
                disabled={loadingQuiz}
                className="w-full mt-4 py-4 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-900 font-black text-lg rounded-2xl shadow-lg hover:shadow-xl transition transform hover:-translate-y-0.5 font-['Cairo',sans-serif] cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{loadingQuiz ? 'جاري التحقق...' : (latestPastSubmission ? '🔄 بدء محاولة جديدة للاختبار' : 'انطلاق للاختبار')}</span>
                <Sparkles className="w-5 h-5 text-slate-900" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==============================================================
  // VIEW 3: TAKING THE QUIZ (PERMANENT QUESTION MAP ALWAYS VISIBLE)
  // ==============================================================
  if (viewState === 'taking' && activeQuiz && activeQuestions.length > 0) {
    const currentQ = activeQuestions[currentQIndex];
    const totalQ = activeQuestions.length;
    const isFlagged = Boolean(flaggedQuestions[currentQ.id]);
    const answeredCount = Object.keys(answers).length;
    const flaggedCount = Object.values(flaggedQuestions).filter(Boolean).length;
    const badge = getQuestionTypeBadge(currentQ.question_type);

    return (
      <div className="min-h-screen bg-[#f3f7fc] text-slate-800 flex flex-col select-none">
        {/* Top Exam Header Bar */}
        <header className="bg-white border-b-2 border-blue-100 px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-sm">
          {/* Quiz Title & Question Counter */}
          <div className="flex items-center gap-3">
            <span className="font-black text-blue-900 text-base sm:text-lg font-['Cairo',sans-serif]">
              {activeQuiz.title}
            </span>
            <span className="bg-blue-50 text-blue-700 text-xs font-bold px-3 py-1 rounded-full border border-blue-200">
              السؤال {currentQIndex + 1} من {totalQ}
            </span>
          </div>

          {/* Right Actions: Instant Badge + Timer + Submit Button */}
          <div className="flex items-center gap-3">
            {activeQuiz?.showAnswerImmediatelyOnSelect && (
              <span className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-950 border border-amber-300 rounded-xl text-xs font-black">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>تدريب فوري مع الإجابات</span>
              </span>
            )}

            {remainingTime !== null && (
              <div className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-sm font-mono font-bold ${
                remainingTime < 120 
                  ? 'bg-rose-100 text-rose-700 border border-rose-300 animate-pulse' 
                  : 'bg-amber-100 text-amber-900 border border-amber-300'
              }`}>
                <Clock className="w-4 h-4 text-amber-700" />
                <span>{formatTime(remainingTime)}</span>
              </div>
            )}

            <button
              onClick={() => setShowConfirmModal(true)}
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm px-4 py-2 rounded-xl transition shadow-sm font-['Cairo',sans-serif] cursor-pointer"
            >
              تسليم
            </button>
          </div>
        </header>

        {/* Progress Bar */}
        <div className="w-full bg-slate-200 h-2">
          <div
            className="bg-gradient-to-r from-blue-600 via-indigo-600 to-amber-400 h-full transition-all duration-300"
            style={{ width: `${((currentQIndex + 1) / totalQ) * 100}%` }}
          />
        </div>

        {/* ============================================================== */}
        {/* MOBILE/TABLET PERMANENT QUESTION NAVIGATION STRIP (< lg)       */}
        {/* ============================================================== */}
        <div className="lg:hidden bg-white border-b border-blue-100 p-2.5 px-4 sticky top-[57px] z-20 shadow-xs flex items-center gap-2 overflow-x-auto">
          <span className="text-[11px] font-black text-slate-700 whitespace-nowrap pl-1">
            الأسئلة ({answeredCount}/{totalQ}):
          </span>
          <div className="flex items-center gap-1.5 flex-nowrap">
            {activeQuestions.map((q, idx) => {
              const isCurrent = idx === currentQIndex;
              const answered = Boolean(answers[q.id]);
              const flagged = Boolean(flaggedQuestions[q.id]);

              let chipStyle = 'bg-slate-100 text-slate-700 border-slate-200';
              if (answered) chipStyle = 'bg-emerald-100 text-emerald-900 border-emerald-300 font-bold';
              if (flagged) chipStyle = 'bg-amber-100 text-amber-900 border-amber-300 font-bold';
              if (isCurrent) chipStyle += ' ring-2 ring-blue-600 bg-blue-600 text-white border-blue-700 shadow-sm';

              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentQIndex(idx)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold border flex items-center justify-center flex-shrink-0 transition cursor-pointer ${chipStyle}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* ============================================================== */}
        {/* MAIN TEST WORKSPACE (DUAL PANE: QUESTION + PERMANENT MAP)      */}
        {/* ============================================================== */}
        <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6 items-start">
          
          {/* MAIN QUESTION WORKSPACE (RIGHT SIDE ON RTL) */}
          <main className="flex-1 w-full flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              {/* Question Header Card */}
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${badge.color}`}>
                  {badge.label}
                </span>

                <button
                  onClick={() => toggleFlag(currentQ.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    isFlagged
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isFlagged ? 'fill-amber-500 text-amber-500' : 'text-slate-400'}`} />
                  <span>{isFlagged ? 'محدد للمراجعة' : 'تحديد للمراجعة'}</span>
                </button>
              </div>

              {/* Reading Comprehension Passage & Question Layout */}
              {currentQ.passage && currentQ.passage.trim() !== '' ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start">
                  {/* Right Column (اليمين): النص القرائي / القطعة - محدد الحجم على الهاتف لربع أو نصف الشاشة */}
                  <div className={`md:col-span-6 bg-white rounded-2xl md:rounded-3xl p-4 sm:p-5 md:p-7 border-2 border-indigo-200 shadow-sm sticky top-14 md:top-20 z-10 flex flex-col transition-all duration-200 ${
                    passageSizeMobile === 'half'
                      ? 'max-h-[46vh]'
                      : 'max-h-[26vh] sm:max-h-[30vh]'
                  } md:max-h-[calc(100vh-140px)]`}>
                    <div className="flex items-center justify-between gap-2 pb-2.5 md:pb-3.5 mb-2 md:mb-3 border-b border-indigo-100 flex-shrink-0">
                      <div className="flex items-center gap-2 text-indigo-900 font-black text-xs sm:text-sm md:text-base font-['Cairo',sans-serif]">
                        <BookOpen className="w-4 h-4 md:w-5 md:h-5 text-indigo-600 flex-shrink-0" />
                        <span>النص القرائي (القطعة)</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* Mobile size toggle (ربع / نصف الصفحة لكيلا تحجب الصفحة كاملة) */}
                        <button
                          type="button"
                          onClick={() => setPassageSizeMobile(prev => prev === 'quarter' ? 'half' : 'quarter')}
                          className="md:hidden flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 transition cursor-pointer"
                          title="تغيير ارتفاع القطعة على الهاتف"
                        >
                          {passageSizeMobile === 'quarter' ? (
                            <>
                              <Maximize2 className="w-3 h-3 text-indigo-600" />
                              <span>توسيع (نصف الشاشة)</span>
                            </>
                          ) : (
                            <>
                              <Minimize2 className="w-3 h-3 text-indigo-600" />
                              <span>تصغير (ربع الشاشة)</span>
                            </>
                          )}
                        </button>

                        <span className="hidden sm:inline-block text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                          استيعاب المقروء
                        </span>
                      </div>
                    </div>

                    {/* Scrollable text container */}
                    <div className="flex-1 overflow-y-auto pl-1 pr-0.5 text-slate-800 text-xs sm:text-sm md:text-base leading-relaxed sm:leading-loose font-medium select-text space-y-2.5">
                      {currentQ.passage.split('\n').filter(p => p.trim() !== '').map((para, pIdx) => (
                        <p key={pIdx} className="leading-relaxed sm:leading-loose">
                          {para}
                        </p>
                      ))}
                    </div>

                    {/* Mobile scroll hint footer */}
                    <div className="md:hidden pt-1.5 mt-1 border-t border-indigo-50 flex items-center justify-between text-[10px] text-indigo-600 font-bold flex-shrink-0">
                      <span>مرّر لقراءة باقي القطعة ↕</span>
                      <span className="text-slate-400">
                        {passageSizeMobile === 'quarter' ? 'ارتفاع: ربع الصفحة' : 'ارتفاع: نصف الصفحة'}
                      </span>
                    </div>
                  </div>

                  {/* Left Column (اليسار): نص السؤال والخيارات والتوضيح */}
                  <div className="md:col-span-6 space-y-4 md:space-y-6">
                    {/* Question Stem */}
                    <div className="bg-white rounded-2xl md:rounded-3xl p-4 sm:p-6 md:p-8 border-2 border-blue-100 shadow-md">
                      <span className="text-xs font-extrabold text-blue-600 uppercase tracking-wider block mb-1.5 md:mb-2">
                        نص السؤال:
                      </span>
                      <h2 className="text-base sm:text-lg md:text-xl font-bold text-slate-900 font-['Cairo',sans-serif] leading-relaxed">
                        {currentQ.content}
                      </h2>
                    </div>

                    {/* Options List */}
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 block mb-1">
                          اختر الإجابة الصحيحة:
                        </span>
                        {activeQuiz?.showAnswerImmediatelyOnSelect && answers[currentQ.id] && (
                          <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-200">
                            تم التحقق من الإجابة فورياً
                          </span>
                        )}
                      </div>

                      {currentQ.options.map((rawOption, optIdx) => {
                        const selectedOption = answers[currentQ.id];
                        const hasAnswered = Boolean(selectedOption);
                        const isSelected = selectedOption === rawOption;
                        const isInstantMode = Boolean(activeQuiz?.showAnswerImmediatelyOnSelect);
                        
                        const isThisOptionCorrect = isAnswerCorrect(rawOption, currentQ.correct_answer, currentQ.options);

                        const optionLetters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                        const letter = optionLetters[optIdx] || `${optIdx + 1}`;
                        const cleanText = cleanOptionText(rawOption);

                        let optionStyle = 'bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-slate-800';
                        let letterStyle = 'bg-slate-100 text-slate-700';
                        let indicatorContent = <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition ${isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300'}`}>{isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}</div>;

                        if (isInstantMode && hasAnswered) {
                          if (isSelected) {
                            if (isThisOptionCorrect) {
                              // Selected & Correct
                              optionStyle = 'bg-emerald-50/90 border-emerald-500 text-emerald-950 shadow-md ring-2 ring-emerald-500/20';
                              letterStyle = 'bg-emerald-600 text-white font-black shadow-sm';
                              indicatorContent = (
                                <div className="flex items-center gap-1.5 bg-emerald-100 text-emerald-800 px-3 py-1 rounded-xl text-xs font-black border border-emerald-300">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  <span>إجابة صحيحة! ✓</span>
                                </div>
                              );
                            } else {
                              // Selected & Incorrect
                              optionStyle = 'bg-rose-50/90 border-rose-500 text-rose-950 shadow-md ring-2 ring-rose-500/20';
                              letterStyle = 'bg-rose-600 text-white font-black shadow-sm';
                              indicatorContent = (
                                <div className="flex items-center gap-1.5 bg-rose-100 text-rose-800 px-3 py-1 rounded-xl text-xs font-black border border-rose-300">
                                  <XCircle className="w-4 h-4 text-rose-600" />
                                  <span>إجابة خاطئة ✗</span>
                                </div>
                              );
                            }
                          } else if (isThisOptionCorrect) {
                            // Not selected, but this is the actual correct answer!
                            optionStyle = 'bg-emerald-50/70 border-emerald-400 text-emerald-950 border-dashed';
                            letterStyle = 'bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold';
                            indicatorContent = (
                              <div className="flex items-center gap-1.5 bg-emerald-100 text-emerald-900 px-3 py-1 rounded-xl text-xs font-black border border-emerald-300">
                                <Check className="w-4 h-4 text-emerald-600" />
                                <span>الإجابة النموذجية الصحيحة</span>
                              </div>
                            );
                          } else {
                            // Other option
                            optionStyle = 'bg-slate-50/50 border-slate-200 text-slate-400 opacity-60';
                            letterStyle = 'bg-slate-100 text-slate-400';
                            indicatorContent = <div className="w-6 h-6 rounded-full border-2 border-slate-200" />;
                          }
                        } else {
                          // Standard mode
                          if (isSelected) {
                            optionStyle = 'bg-blue-50/80 border-blue-600 text-blue-950 shadow-md ring-1 ring-blue-600';
                            letterStyle = 'bg-amber-400 text-slate-950 shadow-sm';
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            onClick={() => handleSelectOption(currentQ.id, rawOption)}
                            className={`w-full text-right p-3.5 sm:p-4 rounded-2xl border-2 transition-all flex items-center justify-between cursor-pointer ${optionStyle}`}
                          >
                            <div className="flex items-center gap-3 sm:gap-4 flex-1">
                              <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm transition ${letterStyle}`}>
                                {letter}
                              </span>
                              <span className="text-sm sm:text-base font-bold">
                                {cleanText}
                              </span>
                            </div>

                            <div>
                              {indicatorContent}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Instant Mode Explanation & Feedback Card */}
                    {activeQuiz?.showAnswerImmediatelyOnSelect && answers[currentQ.id] && (
                      <div className="p-4 sm:p-5 rounded-3xl border-2 transition-all animate-in fade-in slide-in-from-top-2 bg-gradient-to-r from-amber-50/90 to-blue-50/90 border-amber-300 shadow-md space-y-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-sm flex-shrink-0">
                              <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                              <h4 className="font-black text-slate-900 text-sm font-['Cairo',sans-serif]">
                                {isAnswerCorrect(answers[currentQ.id], currentQ.correct_answer, currentQ.options)
                                  ? 'إجابة صحيحة! أحسنت وممتاز 🎉'
                                  : 'توضيح الإجابة النموذجية 💡'}
                              </h4>
                              <span className="text-xs text-slate-600 font-semibold">
                                الإجابة الصحيحة هي: <strong className="text-emerald-800 font-black">{resolveCorrectAnswerDisplay(currentQ.correct_answer, currentQ.options)}</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        {currentQ.explanation && currentQ.explanation.trim() !== '' && (
                          <div className="p-3.5 bg-white/95 rounded-2xl border border-amber-200 text-xs sm:text-sm text-slate-800 leading-relaxed font-medium shadow-2xs">
                            <span className="text-amber-900 font-bold block mb-1">طريقة الحل والتوضيح:</span>
                            <p>{currentQ.explanation}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Standard Single Column Layout for Questions Without Passage */
                <>
                  {/* Question Stem */}
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-blue-100 shadow-md">
                    <span className="text-xs font-extrabold text-blue-600 uppercase tracking-wider block mb-2">
                      نص السؤال:
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-['Cairo',sans-serif] leading-relaxed">
                      {currentQ.content}
                    </h2>
                  </div>

                  {/* Options List */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 block mb-1">
                        اختر الإجابة الصحيحة:
                      </span>
                      {activeQuiz?.showAnswerImmediatelyOnSelect && answers[currentQ.id] && (
                        <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-200">
                          تم التحقق من الإجابة فورياً
                        </span>
                      )}
                    </div>

                    {currentQ.options.map((rawOption, optIdx) => {
                      const selectedOption = answers[currentQ.id];
                      const hasAnswered = Boolean(selectedOption);
                      const isSelected = selectedOption === rawOption;
                      const isInstantMode = Boolean(activeQuiz?.showAnswerImmediatelyOnSelect);
                      
                      const isThisOptionCorrect = isAnswerCorrect(rawOption, currentQ.correct_answer, currentQ.options);

                      const optionLetters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                      const letter = optionLetters[optIdx] || `${optIdx + 1}`;
                      const cleanText = cleanOptionText(rawOption);

                      let optionStyle = 'bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-slate-800';
                      let letterStyle = 'bg-slate-100 text-slate-700';
                      let indicatorContent = <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition ${isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300'}`}>{isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}</div>;

                      if (isInstantMode && hasAnswered) {
                        if (isSelected) {
                          if (isThisOptionCorrect) {
                            // Selected & Correct
                            optionStyle = 'bg-emerald-50/90 border-emerald-500 text-emerald-950 shadow-md ring-2 ring-emerald-500/20';
                            letterStyle = 'bg-emerald-600 text-white font-black shadow-sm';
                            indicatorContent = (
                              <div className="flex items-center gap-1.5 bg-emerald-100 text-emerald-800 px-3 py-1 rounded-xl text-xs font-black border border-emerald-300">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span>إجابة صحيحة! ✓</span>
                              </div>
                            );
                          } else {
                            // Selected & Incorrect
                            optionStyle = 'bg-rose-50/90 border-rose-500 text-rose-950 shadow-md ring-2 ring-rose-500/20';
                            letterStyle = 'bg-rose-600 text-white font-black shadow-sm';
                            indicatorContent = (
                              <div className="flex items-center gap-1.5 bg-rose-100 text-rose-800 px-3 py-1 rounded-xl text-xs font-black border border-rose-300">
                                <XCircle className="w-4 h-4 text-rose-600" />
                                <span>إجابة خاطئة ✗</span>
                              </div>
                            );
                          }
                        } else if (isThisOptionCorrect) {
                          // Not selected, but this is the actual correct answer!
                          optionStyle = 'bg-emerald-50/70 border-emerald-400 text-emerald-950 border-dashed';
                          letterStyle = 'bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold';
                          indicatorContent = (
                            <div className="flex items-center gap-1.5 bg-emerald-100 text-emerald-900 px-3 py-1 rounded-xl text-xs font-black border border-emerald-300">
                              <Check className="w-4 h-4 text-emerald-600" />
                              <span>الإجابة النموذجية الصحيحة</span>
                            </div>
                          );
                        } else {
                          // Other option
                          optionStyle = 'bg-slate-50/50 border-slate-200 text-slate-400 opacity-60';
                          letterStyle = 'bg-slate-100 text-slate-400';
                          indicatorContent = <div className="w-6 h-6 rounded-full border-2 border-slate-200" />;
                        }
                      } else {
                        // Standard mode
                        if (isSelected) {
                          optionStyle = 'bg-blue-50/80 border-blue-600 text-blue-950 shadow-md ring-1 ring-blue-600';
                          letterStyle = 'bg-amber-400 text-slate-950 shadow-sm';
                        }
                      }

                      return (
                        <button
                          key={optIdx}
                          onClick={() => handleSelectOption(currentQ.id, rawOption)}
                          className={`w-full text-right p-4 sm:p-5 rounded-2xl border-2 transition-all flex items-center justify-between cursor-pointer ${optionStyle}`}
                        >
                          <div className="flex items-center gap-3 sm:gap-4 flex-1">
                            <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm transition ${letterStyle}`}>
                              {letter}
                            </span>
                            <span className="text-base sm:text-lg font-bold">
                              {cleanText}
                            </span>
                          </div>

                          <div>
                            {indicatorContent}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Instant Mode Explanation & Feedback Card */}
                  {activeQuiz?.showAnswerImmediatelyOnSelect && answers[currentQ.id] && (
                    <div className="p-5 sm:p-6 rounded-3xl border-2 transition-all animate-in fade-in slide-in-from-top-2 bg-gradient-to-r from-amber-50/90 to-blue-50/90 border-amber-300 shadow-md space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-sm flex-shrink-0">
                            <Sparkles className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="font-black text-slate-900 text-sm sm:text-base font-['Cairo',sans-serif]">
                              {isAnswerCorrect(answers[currentQ.id], currentQ.correct_answer, currentQ.options)
                                ? 'إجابة صحيحة! أحسنت وممتاز 🎉'
                                : 'توضيح الإجابة النموذجية 💡'}
                            </h4>
                            <span className="text-xs text-slate-600 font-semibold">
                              الإجابة الصحيحة هي: <strong className="text-emerald-800 font-black">{resolveCorrectAnswerDisplay(currentQ.correct_answer, currentQ.options)}</strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      {currentQ.explanation && currentQ.explanation.trim() !== '' && (
                        <div className="p-4 bg-white/95 rounded-2xl border border-amber-200 text-xs sm:text-sm text-slate-800 leading-relaxed font-medium shadow-2xs">
                          <span className="text-amber-900 font-bold block mb-1">طريقة الحل والتوضيح:</span>
                          <p>{currentQ.explanation}</p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bottom Navigation */}
            <div className="pt-6 pb-4 flex items-center justify-between gap-4">
              <button
                onClick={() => setCurrentQIndex(prev => Math.max(0, prev - 1))}
                disabled={currentQIndex === 0}
                className="px-5 py-3 rounded-2xl bg-white border-2 border-slate-200 hover:border-slate-300 text-slate-700 font-bold transition disabled:opacity-30 disabled:pointer-events-none flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <ArrowRight className="w-5 h-5 ml-1" />
                <span>السابق</span>
              </button>

              {currentQIndex < totalQ - 1 ? (
                <button
                  onClick={() => setCurrentQIndex(prev => Math.min(totalQ - 1, prev + 1))}
                  className="px-8 py-3 rounded-2xl bg-[#1777c5] hover:bg-[#1361a2] text-white font-extrabold transition flex items-center gap-2 shadow-md cursor-pointer font-['Cairo',sans-serif]"
                >
                  <span>التالي</span>
                  <ArrowLeft className="w-5 h-5 mr-1" />
                </button>
              ) : (
                <button
                  onClick={() => setShowConfirmModal(true)}
                  className="px-8 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-base transition flex items-center gap-2 shadow-lg cursor-pointer font-['Cairo',sans-serif]"
                >
                  <span>مراجعة وتسليم الاختبار</span>
                  <CheckCircle2 className="w-5 h-5" />
                </button>
              )}
            </div>
          </main>

          {/* ============================================================== */}
          {/* DESKTOP PERMANENT QUESTION MAP SIDEBAR (ALWAYS VISIBLE >= lg)  */}
          {/* ============================================================== */}
          <aside className="hidden lg:block w-80 bg-white border-2 border-slate-200 rounded-3xl p-5 sticky top-20 shadow-md space-y-4 flex-shrink-0">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-900 text-sm font-['Cairo',sans-serif] flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4 text-blue-600" />
                <span>خريطة الأسئلة</span>
              </h3>
              <span className="bg-blue-50 text-blue-700 font-black text-xs px-2.5 py-0.5 rounded-full border border-blue-200">
                {answeredCount} من {totalQ} مجاب
              </span>
            </div>

            {/* Progress indicator */}
            <div className="space-y-1.5">
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                <div 
                  className="bg-blue-600 h-full transition-all duration-300"
                  style={{ width: `${(answeredCount / totalQ) * 100}%` }}
                />
              </div>
            </div>

            {/* Status Legend */}
            <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"/>
                <span>مجاب ({answeredCount})</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"/>
                <span>مراجع ({flaggedCount})</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block"/>
                <span>السؤال الحالي</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block"/>
                <span>متبقي ({totalQ - answeredCount})</span>
              </span>
            </div>

            {/* Questions Grid Matrix */}
            <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto pl-1">
              {activeQuestions.map((q, idx) => {
                const isCurrent = idx === currentQIndex;
                const answered = Boolean(answers[q.id]);
                const flagged = Boolean(flaggedQuestions[q.id]);

                let btnStyle = 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50';
                if (answered) btnStyle = 'bg-emerald-100 text-emerald-900 border-emerald-300 font-black';
                if (flagged) btnStyle = 'bg-amber-100 text-amber-900 border-amber-300 font-black';
                if (isCurrent) btnStyle += ' ring-2 ring-blue-600 bg-blue-600 text-white font-black shadow-md border-blue-700';

                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQIndex(idx)}
                    className={`h-10 rounded-xl text-xs font-bold border flex items-center justify-center transition cursor-pointer relative ${btnStyle}`}
                    title={`السؤال ${idx + 1}`}
                  >
                    {idx + 1}
                    {flagged && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 absolute top-1 right-1" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Actions */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <button
                onClick={() => toggleFlag(currentQ.id)}
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  isFlagged
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isFlagged ? 'fill-amber-500 text-amber-500' : ''}`} />
                <span>{isFlagged ? 'إلغاء تحديد للمراجعة' : 'تحديد السؤال للمراجعة'}</span>
              </button>

              <button
                onClick={() => setShowConfirmModal(true)}
                className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl transition shadow-sm cursor-pointer font-['Cairo',sans-serif]"
              >
                تسليم الاختبار وإنهاء
              </button>
            </div>
          </aside>

        </div>

        {/* Confirmation Modal */}
        {showConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full text-center shadow-2xl border-4 border-yellow-400">
              <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-2 font-['Cairo',sans-serif]">
                هل أنت جاهز لتسليم الاختبار؟
              </h3>
              <p className="text-sm text-slate-600 mb-6">
                لقد أجبت على <strong className="text-blue-700 font-black">{answeredCount}</strong> من أصل <strong className="text-slate-900 font-black">{totalQ}</strong> سؤال.
                {answeredCount < totalQ && (
                  <span className="block mt-2 text-rose-600 font-bold">
                    (تنبيه: يوجد {totalQ - answeredCount} أسئلة لم تجب عليها!)
                  </span>
                )}
              </p>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowConfirmModal(false)}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                >
                  العودة للحل
                </button>
                <button
                  onClick={submitTestAnswers}
                  className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black transition shadow-md cursor-pointer font-['Cairo',sans-serif]"
                >
                  تأكيد التسليم الآن
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==============================================================
  // VIEW 4: PENDING RESULTS SCREEN (Teacher Hidden)
  // ==============================================================
  if (viewState === 'pending_results' && submission) {
    return (
      <div className="relative min-h-screen w-full bg-[#1777c5] flex flex-col items-center justify-center p-4">
        <GlossyCornerTubes />

        <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl p-8 sm:p-10 text-center text-slate-800 border-4 border-yellow-400">
          <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-6 shadow-inner">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <h2 className="text-3xl font-black text-slate-900 font-['Cairo',sans-serif] mb-2">
            تم تسليم إجابتك بنجاح!
          </h2>

          <p className="text-lg font-bold text-blue-700 mb-4">
            أحسنت يا {submission.studentName} 🎉
          </p>

          <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-5 mb-6 text-slate-700 text-sm leading-relaxed text-right">
            <p className="font-bold text-amber-900 mb-1">
              إعلان النتائج معلق حالياً من قِبل المعلم
            </p>
            <p className="text-xs text-slate-600">
              قام المعلم بضبط إعلان النتائج ونموذج الإجابة بعد مراجعة جميع الطلاب.
              وصلت إجاباتك كاملة بنجاح، ويمكنك التحقق بالأسفل هل اعتمدها المعلم الآن أم لا.
            </p>
          </div>

          <div className="space-y-3">
            <button
              onClick={checkReleaseStatus}
              disabled={isCheckingRelease}
              className="w-full py-4 bg-[#1777c5] hover:bg-[#1361a2] text-white font-black text-base rounded-2xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer font-['Cairo',sans-serif]"
            >
              <RefreshCw className={`w-5 h-5 ${isCheckingRelease ? 'animate-spin' : ''}`} />
              <span>{isCheckingRelease ? 'جاري التحقق...' : 'تحقق هل اعتمد المعلم النتيجة الآن'}</span>
            </button>

            <button
              onClick={() => setViewState('landing')}
              className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl transition cursor-pointer"
            >
              العودة للصفحة الرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==============================================================
  // VIEW 5: FULL DETAILED RESULTS & ANALYSIS (WITH COMPLETE REVIEW)
  // ==============================================================
  if (viewState === 'results' && submission) {
    const questions = activeQuestions.length > 0 ? activeQuestions : [];
    const verified = recalculateSubmissionScore(submission, questions);
    const correctCount = verified.score;
    const totalCount = verified.totalQuestions;
    const wrongCount = Math.max(0, totalCount - correctCount);
    const percentage = verified.percentage;
    const canRetry = activeQuiz && (activeQuiz.maxAttempts === 0 || pastSubmissions.length < activeQuiz.maxAttempts);

    return (
      <div className="min-h-screen bg-[#f3f7fc] text-slate-800 p-4 sm:p-8 select-none">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b-2 border-slate-200 pb-5 gap-3">
            <div>
              <span className="text-xs font-bold text-blue-600">تقرير نتيجة الاختبار والمراجعة النموذجية</span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-['Cairo',sans-serif]">
                تحليل أداء: {submission.studentName}
              </h1>
            </div>
            
            <div className="flex items-center gap-2">
              {canRetry && (
                <button
                  onClick={handleStartQuiz}
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 rounded-xl text-xs sm:text-sm font-black text-slate-950 transition shadow-sm cursor-pointer font-['Cairo',sans-serif] flex items-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة الاختبار (محاولة جديدة)</span>
                </button>
              )}
              <button
                onClick={() => setViewState('landing')}
                className="px-4 py-2 bg-white hover:bg-slate-50 rounded-xl text-xs sm:text-sm font-bold text-slate-700 transition border border-slate-200 shadow-sm cursor-pointer"
              >
                الرئيسية
              </button>
            </div>
          </div>

          {/* Main Score Hero Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-10 border-2 border-blue-100 shadow-xl relative overflow-hidden">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
              {/* Score circle gauge */}
              <div className="flex flex-col items-center">
                <div className="relative w-40 h-40 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      className="stroke-slate-100"
                      strokeWidth="10"
                      fill="transparent"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      className={`${
                        percentage >= 80 ? 'stroke-emerald-500' :
                        percentage >= 60 ? 'stroke-amber-500' : 'stroke-rose-500'
                      } transition-all duration-1000`}
                      strokeWidth="10"
                      strokeDasharray={2 * Math.PI * 50}
                      strokeDashoffset={2 * Math.PI * 50 * (1 - percentage / 100)}
                      strokeLinecap="round"
                      fill="transparent"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center justify-center">
                    <span className="text-4xl font-black font-['Cairo',sans-serif] text-slate-900">
                      %{percentage}
                    </span>
                    <span className="text-xs text-slate-500 font-bold">النسبة المئوية</span>
                  </div>
                </div>

                <div className="mt-3">
                  <span className={`px-4 py-1 rounded-full text-xs font-black border ${
                    percentage >= 90
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : percentage >= 75
                      ? 'bg-blue-100 text-blue-800 border-blue-300'
                      : percentage >= 50
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : 'bg-rose-100 text-rose-800 border-rose-300'
                  }`}>
                    {percentage >= 90 ? 'ممتاز جداً 🌟' :
                     percentage >= 75 ? 'مستوى رائع 👍' :
                     percentage >= 50 ? 'جيد - بحاجة لمزيد من التدريب 💡' : 'يحتاج إلى مراجعة وتدريب 📚'}
                  </span>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 w-full md:w-auto flex-1">
                <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-200 text-center">
                  <span className="text-emerald-700 block text-3xl font-black font-['Cairo',sans-serif]">{correctCount}</span>
                  <span className="text-xs text-emerald-800 font-bold">إجابة صحيحة</span>
                </div>

                <div className="bg-rose-50 rounded-2xl p-4 border border-rose-200 text-center">
                  <span className="text-rose-700 block text-3xl font-black font-['Cairo',sans-serif]">{wrongCount}</span>
                  <span className="text-xs text-rose-800 font-bold">إجابة خاطئة</span>
                </div>

                <div className="bg-blue-50 rounded-2xl p-4 border border-blue-200 text-center col-span-2 sm:col-span-1">
                  <span className="text-blue-700 block text-3xl font-black font-['Cairo',sans-serif]">{formatTime(submission.durationSeconds)}</span>
                  <span className="text-xs text-blue-800 font-bold">الوقت المستغرق</span>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Question Review Key */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-slate-900 font-['Cairo',sans-serif] flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-500" />
                <span>مراجعة الأسئلة والحلول النموذجية الشاملة</span>
              </h3>
              <span className="text-xs text-slate-500 font-bold">
                {questions.length} سؤال تم تقييمه
              </span>
            </div>

            {questions.map((q, idx) => {
              const studentAnswer = (submission.answers[q.id] || '').trim();
              const correctAnswer = (q.correct_answer || '').trim();
              const isCorrect = isAnswerCorrect(studentAnswer, correctAnswer, q.options);
              const isSkipped = !studentAnswer;

              return (
                <div
                  key={q.id}
                  className={`bg-white rounded-3xl p-6 border-2 transition shadow-sm ${
                    isCorrect
                      ? 'border-emerald-200'
                      : 'border-rose-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-800 text-xs font-black flex items-center justify-center border border-slate-200">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                        {getQuestionTypeBadge(q.question_type).label}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold">{q.title}</span>
                    </div>

                    <div className="flex items-center gap-1.5 font-bold text-xs">
                      {isCorrect ? (
                        <span className="text-emerald-700 flex items-center gap-1 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-300 font-black">
                          <CheckCircle2 className="w-4 h-4" />
                          إجابة صحيحة
                        </span>
                      ) : isSkipped ? (
                        <span className="text-slate-500 flex items-center gap-1 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                          لم تتم الإجابة
                        </span>
                      ) : (
                        <span className="text-rose-700 flex items-center gap-1 bg-rose-50 px-3 py-1 rounded-full border border-rose-300 font-black">
                          <XCircle className="w-4 h-4" />
                          إجابة خاطئة
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Reading Passage if exists */}
                  {q.passage && (
                    <div className="mb-3 p-3 bg-indigo-50/60 rounded-2xl border border-indigo-100 text-xs text-slate-700 max-h-36 sm:max-h-48 overflow-y-auto">
                      <span className="font-bold text-indigo-900 block mb-1">القطعة:</span>
                      {q.passage}
                    </div>
                  )}

                  {/* Question stem */}
                  <h4 className="text-lg font-bold text-slate-900 mb-4 leading-relaxed">
                    {q.content}
                  </h4>

                  {/* Answers summary comparison */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <div className={`p-4 rounded-2xl border ${
                      isCorrect 
                        ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950' 
                        : 'bg-rose-50/70 border-rose-300 text-rose-950'
                    }`}>
                      <span className="block text-xs opacity-75 mb-1 font-semibold">إجابتك:</span>
                      <span className="text-sm font-bold">{cleanOptionText(studentAnswer) || 'لم تجب على هذا السؤال'}</span>
                    </div>

                    <div className="p-4 rounded-2xl border bg-emerald-50/70 border-emerald-300 text-emerald-950">
                      <span className="block text-xs opacity-75 mb-1 font-semibold">الإجابة النموذجية الصحيحة:</span>
                      <span className="text-sm font-bold">{resolveCorrectAnswerDisplay(correctAnswer, q.options)}</span>
                    </div>
                  </div>

                  {/* Options List Preview */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {q.options.map((opt, optI) => {
                      const isChosen = cleanOptionText(studentAnswer) === cleanOptionText(opt) || studentAnswer === opt;
                      const isThisCorrect = isAnswerCorrect(opt, correctAnswer, q.options);
                      const letters = ['أ', 'ب', 'ج', 'د', 'هـ'];

                      let optBoxStyle = 'bg-slate-50 border-slate-200 text-slate-600';
                      if (isThisCorrect) optBoxStyle = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-black';
                      else if (isChosen && !isThisCorrect) optBoxStyle = 'bg-rose-50 border-rose-300 text-rose-900 font-bold';

                      return (
                        <div key={optI} className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${optBoxStyle}`}>
                          <div className="flex items-center gap-2">
                            <span className="font-bold opacity-75">{letters[optI] || optI + 1}.</span>
                            <span>{cleanOptionText(opt)}</span>
                          </div>
                          {isThisCorrect && (
                            <span className="text-emerald-700 text-[10px] bg-emerald-100 px-1.5 py-0.5 rounded font-bold">
                              ✓ صحيحة
                            </span>
                          )}
                          {isChosen && !isThisCorrect && (
                            <span className="text-rose-700 text-[10px] bg-rose-100 px-1.5 py-0.5 rounded font-bold">
                              ✗ اختيارك
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation if exists */}
                  {q.explanation && (
                    <div className="mt-4 p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                      <strong className="block text-amber-900 mb-1 font-bold">طريقة الحل والتوضيح:</strong>
                      <p>{q.explanation}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Back / Retry Bar */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <button
              onClick={() => setViewState('landing')}
              className="w-full sm:w-auto px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl transition cursor-pointer text-sm"
            >
              العودة للصفحة الرئيسية
            </button>

            {canRetry && (
              <button
                onClick={handleStartQuiz}
                className="w-full sm:w-auto px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-2xl transition shadow-lg cursor-pointer text-base font-['Cairo',sans-serif] flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-5 h-5" />
                <span>أداء محاولة جديدة للاختبار</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
