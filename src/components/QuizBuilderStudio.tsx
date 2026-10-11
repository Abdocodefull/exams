import React, { useState } from 'react';
import { Question, Quiz } from '../types';
import { 
  ArrowRight, 
  Check, 
  Plus, 
  Pencil, 
  Trash2, 
  Search, 
  Filter, 
  Sparkles, 
  Clock, 
  Lock, 
  Shuffle, 
  CheckCircle2, 
  X,
  ChevronUp,
  ChevronDown,
  BookOpen,
  HelpCircle,
  Save,
  RotateCcw,
  CheckSquare,
  Square,
  Eye,
  Sliders,
  AlertTriangle
} from 'lucide-react';

interface QuizBuilderStudioProps {
  initialQuiz?: Quiz | null;
  questions: Question[];
  onSaveQuiz: (quizData: {
    title: string;
    description: string;
    password?: string;
    maxAttempts: number;
    timeLimitMinutes: number;
    showResultsImmediately: boolean;
    showAnswerImmediatelyOnSelect?: boolean;
    randomizeOrder: boolean;
    questionIds: string[];
  }) => Promise<void>;
  onUpdateQuestion: (questionId: string, updates: Partial<Question>) => Promise<Question | null>;
  onAddQuestion: (newQ: Omit<Question, 'id'>) => Promise<Question>;
  onDeleteQuestion?: (questionId: string) => Promise<void>;
  onClose: () => void;
}

function cleanOptionText(option: string): string {
  if (!option) return '';
  return option.replace(/^[أ-يA-Za-z0-9][\.\-\:\)]\s*/, '').trim();
}

