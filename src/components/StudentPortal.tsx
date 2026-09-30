import React, { useState, useEffect, useMemo } from 'react';
import { BrandLogo, QudratLogoEmblem } from './BrandLogo';
import { GlossyCornerTubes } from './StudentHeroIllustration';
import { Question, Quiz, StudentSubmission } from '../types';
import { api } from '../services/api';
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
  BookOpen
} from 'lucide-react';

interface StudentPortalProps {
  onOpenTeacherLogin: () => void;
  initialQuizId?: string | null;
}

// Clean option text from repeated prefixes like "أ.", "أ-", etc.
function cleanOptionText(option: string): string {
  if (!option) return '';
  return option.replace(/^[أ-يA-Za-z0-9][\.\-\:\)]\s*/, '').trim();
}

export const StudentPortal: React.FC<StudentPortalProps> = ({ 
  onOpenTeacherLogin, 
  initialQuizId 
}) => {
  // Navigation states: 'landing' | 'entry' | 'taking' | 'pending_results' | 'results'
  const [viewState, setViewState] = useState<'landing' | 'entry' | 'taking' | 'pending_results' | 'results'>(
    initialQuizId ? 'entry' : 'landing'
  );

  // Active quiz data
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<Question[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);

  // Form states
  const [studentName, setStudentName] = useState('');
  const [testCodeInput, setTestCodeInput] = useState(initialQuizId || '');
  const [quizPassword, setQuizPassword] = useState('');
  const [entryError, setEntryError] = useState('');
  const [loadingQuiz, setLoadingQuiz] = useState(false);

  // Test session state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<string, boolean>>({});
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [remainingTime, setRemainingTime] = useState<number | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showNavDrawer, setShowNavDrawer] = useState(false);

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

  // If initialQuizId was provided via shared URL, load its details directly
  useEffect(() => {
    if (initialQuizId) {
      loadSpecificQuiz(initialQuizId);
    }
  }, [initialQuizId]);

  const loadSpecificQuiz = async (quizId: string) => {
    setLoadingQuiz(true);
    setEntryError('');
    try {
      const details = await api.getQuizById(quizId);
      if (details && details.quiz) {
        setActiveQuiz(details.quiz);
        setTestCodeInput(quizId);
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

  // Verify and start the test
  const handleStartQuiz = async () => {
    setEntryError('');

    if (!studentName.trim()) {
      setEntryError('الرجاء إدخال اسمك الكريم للمتابعة');
      return;
    }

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

  // ==============================================================
  // VIEW 1: CLEAN LANDING PAGE (ONLY HERO SECTION WITH USER LOGO)
  // No character bodies, no lists of all quizzes, 3D yellow tubes preserved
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
  // VIEW 2: STUDENT TEST ENTRY (LOCKED ONLY TO SHARED TEST)
  // No browsing or listing of all tests!
  // ==============================================================
  if (viewState === 'entry') {
    return (
      <div className="relative min-h-screen w-full bg-[#1777c5] flex flex-col items-center justify-center p-4">
        <GlossyCornerTubes />

        {/* Top bar */}
        <div className="relative z-10 mb-6 flex items-center justify-between w-full max-w-md">
          <button
            onClick={() => setViewState('landing')}
            className="flex items-center gap-1 text-white bg-white/20 px-3.5 py-2 rounded-xl text-xs font-bold transition border border-white/30"
          >
            <ArrowRight className="w-4 h-4 ml-1" />
            الرئيسية
          </button>
          <BrandLogo size="sm" />
        </div>

        {/* Entry Card */}
        <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-slate-800 border-4 border-yellow-400">
          <div className="text-center mb-6">
            <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 mb-3 shadow-inner">
              <Sparkles className="w-8 h-8" />
            </span>
            <h2 className="text-2xl font-black text-slate-900 font-['Cairo',sans-serif]">
              دخول الاختبار
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              أدخل اسمك الكريم للبدء في حل الاختبار
            </p>
          </div>

          {entryError && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{entryError}</span>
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
                </div>
              </div>
            ) : (
              /* If no quiz link provided: ask for Test Code or Link (NO BROWSING OF ALL QUIZZES) */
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

            {/* Start Button */}
            <button
              onClick={handleStartQuiz}
              disabled={loadingQuiz}
              className="w-full mt-4 py-4 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-900 font-black text-lg rounded-2xl shadow-lg hover:shadow-xl transition transform hover:-translate-y-0.5 font-['Cairo',sans-serif] cursor-pointer flex items-center justify-center gap-2"
            >
              <span>{loadingQuiz ? 'جاري التحقق...' : 'انطلاق للاختبار'}</span>
              <Sparkles className="w-5 h-5 text-slate-900" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==============================================================
  // VIEW 3: TAKING THE QUIZ (PURE LIGHT MODE + SIGNATURE BLUE)
  // ==============================================================
  if (viewState === 'taking' && activeQuiz && activeQuestions.length > 0) {
    const currentQ = activeQuestions[currentQIndex];
    const totalQ = activeQuestions.length;
    const isFlagged = Boolean(flaggedQuestions[currentQ.id]);
    const answeredCount = Object.keys(answers).length;
    const badge = getQuestionTypeBadge(currentQ.question_type);

    return (
      <div className="min-h-screen bg-[#f3f7fc] text-slate-800 flex flex-col select-none">
        {/* Top Exam Navigation Bar */}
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

          {/* Right Actions: Timer + Navigator + Submit */}
          <div className="flex items-center gap-3">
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
              onClick={() => setShowNavDrawer(!showNavDrawer)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 border border-slate-200 cursor-pointer"
            >
              <span>خريطة الأسئلة</span>
              <span className="bg-blue-600 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-black">
                {answeredCount}/{totalQ}
              </span>
            </button>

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

        {/* Question Map Dropdown Drawer */}
        {showNavDrawer && (
          <div className="bg-white border-b-2 border-blue-100 p-4 sticky top-14 z-20 shadow-md">
            <div className="max-w-4xl mx-auto">
              <div className="flex items-center justify-between mb-3 text-xs text-slate-600">
                <span className="font-bold text-slate-800">انتقل لأي سؤال مباشرة:</span>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"/> مجاب</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"/> مراجع</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block"/> متبقي</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeQuestions.map((q, idx) => {
                  const isCurrent = idx === currentQIndex;
                  const answered = Boolean(answers[q.id]);
                  const flagged = Boolean(flaggedQuestions[q.id]);

                  let btnStyle = 'bg-slate-100 text-slate-700 border-slate-200';
                  if (answered) btnStyle = 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold';
                  if (flagged) btnStyle = 'bg-amber-100 text-amber-800 border-amber-300 font-bold';
                  if (isCurrent) btnStyle += ' ring-2 ring-blue-600';

                  return (
                    <button
                      key={q.id}
                      onClick={() => {
                        setCurrentQIndex(idx);
                        setShowNavDrawer(false);
                      }}
                      className={`w-9 h-9 rounded-xl font-bold text-sm border flex items-center justify-center transition cursor-pointer ${btnStyle}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Main Test Workspace */}
        <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 flex flex-col justify-between">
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

            {/* Reading Comprehension Passage */}
            {currentQ.passage && currentQ.passage.trim() !== '' && (
              <div className="bg-white rounded-3xl p-5 border-2 border-indigo-100 text-slate-800 shadow-sm">
                <div className="flex items-center gap-2 mb-2 text-indigo-700 font-bold text-sm">
                  <BookOpen className="w-4 h-4" />
                  <span>النص القرائي:</span>
                </div>
                <div className="text-sm leading-relaxed max-h-48 overflow-y-auto p-3 bg-indigo-50/50 rounded-2xl border border-indigo-100 text-slate-700">
                  {currentQ.passage}
                </div>
              </div>
            )}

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
              <span className="text-xs font-bold text-slate-500 block mb-1">
                اختر الإجابة الصحيحة:
              </span>
              {currentQ.options.map((rawOption, optIdx) => {
                const isSelected = answers[currentQ.id] === rawOption;
                const optionLetters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                const letter = optionLetters[optIdx] || `${optIdx + 1}`;
                const cleanText = cleanOptionText(rawOption);

                return (
                  <button
                    key={optIdx}
                    onClick={() => handleSelectOption(currentQ.id, rawOption)}
                    className={`w-full text-right p-4 sm:p-5 rounded-2xl border-2 transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/80 border-blue-600 text-blue-950 shadow-md ring-1 ring-blue-600'
                        : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 sm:gap-4 flex-1">
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm transition ${
                        isSelected 
                          ? 'bg-amber-400 text-slate-950 shadow-sm' 
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {letter}
                      </span>
                      <span className="text-base sm:text-lg font-bold">
                        {cleanText}
                      </span>
                    </div>

                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition ${
                      isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300'
                    }`}>
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Navigation */}
          <div className="pt-8 pb-4 flex items-center justify-between gap-4">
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

        {/* Confirmation Modal */}
        {showConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8" />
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
  // VIEW 5: FULL DETAILED RESULTS & ANALYSIS (LIGHT MODE)
  // ==============================================================
  if (viewState === 'results' && submission) {
    const questions = activeQuestions.length > 0 ? activeQuestions : [];
    const correctCount = submission.score;
    const wrongCount = submission.totalQuestions - correctCount;

    return (
      <div className="min-h-screen bg-[#f3f7fc] text-slate-800 p-4 sm:p-8 select-none">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex items-center justify-between border-b-2 border-slate-200 pb-5">
            <div>
              <span className="text-xs font-bold text-blue-600">تقرير نتيجة الاختبار</span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-['Cairo',sans-serif]">
                تحليل أداء: {submission.studentName}
              </h1>
            </div>
            <button
              onClick={() => setViewState('landing')}
              className="px-4 py-2 bg-white hover:bg-slate-50 rounded-xl text-sm font-bold text-slate-700 transition border border-slate-200 shadow-sm cursor-pointer"
            >
              الرئيسية
            </button>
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
                        submission.percentage >= 80 ? 'stroke-emerald-500' :
                        submission.percentage >= 60 ? 'stroke-amber-500' : 'stroke-rose-500'
                      } transition-all duration-1000`}
                      strokeWidth="10"
                      strokeDasharray={2 * Math.PI * 50}
                      strokeDashoffset={2 * Math.PI * 50 * (1 - submission.percentage / 100)}
                      strokeLinecap="round"
                      fill="transparent"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center justify-center">
                    <span className="text-4xl font-black font-['Cairo',sans-serif] text-slate-900">
                      %{submission.percentage}
                    </span>
                    <span className="text-xs text-slate-500 font-bold">النسبة المئوية</span>
                  </div>
                </div>

                <div className="mt-3">
                  <span className={`px-4 py-1 rounded-full text-xs font-black border ${
                    submission.percentage >= 90
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : submission.percentage >= 75
                      ? 'bg-blue-100 text-blue-800 border-blue-300'
                      : submission.percentage >= 50
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : 'bg-rose-100 text-rose-800 border-rose-300'
                  }`}>
                    {submission.percentage >= 90 ? 'ممتاز جداً 🌟' :
                     submission.percentage >= 75 ? 'مستوى رائع 👍' :
                     submission.percentage >= 50 ? 'جيد - بحاجة لمزيد من التدريب 💡' : 'يحتاج إلى مراجعة وتدريب 📚'}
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
                <span>مراجعة الإجابات والحلول النموذجية</span>
              </h3>
              <span className="text-xs text-slate-500 font-bold">
                {questions.length} سؤال تم تقييمه
              </span>
            </div>

            {questions.map((q, idx) => {
              const studentAnswer = (submission.answers[q.id] || '').trim();
              const correctAnswer = (q.correct_answer || '').trim();
              const isCorrect = Boolean(studentAnswer && studentAnswer === correctAnswer);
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

                  {/* Question stem */}
                  <h4 className="text-lg font-bold text-slate-900 mb-4 leading-relaxed">
                    {q.content}
                  </h4>

                  {/* Answers summary comparison */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <div className={`p-4 rounded-2xl border ${
                      isCorrect
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-rose-50 border-rose-300 text-rose-900'
                    }`}>
                      <span className="text-[11px] font-black block mb-1 opacity-80">إجابتك:</span>
                      <span className="font-bold text-sm">
                        {studentAnswer || 'لم يتم اختيار إجابة'}
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl border bg-emerald-50 border-emerald-300 text-emerald-950">
                      <span className="text-[11px] font-black block mb-1 opacity-80">الإجابة النموذجية:</span>
                      <span className="font-bold text-sm">
                        {correctAnswer}
                      </span>
                    </div>
                  </div>

                  {/* Explanation if available */}
                  {q.explanation && q.explanation.trim() !== '' && (
                    <div className="bg-amber-50/80 rounded-2xl p-4 border border-amber-200 text-sm text-slate-800">
                      <span className="font-black text-amber-900 block mb-1 text-xs">
                        💡 شرح الإجابة وطريقة التفكير:
                      </span>
                      <p className="leading-relaxed text-xs text-slate-700">
                        {q.explanation}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-4 pt-4">
            <button
              onClick={() => window.print()}
              className="flex-1 py-3.5 bg-white hover:bg-slate-50 text-slate-800 font-bold rounded-2xl border-2 border-slate-200 transition shadow-sm cursor-pointer"
            >
              طباعة أو حفظ التقرير PDF
            </button>
            <button
              onClick={() => setViewState('landing')}
              className="flex-1 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-2xl transition shadow-lg font-['Cairo',sans-serif] cursor-pointer"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