export const QuizBuilderStudio: React.FC<QuizBuilderStudioProps> = ({
  initialQuiz,
  questions,
  onSaveQuiz,
  onUpdateQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onClose
}) => {
  // Quiz Form state
  const [title, setTitle] = useState(initialQuiz?.title || '');
  const [description, setDescription] = useState(initialQuiz?.description || '');
  const [password, setPassword] = useState(initialQuiz?.password || '');
  const [maxAttempts, setMaxAttempts] = useState<number>(initialQuiz?.maxAttempts ?? 1);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(initialQuiz?.timeLimitMinutes ?? 15);
  const [showResultsImmediately, setShowResultsImmediately] = useState<boolean>(
    initialQuiz?.showResultsImmediately ?? true
  );
  const [showAnswerImmediatelyOnSelect, setShowAnswerImmediatelyOnSelect] = useState<boolean>(
    initialQuiz?.showAnswerImmediatelyOnSelect ?? false
  );
  const [randomizeOrder, setRandomizeOrder] = useState<boolean>(initialQuiz?.randomizeOrder ?? false);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>(
    initialQuiz?.questionIds ? [...initialQuiz.questionIds] : []
  );

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('all');
  const [selectionTab, setSelectionTab] = useState<'all' | 'selected' | 'unselected'>('all');
  const [randomCount, setRandomCount] = useState<number>(5);

  // Mobile navigation tabs
  const [mobileActiveTab, setMobileActiveTab] = useState<'questions' | 'settings' | 'selected'>('questions');

  // Inline Question Editing State
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editType, setEditType] = useState('verbal_analogy');
  const [editContent, setEditContent] = useState('');
  const [editOptions, setEditOptions] = useState<string[]>(['أ. ', 'ب. ', 'ج. ', 'د. ']);
  const [editCorrectAnswer, setEditCorrectAnswer] = useState('');
  const [editExplanation, setEditExplanation] = useState('');
  const [editPassage, setEditPassage] = useState('');

  // Quick Add Question State inside the Studio
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickType, setQuickType] = useState('verbal_analogy');
  const [quickContent, setQuickContent] = useState('');
  const [quickOptions, setQuickOptions] = useState<string[]>([
    'أ. ',
    'ب. ',
    'ج. ',
    'د. '
  ]);
  const [quickCorrectAnswer, setQuickCorrectAnswer] = useState('');
  const [quickExplanation, setQuickExplanation] = useState('');
  const [quickPassage, setQuickPassage] = useState('');

  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Internal confirm dialog for deleting a question inside studio
  const [confirmDeleteQId, setConfirmDeleteQId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  // Toggle selection
  const toggleSelectQuestion = (id: string) => {
    setSelectedQuestionIds(prev => {
      if (prev.includes(id)) {
        return prev.filter(qid => qid !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  // Toggle selection of all questions belonging to a specific passage
  const toggleSelectPassage = (passageText: string) => {
    if (!passageText || !passageText.trim()) return;
    const cleanPassage = passageText.trim();
    const passageQuestions = questions.filter(
      q => q.passage && q.passage.trim() === cleanPassage
    );
    const passageQIds = passageQuestions.map(q => q.id);
    if (passageQIds.length === 0) return;

    const areAllSelected = passageQIds.every(id => selectedQuestionIds.includes(id));

    if (areAllSelected) {
      setSelectedQuestionIds(prev => prev.filter(id => !passageQIds.includes(id)));
      showToast(`تم إلغاء تحديد جميع أسئلة القطعة (${passageQIds.length} أسئلة)`);
    } else {
      setSelectedQuestionIds(prev => Array.from(new Set([...prev, ...passageQIds])));
      showToast(`تمت إضافة جميع أسئلة القطعة للاختبار بنجاح (${passageQIds.length} أسئلة) 📖✅`);
    }
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredQuestions.map(q => q.id);
    const newSelected = Array.from(new Set([...selectedQuestionIds, ...filteredIds]));
    setSelectedQuestionIds(newSelected);
    showToast(`تمت إضافة ${filteredIds.length} سؤال للاختبار بنجاح ✅`);
  };

  const handleDeselectAll = () => {
    setSelectedQuestionIds([]);
    showToast('تم إلغاء تحديد كافة الأسئلة');
  };

  const handleRandomSelect = () => {
    const pool = [...questions];
    pool.sort(() => Math.random() - 0.5);
    const chosen = pool.slice(0, Math.min(randomCount, pool.length)).map(q => q.id);
    setSelectedQuestionIds(chosen);
    showToast(`تم اختيار ${chosen.length} أسئلة عشوائياً بنجاح 🎲`);
  };

  // Reordering selected questions
  const moveQuestion = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= selectedQuestionIds.length) return;
    const next = [...selectedQuestionIds];
    const temp = next[index];
    next[index] = next[targetIdx];
    next[targetIdx] = temp;
    setSelectedQuestionIds(next);
  };

  // Start Inline Edit
  const handleStartInlineEdit = (q: Question) => {
    setEditingQId(q.id);
    setEditTitle(q.title || '');
    setEditType(q.question_type || 'verbal_analogy');
    setEditContent(q.content || '');
    setEditOptions(q.options && q.options.length > 0 ? [...q.options] : ['أ. ', 'ب. ', 'ج. ', 'د. ']);
    setEditCorrectAnswer(q.correct_answer || (q.options && q.options[0]) || '');
    setEditExplanation(q.explanation || '');
    setEditPassage(q.passage || '');
  };

  const handleCancelInlineEdit = () => {
    setEditingQId(null);
  };

  const handleSaveInlineEdit = async (qId: string, alsoSelectForQuiz: boolean = false) => {
    if (!editContent.trim()) {
      showToast('الرجاء كتابة نص السؤال');
      return;
    }
    const cleanOpts = editOptions.map(o => o.trim()).filter(Boolean);
    if (cleanOpts.length === 0) {
      showToast('الرجاء كتابة خيارات السؤال');
      return;
    }
    const correctAns = editCorrectAnswer.trim() || cleanOpts[0];

    const updated = await onUpdateQuestion(qId, {
      title: editTitle.trim() || 'سؤال',
      question_type: editType,
      content: editContent.trim(),
      options: cleanOpts,
      correct_answer: correctAns,
      explanation: editExplanation.trim(),
      passage: editPassage.trim()
    });

    if (updated) {
      if (alsoSelectForQuiz && !selectedQuestionIds.includes(qId)) {
        setSelectedQuestionIds(prev => [...prev, qId]);
      }
      setEditingQId(null);
      showToast('تم حفظ تعديلات السؤال بنجاح ✨');
    }
  };

  // Quick Add Question inside the Studio
  const handleSaveQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickContent.trim()) {
      showToast('الرجاء كتابة نص السؤال');
      return;
    }
    const cleanOpts = quickOptions.map(o => o.trim()).filter(Boolean);
    if (cleanOpts.length === 0) {
      showToast('الرجاء إدخال الخيارات الأربعة');
      return;
    }
    const correctAns = quickCorrectAnswer.trim() || cleanOpts[0];

    const created = await onAddQuestion({
      title: quickTitle.trim() || `سؤال ${questions.length + 1}`,
      question_type: quickType,
      content: quickContent.trim(),
      options: cleanOpts,
      correct_answer: correctAns,
      explanation: quickExplanation.trim(),
      passage: quickPassage.trim()
    });

    if (created) {
      // Auto select newly created question into this quiz
      setSelectedQuestionIds(prev => [...prev, created.id]);
      setShowQuickAdd(false);
      setQuickTitle('');
      setQuickContent('');
      setQuickExplanation('');
      setQuickPassage('');
      setQuickOptions(['أ. ', 'ب. ', 'ج. ', 'د. ']);
      setQuickCorrectAnswer('');
      showToast('تمت إضافة السؤال الجديد وتحديده للاختبار 🎉');
    }
  };

  // Delete question from bank while inside Studio
  const handleDeleteQuestionFromStudio = async (qId: string) => {
    if (onDeleteQuestion) {
      await onDeleteQuestion(qId);
      setSelectedQuestionIds(prev => prev.filter(id => id !== qId));
      setConfirmDeleteQId(null);
      showToast('تم حذف السؤال من البنك بنجاح 🗑️');
    }
  };

  // Save Quiz
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('الرجاء كتابة عنوان الاختبار');
      return;
    }
    if (selectedQuestionIds.length === 0) {
      showToast('الرجاء اختيار سؤال واحد على الأقل للاختبار');
      return;
    }

    setSaving(true);
    try {
      await onSaveQuiz({
        title: title.trim(),
        description: description.trim(),
        password: password.trim(),
        maxAttempts: Number(maxAttempts),
        timeLimitMinutes: Number(timeLimitMinutes),
        showResultsImmediately,
        showAnswerImmediatelyOnSelect,
        randomizeOrder,
        questionIds: selectedQuestionIds
      });
    } finally {
      setSaving(false);
    }
  };

  // Filtered Questions list
  const filteredQuestions = questions.filter(q => {
    const matchesSearch = (q.title || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (q.content || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (q.options || []).some(opt => opt.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesType = selectedTypeFilter === 'all' || q.question_type === selectedTypeFilter;
    
    let matchesSelection = true;
    if (selectionTab === 'selected') {
      matchesSelection = selectedQuestionIds.includes(q.id);
    } else if (selectionTab === 'unselected') {
      matchesSelection = !selectedQuestionIds.includes(q.id);
    }

    return matchesSearch && matchesType && matchesSelection;
  });

  const selectedQuestionsList = selectedQuestionIds
    .map(id => questions.find(q => q.id === id))
    .filter(Boolean) as Question[];

  return (
    <div className="fixed inset-0 z-50 bg-[#0e1726]/60 backdrop-blur-md flex flex-col overflow-hidden animate-in fade-in" dir="rtl">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 left-1/2 transform -translate-x-1/2 z-[10000] bg-amber-400 text-slate-950 font-black px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-2 border-2 border-slate-950 animate-bounce text-sm">
          <Sparkles className="w-5 h-5 text-slate-950" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Internal Delete Confirmation Dialog */}
      {confirmDeleteQId && (
        <div className="fixed inset-0 z-[10001] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border-2 border-slate-200 text-right space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <h4 className="font-black text-slate-900 text-base font-['Cairo',sans-serif]">
                حذف السؤال نهائياً
              </h4>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              هل أنت متأكد من حذف هذا السؤال من بنك الأسئلة بالكامل؟ سيتم حذفه من هذا الاختبار وأي اختبار آخر يرتبط به.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteQId(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleDeleteQuestionFromStudio(confirmDeleteQId)}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl text-xs cursor-pointer shadow-md font-['Cairo',sans-serif]"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Header Bar */}
      <header className="bg-[#1777c5] text-white px-4 sm:px-8 py-3 flex items-center justify-between shadow-lg border-b border-blue-400/30 flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-2 bg-white/15 hover:bg-white/25 text-white rounded-xl transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            title="رجوع"
          >
            <ArrowRight className="w-4 h-4" />
            <span className="hidden sm:inline">رجوع للوحة</span>
          </button>

          <div>
            <h1 className="text-base sm:text-lg font-black font-['Cairo',sans-serif] flex items-center gap-2">
              <span>{initialQuiz ? 'تعديل الاختبار' : 'استوديو إنشاء وتعديل الاختبار'}</span>
              <span className="bg-amber-400 text-slate-950 text-xs px-2.5 py-0.5 rounded-full font-black">
                {selectedQuestionIds.length} أسئلة مختارة
              </span>
            </h1>
            <p className="text-[11px] text-blue-100 hidden md:block">
              واجهة متكاملة: تصفّح بنك الأسئلة، عدّل الأسئلة مباشرة أثناء إضافتها، واضبط إعدادات الاختبار بدقة
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white font-bold rounded-xl text-xs transition cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-black rounded-xl text-xs sm:text-sm transition flex items-center gap-2 shadow-lg cursor-pointer font-['Cairo',sans-serif]"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : (initialQuiz ? 'حفظ تعديلات الاختبار' : 'حفظ ونشر الاختبار')}</span>
          </button>
        </div>
      </header>

      {/* Mobile Sub-Navigation Bar */}
      <div className="flex md:hidden bg-blue-900 text-white text-xs border-b border-blue-800">
        <button
          onClick={() => setMobileActiveTab('questions')}
          className={`flex-1 py-2.5 text-center font-bold border-b-2 ${
            mobileActiveTab === 'questions' ? 'border-amber-400 text-amber-300 bg-blue-800/60' : 'border-transparent text-blue-200'
          }`}
        >
          بنك الأسئلة ({questions.length})
        </button>
        <button
          onClick={() => setMobileActiveTab('settings')}
          className={`flex-1 py-2.5 text-center font-bold border-b-2 ${
            mobileActiveTab === 'settings' ? 'border-amber-400 text-amber-300 bg-blue-800/60' : 'border-transparent text-blue-200'
          }`}
        >
          إعدادات الاختبار
        </button>
        <button
          onClick={() => setMobileActiveTab('selected')}
          className={`flex-1 py-2.5 text-center font-bold border-b-2 ${
            mobileActiveTab === 'selected' ? 'border-amber-400 text-amber-300 bg-blue-800/60' : 'border-transparent text-blue-200'
          }`}
        >
          المختارة ({selectedQuestionIds.length})
        </button>
      </div>

      {/* Main Studio Body (Split / Workspace Layout) */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-[#f4f8fc]">
        
        {/* ======================================================== */}
        {/* RIGHT COLUMN (62% Desktop): QUESTION PICKER & INLINE EDIT */}
        {/* ======================================================== */}
        <div className={`flex-1 flex flex-col border-b md:border-b-0 md:border-l border-slate-200 overflow-hidden bg-white ${
          mobileActiveTab !== 'questions' ? 'hidden md:flex' : 'flex'
        }`}>
          
          {/* Question Bank Header & Filters */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex-shrink-0 space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="ابحث في نص الأسئلة أو الخيارات..."
                  className="w-full px-4 py-2 pr-9 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-600 font-medium"
                />
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              </div>

              <div className="flex items-center gap-2">
                {/* Type Filter */}
                <select
                  value={selectedTypeFilter}
                  onChange={e => setSelectedTypeFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 font-bold focus:outline-none focus:border-blue-600"
                >
                  <option value="all">جميع الأقسام ({questions.length})</option>
                  <option value="verbal_analogy">تناظر لفظي</option>
                  <option value="sentence_completion">إكمال الجمل</option>
                  <option value="contextual_error">الخطأ السياقي</option>
                  <option value="reading_comprehension">استيعاب المقروء</option>
                  <option value="quantitative">كمي وحساب</option>
                  <option value="general">عام</option>
                </select>

                {/* Add New Question Button */}
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(!showQuickAdd)}
                  className="px-3.5 py-2 bg-[#1777c5] hover:bg-[#1361a2] text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ سؤال جديد</span>
                </button>
              </div>
            </div>

            {/* Sub-Filters: All vs Selected vs Unselected */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/60">
              <div className="flex items-center gap-1 bg-slate-200/80 p-1 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setSelectionTab('all')}
                  className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                    selectionTab === 'all' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  الكل ({questions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectionTab('selected')}
                  className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                    selectionTab === 'selected' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  المختارة للاختبار ({selectedQuestionIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectionTab('unselected')}
                  className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                    selectionTab === 'unselected' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  غير المضافة ({Math.max(0, questions.length - selectedQuestionIds.length)})
                </button>
              </div>

              {/* Quick action tools */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="text-xs text-blue-700 hover:text-blue-900 font-bold underline cursor-pointer"
                >
                  تحديد نتائج البحث ({filteredQuestions.length})
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="text-xs text-slate-500 hover:text-slate-700 font-bold cursor-pointer"
                >
                  إلغاء التحديد
                </button>

                {/* Random Selector */}
                <div className="hidden sm:flex items-center gap-1 mr-2 bg-amber-50 p-1 rounded-lg border border-amber-200">
                  <span className="text-[10px] text-amber-900 font-bold">عشوائي:</span>
                  <input
                    type="number"
                    min="1"
                    max={questions.length || 1}
                    value={randomCount}
                    onChange={e => setRandomCount(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-11 px-1 py-0.5 bg-white border border-amber-300 rounded text-xs font-bold text-center"
                  />
                  <button
                    type="button"
                    onClick={handleRandomSelect}
                    className="p-1 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded text-[11px] font-bold transition cursor-pointer"
                    title="اختيار عشوائي"
                  >
                    <Shuffle className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Add Form inside Studio */}
          {showQuickAdd && (
            <form 
              onSubmit={handleSaveQuickAdd}
              className="p-4 bg-amber-50/80 border-b-2 border-amber-300 space-y-3 animate-in slide-in-from-top-2 flex-shrink-0"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  إنشاء سؤال جديد وإضافته فوراً للاختبار وبنك الأسئلة
                </span>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(false)}
                  className="text-slate-400 hover:text-slate-700 font-bold text-xs cursor-pointer"
                >
                  ✕ إغلاق
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="عنوان السؤال (مثال: تناظر لفظي 1)"
                  value={quickTitle}
                  onChange={e => setQuickTitle(e.target.value)}
                  className="px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs font-bold text-slate-900"
                />
                <select
                  value={quickType}
                  onChange={e => setQuickType(e.target.value)}
                  className="px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs font-bold text-slate-800"
                >
                  <option value="verbal_analogy">تناظر لفظي</option>
                  <option value="sentence_completion">إكمال الجمل</option>
                  <option value="contextual_error">الخطأ السياقي</option>
                  <option value="reading_comprehension">استيعاب المقروء</option>
                  <option value="quantitative">كمي وحساب</option>
                  <option value="general">عام</option>
                </select>
              </div>

              {quickType === 'reading_comprehension' && (
                <textarea
                  placeholder="نص القطعة القرائية..."
                  value={quickPassage}
                  onChange={e => setQuickPassage(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs text-slate-900"
                />
              )}

              <textarea
                placeholder="اكتب نص السؤال هنا..."
                value={quickContent}
                onChange={e => setQuickContent(e.target.value)}
                rows={2}
                required
                className="w-full px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs font-bold text-slate-900"
              />

              {/* 4 Options with 1-click correct answer assignment */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-700">
                  الخيارات (انقر على الزر الأخضر لتحديد الإجابة الصحيحة):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {quickOptions.map((opt, i) => {
                    const letters = ['أ. ', 'ب. ', 'ج. ', 'د. '];
                    const isCorrect = quickCorrectAnswer && quickCorrectAnswer === opt;
                    return (
                      <div key={i} className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQuickCorrectAnswer(opt)}
                          className={`px-2 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition whitespace-nowrap ${
                            isCorrect
                              ? 'bg-emerald-500 text-white border-emerald-600 shadow-sm'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                          }`}
                          title="انقر لتعيين كإجابة صحيحة"
                        >
                          {isCorrect ? '✓ صحيحة' : 'اختر صحيحة'}
                        </button>
                        <input
                          type="text"
                          value={opt}
                          onChange={e => {
                            const next = [...quickOptions];
                            next[i] = e.target.value;
                            setQuickOptions(next);
                            if (isCorrect) setQuickCorrectAnswer(e.target.value);
                          }}
                          placeholder={`الخيار ${letters[i]}`}
                          className={`flex-1 px-3 py-1.5 bg-white border rounded-xl text-xs font-bold ${
                            isCorrect ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950' : 'border-slate-300'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <input
                type="text"
                placeholder="شرح الإجابة والتوضيح للطالب (اختياري)..."
                value={quickExplanation}
                onChange={e => setQuickExplanation(e.target.value)}
                className="w-full px-3 py-1.5 bg-white border border-amber-200 rounded-xl text-xs text-slate-800"
              />

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(false)}
                  className="px-3.5 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs shadow-md cursor-pointer font-['Cairo',sans-serif]"
                >
                  حفظ وإضافة للاختبار 🚀
                </button>
              </div>
            </form>
          )}

          {/* Question List Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {filteredQuestions.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <h3 className="text-sm font-bold text-slate-700">لا توجد أسئلة مطابقة للبحث أو التصفية</h3>
                <p className="text-xs text-slate-400 mt-1">جرّب تغيير كلمات البحث أو أضف سؤالاً جديداً الآن</p>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(true)}
                  className="mt-4 px-4 py-2 bg-amber-400 text-slate-950 font-bold rounded-xl text-xs cursor-pointer shadow-sm"
                >
                  + إضافة سؤال جديد
                </button>
              </div>
            ) : (
              filteredQuestions.map((q, idx) => {
                const isSelected = selectedQuestionIds.includes(q.id);
                const isEditing = editingQId === q.id;

                if (isEditing) {
                  return (
                    <div 
                      key={q.id}
                      className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-5 space-y-3.5 shadow-lg animate-in fade-in"
                    >
                      <div className="flex items-center justify-between border-b border-amber-200 pb-2.5">
                        <span className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                          <Pencil className="w-4 h-4 text-amber-700" />
                          تعديل السؤال المباشر أثناء الإضافة
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSaveInlineEdit(q.id, true)}
                            className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs shadow-sm cursor-pointer"
                          >
                            حفظ وتحديد للاختبار
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveInlineEdit(q.id, false)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shadow-sm cursor-pointer"
                          >
                            حفظ فقط
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelInlineEdit}
                            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs border border-slate-300 cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">عنوان السؤال:</label>
                          <input
                            type="text"
                            value={editTitle}
                            onChange={e => setEditTitle(e.target.value)}
                            placeholder="عنوان السؤال"
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">نوع / تصنيف السؤال:</label>
                          <select
                            value={editType}
                            onChange={e => setEditType(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800"
                          >
                            <option value="verbal_analogy">تناظر لفظي</option>
                            <option value="sentence_completion">إكمال الجمل</option>
                            <option value="contextual_error">الخطأ السياقي</option>
                            <option value="reading_comprehension">استيعاب المقروء</option>
                            <option value="quantitative">كمي وحساب</option>
                            <option value="general">عام</option>
                          </select>
                        </div>
                      </div>

                      {editType === 'reading_comprehension' && (
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">النص القرائي (القطعة):</label>
                          <textarea
                            value={editPassage}
                            onChange={e => setEditPassage(e.target.value)}
                            rows={2}
                            placeholder="نص القطعة..."
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          نص السؤال (رأس المسألة أو الكلمتين) <span className="text-rose-500">*</span>:
                        </label>
                        <textarea
                          value={editContent}
                          onChange={e => setEditContent(e.target.value)}
                          rows={2}
                          required
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                        />
                      </div>

                      {/* Options with 1-click correct answer assignment */}
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-700">
                          الخيارات (انقر على الزر لتحديد الإجابة الصحيحة):
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {editOptions.map((opt, optIdx) => {
                            const letters = ['أ. ', 'ب. ', 'ج. ', 'د. ', 'هـ. '];
                            const isCorrect = (editCorrectAnswer || '').trim() === (opt || '').trim();

                            return (
                              <div key={optIdx} className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditCorrectAnswer(opt)}
                                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                                    isCorrect
                                      ? 'bg-emerald-500 text-white border-emerald-600 shadow-sm'
                                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                                  }`}
                                  title="تعيين كإجابة صحيحة"
                                >
                                  {isCorrect ? '✓ صحيحة' : 'تعيين صحيحة'}
                                </button>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={e => {
                                    const next = [...editOptions];
                                    next[optIdx] = e.target.value;
                                    setEditOptions(next);
                                    if (isCorrect) setEditCorrectAnswer(e.target.value);
                                  }}
                                  placeholder={`الخيار ${letters[optIdx] || optIdx + 1}`}
                                  className={`flex-1 px-3 py-1.5 bg-white border rounded-xl text-xs font-bold ${
                                    isCorrect ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950' : 'border-slate-300'
                                  }`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">الشرح والتوضيح للطالب:</label>
                        <input
                          type="text"
                          value={editExplanation}
                          onChange={e => setEditExplanation(e.target.value)}
                          placeholder="الشرح والتوضيح بعد الحل..."
                          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800"
                        />
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={q.id}
                    className={`border-2 rounded-2xl p-4 transition space-y-2.5 ${
                      isSelected
                        ? 'bg-blue-50/70 border-blue-500 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Select Toggle Button */}
                        <button
                          type="button"
                          onClick={() => toggleSelectQuestion(q.id)}
                          className={`w-6 h-6 rounded-lg flex items-center justify-center transition cursor-pointer border ${
                            isSelected
                              ? 'bg-blue-600 text-white border-blue-700'
                              : 'bg-white text-slate-300 border-slate-300 hover:border-blue-400'
                          }`}
                          title={isSelected ? 'إلغاء التحديد من هذا الاختبار' : 'تحديد وإضافة لهذا الاختبار'}
                        >
                          {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                        </button>

                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                          {q.question_type === 'verbal_analogy' ? 'تناظر لفظي' :
                           q.question_type === 'sentence_completion' ? 'إكمال الجمل' :
                           q.question_type === 'contextual_error' ? 'الخطأ السياقي' :
                           q.question_type === 'reading_comprehension' ? 'استيعاب المقروء' :
                           q.question_type === 'quantitative' ? 'كمي' : q.question_type}
                        </span>

                        <h4 className="font-bold text-xs text-slate-900">{q.title}</h4>

                        {isSelected && (
                          <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">
                            ✓ مضاف للاختبار
                          </span>
                        )}
                      </div>

                      {/* Action buttons on question */}
                      <div className="flex items-center gap-1.5">
                        {/* Inline Edit Button */}
                        <button
                          type="button"
                          onClick={() => handleStartInlineEdit(q)}
                          className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-slate-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                          title="تعديل هذا السؤال مباشرة"
                        >
                          <Pencil className="w-3.5 h-3.5 text-blue-600" />
                          <span>تعديل</span>
                        </button>

                        {/* Delete Question from Bank */}
                        {onDeleteQuestion && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteQId(q.id)}
                            className="p-1 bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 rounded-lg text-xs transition cursor-pointer"
                            title="حذف السؤال من بنك الأسئلة"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Passage Header & Whole-Passage Selection Button */}
                    {q.passage && q.passage.trim() !== '' && (() => {
                      const passageQuestions = questions.filter(item => item.passage && item.passage.trim() === q.passage?.trim());
                      const allPassageSelected = passageQuestions.every(item => selectedQuestionIds.includes(item.id));
                      const somePassageSelected = passageQuestions.some(item => selectedQuestionIds.includes(item.id));

                      return (
                        <div className="mr-8 bg-gradient-to-r from-indigo-50 to-blue-50/70 border border-indigo-200 rounded-xl p-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <BookOpen className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                            <div className="truncate">
                              <span className="font-black text-indigo-950 block text-[11px]">
                                القطعة القرائية ({passageQuestions.length} أسئلة مرتبطة بها)
                              </span>
                              <span className="text-[10px] text-slate-500 truncate block">
                                {q.passage.substring(0, 80)}...
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleSelectPassage(q.passage!)}
                            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs flex-shrink-0 ${
                              allPassageSelected
                                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                : somePassageSelected
                                ? 'bg-indigo-100 text-indigo-900 border border-indigo-300 hover:bg-indigo-200'
                                : 'bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-300'
                            }`}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>
                              {allPassageSelected
                                ? `✓ تم تحديد كامل أسئلة القطعة (${passageQuestions.length})`
                                : `تحديد جميع أسئلة هذه القطعة (${passageQuestions.length})`}
                            </span>
                          </button>
                        </div>
                      );
                    })()}

                    {/* Question Content */}
                    <p className="text-sm font-bold text-slate-900 pr-8 leading-relaxed">
                      {q.content}
                    </p>

                    {/* Options list */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-8">
                      {q.options.map((opt, optI) => {
                        const isCorrect = (opt || '').trim() === (q.correct_answer || '').trim();
                        const cleanText = cleanOptionText(opt);
                        const letters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                        const letter = letters[optI] || `${optI + 1}`;

                        return (
                          <div
                            key={optI}
                            className={`p-2 rounded-xl text-xs font-bold border flex items-center justify-between ${
                              isCorrect
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                : 'bg-slate-50/70 border-slate-200 text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-400 font-bold">{letter}.</span>
                              <span>{cleanText}</span>
                            </div>
                            {isCorrect && (
                              <span className="text-emerald-700 text-[11px] font-black bg-emerald-100 px-1.5 py-0.5 rounded">
                                ✓ الإجابة النموذجية
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <div className="pr-8 text-[11px] text-amber-900 bg-amber-50/80 p-2 rounded-xl border border-amber-200">
                        <span className="font-bold">الشرح: </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ======================================================== */}
        {/* LEFT COLUMN (38% Desktop): QUIZ SETTINGS & SELECTED LIST */}
        {/* ======================================================== */}
        <div className={`w-full md:w-[420px] lg:w-[460px] flex flex-col bg-slate-50 overflow-hidden flex-shrink-0 ${
          mobileActiveTab === 'questions' ? 'hidden md:flex' : 'flex'
        }`}>
          
          <div className="p-4 border-b border-slate-200 bg-white flex-shrink-0 flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 font-['Cairo',sans-serif] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-600" />
              <span>إعدادات الاختبار والأسئلة</span>
            </h2>
            <span className="text-xs bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-lg font-black">
              {selectedQuestionIds.length} سؤال مضاف
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            
            {/* Title & Description Card */}
            <div className="space-y-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  عنوان الاختبار <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="مثال: اختبار القدرات الشامل 1"
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl text-slate-900 font-bold text-xs focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  توجيهات ووصف الاختبار (اختياري)
                </label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="مثال: مدة الاختبار 15 دقيقة، ركز في قراءة الأسئلة جيداً..."
                  rows={2}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 text-xs focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {/* Time, Attempts, Password Card */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 shadow-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    <span>المدة بالدقائق</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="180"
                    value={timeLimitMinutes}
                    onChange={e => setTimeLimitMinutes(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">(0 يعني بدون مؤقت)</span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    عدد المحاولات
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={maxAttempts}
                    onChange={e => setMaxAttempts(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">(0 يعني محاولات مفتوحة)</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>كلمة مرور الاختبار (اختياري)</span>
                </label>
                <input
                  type="text"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="اتركها فارغة إذا كان الاختبار متاحاً للجميع"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>

              {/* Toggles */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                {/* Instant Answer Reveal Option */}
                <label className="flex items-start justify-between p-3 rounded-2xl bg-amber-50/80 border border-amber-300 hover:bg-amber-100/70 transition cursor-pointer">
                  <div className="flex-1 pr-1">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span className="text-xs font-black text-amber-950">ظهور الإجابة للطالب فور اختيار الخيار</span>
                    </div>
                    <span className="text-[10px] text-amber-800 font-medium block mt-0.5">
                      (نمط التدريب المباشر: تظهر الإجابة الصحيحة أو الخاطئة مع الشرح فوراً عند نقر الخيار)
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={showAnswerImmediatelyOnSelect}
                    onChange={e => setShowAnswerImmediatelyOnSelect(e.target.checked)}
                    className="w-4 h-4 text-amber-600 rounded cursor-pointer mt-0.5 accent-amber-500"
                  />
                </label>

                <label className="flex items-center justify-between p-2 rounded-xl bg-slate-50 hover:bg-slate-100 transition cursor-pointer">
                  <span className="text-xs font-bold text-slate-800">إظهار النتيجة للطالب فور الانتهاء</span>
                  <input
                    type="checkbox"
                    checked={showResultsImmediately}
                    onChange={e => setShowResultsImmediately(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-2 rounded-xl bg-slate-50 hover:bg-slate-100 transition cursor-pointer">
                  <span className="text-xs font-bold text-slate-800">ترتيب عشوائي للأسئلة لكل طالب</span>
                  <input
                    type="checkbox"
                    checked={randomizeOrder}
                    onChange={e => setRandomizeOrder(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Selected Questions Order & Reordering */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <span>ترتيب الأسئلة في هذا الاختبار</span>
                  <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full text-[11px]">
                    {selectedQuestionsList.length}
                  </span>
                </h3>
                {selectedQuestionsList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedQuestionIds([])}
                    className="text-[11px] text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                  >
                    إفراغ القائمة
                  </button>
                )}
              </div>

              {selectedQuestionsList.length === 0 ? (
                <div className="text-center py-8 px-4 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                  <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-600">لم تختر أي أسئلة للاختبار بعد</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    اختر الأسئلة من القائمة أو أضف سؤالاً جديداً مباشرة
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pl-1">
                  {selectedQuestionsList.map((q, idx) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 hover:bg-blue-50/50 rounded-xl border border-slate-200 transition"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-black flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {q.content || q.title}
                          </p>
                          <span className="text-[10px] text-slate-400 block">
                            {q.title}
                          </span>
                        </div>
                      </div>

                      {/* Actions: Move Up / Down, Edit, Remove */}
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartInlineEdit(q)}
                          className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                          title="تعديل هذا السؤال"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, 'up')}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-blue-600 disabled:opacity-20 cursor-pointer"
                          title="تحريك لأعلى"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, 'down')}
                          disabled={idx === selectedQuestionsList.length - 1}
                          className="p-1 text-slate-400 hover:text-blue-600 disabled:opacity-20 cursor-pointer"
                          title="تحريك لأسفل"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSelectQuestion(q.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="إزالة من الاختبار"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Bottom Save Bar */}
          <div className="p-4 bg-white border-t border-slate-200 flex-shrink-0">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving || selectedQuestionIds.length === 0}
              className="w-full py-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-black rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-md cursor-pointer font-['Cairo',sans-serif]"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : `حفظ ونشر الاختبار (${selectedQuestionIds.length} سؤال)`}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
