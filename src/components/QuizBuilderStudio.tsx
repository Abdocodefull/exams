import React, { useState, useMemo } from 'react';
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
  AlertTriangle,
  Tag,
  Folder,
  Layers,
  Copy,
  FileText
} from 'lucide-react';

export const PASSAGE_CATEGORIES = [
  { id: 'all', name: 'جميع التصنيفات', icon: '📁', color: 'bg-slate-100 text-slate-800 border-slate-300' },
  { id: 'scientific', name: 'علمية', icon: '🔬', color: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  { id: 'historical', name: 'تاريخية', icon: '📜', color: 'bg-amber-50 text-amber-900 border-amber-300' },
  { id: 'literary', name: 'أدبية', icon: '📖', color: 'bg-purple-50 text-purple-900 border-purple-300' },
  { id: 'social', name: 'اجتماعية', icon: '👥', color: 'bg-blue-50 text-blue-900 border-blue-300' },
  { id: 'intellectual', name: 'فكرية وفلسفية', icon: '💡', color: 'bg-indigo-50 text-indigo-900 border-indigo-300' },
  { id: 'environmental', name: 'بيئية وجغرافية', icon: '🌿', color: 'bg-teal-50 text-teal-900 border-teal-300' },
  { id: 'economic', name: 'اقتصادية ومالية', icon: '💰', color: 'bg-yellow-50 text-yellow-900 border-yellow-300' },
  { id: 'medical', name: 'طبية وصحية', icon: '🏥', color: 'bg-rose-50 text-rose-900 border-rose-300' },
  { id: 'general', name: 'عامة وثقافية', icon: '🌐', color: 'bg-slate-50 text-slate-800 border-slate-300' }
];

export interface PassageGroup {
  id: string;
  passageKey: string;
  title: string;
  category: string;
  passageText: string;
  questions: Question[];
  allSelected: boolean;
  someSelected: boolean;
  selectedCount: number;
}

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

  // Passage Categorization & Accordion states
  const [selectedPassageCategoryFilter, setSelectedPassageCategoryFilter] = useState('all');
  const [expandedPassageKeys, setExpandedPassageKeys] = useState<string[]>([]);
  const [editingPassageModal, setEditingPassageModal] = useState<{
    pg: PassageGroup;
    title: string;
    category: string;
    customCategory: string;
  } | null>(null);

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
  const [editPassageTitle, setEditPassageTitle] = useState('');
  const [editPassageCategory, setEditPassageCategory] = useState('عامة وثقافية');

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
  const [quickPassageTitle, setQuickPassageTitle] = useState('');
  const [quickPassageCategory, setQuickPassageCategory] = useState('علمية');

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

  // Toggle selection of all questions belonging to a specific passage group
  const handleToggleSelectPassageGroup = (pg: PassageGroup) => {
    const qIds = pg.questions.map(q => q.id);
    if (qIds.length === 0) return;

    if (pg.allSelected) {
      setSelectedQuestionIds(prev => prev.filter(id => !qIds.includes(id)));
      showToast(`تم إلغاء تحديد أسئلة قطعة "${pg.title}" (${qIds.length} أسئلة)`);
    } else {
      setSelectedQuestionIds(prev => Array.from(new Set([...prev, ...qIds])));
      showToast(`تمت إضافة جميع أسئلة قطعة "${pg.title}" للاختبار بنجاح (${qIds.length} أسئلة) 📖✅`);
    }
  };

  // Toggle accordion expand/collapse for a passage
  const toggleExpandPassage = (key: string) => {
    setExpandedPassageKeys(prev => 
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const expandAllPassages = (keys: string[]) => {
    setExpandedPassageKeys(keys);
    showToast('تم توسيع جميع القطع لعرض أسئلتها 📖');
  };

  const collapseAllPassages = () => {
    setExpandedPassageKeys([]);
    showToast('تم طي جميع القطع');
  };

  // Open modal to edit passage classification and title
  const handleOpenCategoryModal = (pg: PassageGroup, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const isStandardCat = PASSAGE_CATEGORIES.some(c => c.name === pg.category);
    setEditingPassageModal({
      pg,
      title: pg.title,
      category: isStandardCat ? pg.category : 'custom',
      customCategory: isStandardCat ? '' : pg.category
    });
  };

  // Save passage category and title to all its questions
  const handleSavePassageCategoryAndTitle = async () => {
    if (!editingPassageModal) return;
    const finalCategory = editingPassageModal.category === 'custom'
      ? (editingPassageModal.customCategory.trim() || 'عامة وثقافية')
      : editingPassageModal.category;
    const finalTitle = editingPassageModal.title.trim() || editingPassageModal.pg.title;

    for (const q of editingPassageModal.pg.questions) {
      await onUpdateQuestion(q.id, {
        passage_title: finalTitle,
        passage_category: finalCategory
      });
    }

    showToast(`تم حفظ تصنيف القطعة (${finalCategory}) وعنوانها بنجاح 🏷️✨`);
    setEditingPassageModal(null);
  };

  // Quick add a question into a specific passage
  const handleAddQuestionToPassage = (pg: PassageGroup, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setQuickType('reading_comprehension');
    setQuickPassage(pg.passageText);
    setQuickPassageTitle(pg.title);
    setQuickPassageCategory(pg.category);
    setQuickTitle(`${pg.title} (سؤال ${pg.questions.length + 1})`);
    setQuickContent('');
    setQuickOptions(['أ. ', 'ب. ', 'ج. ', 'د. ']);
    setQuickCorrectAnswer('');
    setQuickExplanation('');
    setShowQuickAdd(true);
    if (!expandedPassageKeys.includes(pg.passageKey)) {
      setExpandedPassageKeys(prev => [...prev, pg.passageKey]);
    }
  };

  // 1. Group questions with reading comprehension / passage into PassageGroup[]
  const passageGroups: PassageGroup[] = useMemo(() => {
    const map = new Map<string, { title: string; category: string; passageText: string; questions: Question[] }>();

    questions.forEach(q => {
      const pText = (q.passage || '').trim();
      const isComprehension = q.question_type === 'reading_comprehension' || pText.length > 0;
      if (!isComprehension) return;

      const key = pText || q.passage_title || q.title || `passage-${q.id}`;

      if (!map.has(key)) {
        let derivedTitle = q.passage_title || '';
        if (!derivedTitle) {
          derivedTitle = q.title.replace(/\s*\(سؤال\s*\d+\)/, '').replace(/\s*-\s*سؤال\s*\d+/, '').trim();
          if (!derivedTitle || derivedTitle.startsWith('سؤال')) {
            derivedTitle = pText ? (pText.split('\n')[0].substring(0, 45) + (pText.length > 45 ? '...' : '')) : 'قطعة استيعاب المقروء';
          }
        }
        const derivedCategory = q.passage_category || 'عامة وثقافية';
        map.set(key, {
          title: derivedTitle,
          category: derivedCategory,
          passageText: pText,
          questions: [q]
        });
      } else {
        const item = map.get(key)!;
        item.questions.push(q);
        if (!item.title && q.passage_title) item.title = q.passage_title;
        if ((item.category === 'عامة' || item.category === 'عامة وثقافية') && q.passage_category) {
          item.category = q.passage_category;
        }
      }
    });

    return Array.from(map.entries()).map(([key, item], idx) => {
      const qIds = item.questions.map(q => q.id);
      const selectedCount = qIds.filter(id => selectedQuestionIds.includes(id)).length;
      return {
        id: `pg-${idx}`,
        passageKey: key,
        title: item.title,
        category: item.category,
        passageText: item.passageText,
        questions: item.questions,
        allSelected: qIds.length > 0 && selectedCount === qIds.length,
        someSelected: selectedCount > 0 && selectedCount < qIds.length,
        selectedCount
      };
    });
  }, [questions, selectedQuestionIds]);

  // 2. Non-passage questions (verbal analogy, sentence completion, contextual error, quantitative, etc.)
  const nonPassageQuestions = useMemo(() => {
    return questions.filter(q => {
      const isComprehension = q.question_type === 'reading_comprehension' || (q.passage && q.passage.trim().length > 0);
      return !isComprehension;
    });
  }, [questions]);

  // 3. Filtered Passage Groups
  const filteredPassageGroups = useMemo(() => {
    if (selectedTypeFilter !== 'all' && selectedTypeFilter !== 'reading_comprehension') {
      return [];
    }

    return passageGroups.filter(pg => {
      if (selectedPassageCategoryFilter !== 'all') {
        const matchCat = pg.category === selectedPassageCategoryFilter ||
          (selectedPassageCategoryFilter === 'عامة وثقافية' && pg.category === 'عامة') ||
          pg.category.includes(selectedPassageCategoryFilter);
        if (!matchCat) return false;
      }

      if (selectionTab === 'selected' && pg.selectedCount === 0) return false;
      if (selectionTab === 'unselected' && pg.allSelected) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = pg.title.toLowerCase().includes(query);
        const matchesCat = pg.category.toLowerCase().includes(query);
        const matchesText = pg.passageText.toLowerCase().includes(query);
        const matchesAnyQ = pg.questions.some(q => 
          (q.title || '').toLowerCase().includes(query) ||
          (q.content || '').toLowerCase().includes(query) ||
          (q.options || []).some(opt => opt.toLowerCase().includes(query)) ||
          (q.explanation || '').toLowerCase().includes(query)
        );
        if (!matchesTitle && !matchesCat && !matchesText && !matchesAnyQ) return false;
      }

      return true;
    });
  }, [passageGroups, selectedTypeFilter, selectedPassageCategoryFilter, selectionTab, searchQuery]);

  // 4. Filtered Non-Passage Questions
  const filteredNonPassageQuestions = useMemo(() => {
    if (selectedTypeFilter === 'reading_comprehension') {
      return [];
    }

    return nonPassageQuestions.filter(q => {
      if (selectedTypeFilter !== 'all' && q.question_type !== selectedTypeFilter) {
        return false;
      }

      if (selectionTab === 'selected' && !selectedQuestionIds.includes(q.id)) return false;
      if (selectionTab === 'unselected' && selectedQuestionIds.includes(q.id)) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = (q.title || '').toLowerCase().includes(query);
        const matchesContent = (q.content || '').toLowerCase().includes(query);
        const matchesOptions = (q.options || []).some(opt => opt.toLowerCase().includes(query));
        if (!matchesTitle && !matchesContent && !matchesOptions) return false;
      }

      return true;
    });
  }, [nonPassageQuestions, selectedTypeFilter, selectionTab, searchQuery, selectedQuestionIds]);

  // Total visible questions across both
  const totalFilteredQuestionsCount = useMemo(() => {
    const passageQs = filteredPassageGroups.reduce((acc, pg) => acc + pg.questions.length, 0);
    return passageQs + filteredNonPassageQuestions.length;
  }, [filteredPassageGroups, filteredNonPassageQuestions]);

  // Available categories with real counts of passages
  const availableCategoriesWithCounts = useMemo(() => {
    return PASSAGE_CATEGORIES.map(cat => {
      if (cat.id === 'all') {
        return { ...cat, count: passageGroups.length };
      }
      const count = passageGroups.filter(pg => 
        pg.category === cat.name || 
        (cat.name === 'عامة وثقافية' && pg.category === 'عامة') ||
        pg.category.includes(cat.name)
      ).length;
      return { ...cat, count };
    });
  }, [passageGroups]);

  const handleSelectAllFiltered = () => {
    const pQIds = filteredPassageGroups.flatMap(pg => pg.questions.map(q => q.id));
    const nonPQIds = filteredNonPassageQuestions.map(q => q.id);
    const allFilteredIds = Array.from(new Set([...pQIds, ...nonPQIds]));
    setSelectedQuestionIds(prev => Array.from(new Set([...prev, ...allFilteredIds])));
    showToast(`تمت إضافة ${allFilteredIds.length} سؤال للاختبار بنجاح ✅`);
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
    setEditPassageTitle(q.passage_title || '');
    setEditPassageCategory(q.passage_category || 'عامة وثقافية');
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
      passage: editPassage.trim(),
      passage_title: editPassageTitle.trim(),
      passage_category: editPassageCategory.trim()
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
      passage: quickPassage.trim(),
      passage_title: quickPassageTitle.trim(),
      passage_category: quickPassageCategory.trim() || 'علمية'
    });

    if (created) {
      // Auto select newly created question into this quiz
      setSelectedQuestionIds(prev => [...prev, created.id]);
      setShowQuickAdd(false);
      setQuickTitle('');
      setQuickContent('');
      setQuickExplanation('');
      setQuickPassage('');
      setQuickPassageTitle('');
      setQuickPassageCategory('علمية');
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

      {/* Passage Categorization & Title Modal */}
      {editingPassageModal && (
        <div className="fixed inset-0 z-[10002] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border-2 border-indigo-100 text-right space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-slate-900 text-sm sm:text-base font-['Cairo',sans-serif]">
                    تصنيف وتسمية القطعة القرائية
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    تحديد التصنيف الموضوعي وعنوان القطعة لسهولة تنظيم الاختبارات
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingPassageModal(null)}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Passage Title Input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                عنوان القطعة:
              </label>
              <input
                type="text"
                value={editingPassageModal.title}
                onChange={e => setEditingPassageModal({ ...editingPassageModal, title: e.target.value })}
                placeholder="مثال: قطعة بلوتو والمجموعة الشمسية"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
              />
            </div>

            {/* Classification Selection */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                اختر تصنيف القطعة:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PASSAGE_CATEGORIES.filter(c => c.id !== 'all').map(cat => {
                  const isSelected = editingPassageModal.category === cat.name;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setEditingPassageModal({
                        ...editingPassageModal,
                        category: cat.name,
                        customCategory: ''
                      })}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <span className="text-base">{cat.icon}</span>
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Category Input */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPassageModal({ ...editingPassageModal, category: 'custom' })}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    editingPassageModal.category === 'custom'
                      ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  + تصنيف مخصص آخر...
                </button>
                {editingPassageModal.category === 'custom' && (
                  <input
                    type="text"
                    value={editingPassageModal.customCategory}
                    onChange={e => setEditingPassageModal({ ...editingPassageModal, customCategory: e.target.value })}
                    placeholder="اكتب اسم التصنيف الجديد هنا..."
                    className="mt-1.5 w-full px-3 py-2 bg-white border border-indigo-300 rounded-xl text-xs font-bold text-slate-900"
                    autoFocus
                  />
                )}
              </div>
            </div>

            {/* Passage text snippet preview */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
              <span className="font-bold text-slate-800 block">معاينة نص القطعة:</span>
              <p className="line-clamp-2 text-slate-500">
                {editingPassageModal.pg.passageText}
              </p>
              <span className="text-[10px] text-indigo-600 block pt-1 font-bold">
                ✓ سيتم تطبيق هذا التصنيف والعنوان تلقائياً على جميع أسئلة هذه القطعة ({editingPassageModal.pg.questions.length} أسئلة).
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingPassageModal(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSavePassageCategoryAndTitle}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs cursor-pointer shadow-md font-['Cairo',sans-serif]"
              >
                حفظ التصنيف والعنوان 💾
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
                  <option value="reading_comprehension">قطع استيعاب المقروء 📖 ({passageGroups.length} قطعة)</option>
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

            {/* Passage Category Filter Pills */}
            {(selectedTypeFilter === 'reading_comprehension' || (selectedTypeFilter === 'all' && passageGroups.length > 0)) && (
              <div className="pt-2 border-t border-slate-200/80">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  <span className="text-[11px] font-black text-slate-700 whitespace-nowrap flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-indigo-600" />
                    تصنيف القطع:
                  </span>
                  {availableCategoriesWithCounts.map(cat => {
                    const isSelected = selectedPassageCategoryFilter === (cat.id === 'all' ? 'all' : cat.name);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedPassageCategoryFilter(cat.id === 'all' ? 'all' : cat.name)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-bold transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-200 font-black'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        <span>{cat.icon}</span>
                        <span>{cat.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                          isSelected ? 'bg-white/30 text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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
                  الكل ({totalFilteredQuestionsCount})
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
                  تحديد المعروض ({totalFilteredQuestionsCount})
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
                  placeholder="عنوان السؤال (مثال: سؤال استيعاب 1)"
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
                  <option value="reading_comprehension">استيعاب المقروء (قطعة وأسئلة)</option>
                  <option value="quantitative">كمي وحساب</option>
                  <option value="general">عام</option>
                </select>
              </div>

              {quickType === 'reading_comprehension' && (
                <div className="space-y-2 p-3 bg-white/90 border border-amber-300 rounded-2xl">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-amber-950 mb-1">
                        عنوان القطعة (مثال: قطعة بلوتو والمجموعة الشمسية):
                      </label>
                      <input
                        type="text"
                        placeholder="عنوان القطعة..."
                        value={quickPassageTitle}
                        onChange={e => setQuickPassageTitle(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-amber-950 mb-1">
                        تصنيف القطعة:
                      </label>
                      <select
                        value={quickPassageCategory}
                        onChange={e => setQuickPassageCategory(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-bold text-slate-800"
                      >
                        {PASSAGE_CATEGORIES.filter(c => c.id !== 'all').map(c => (
                          <option key={c.id} value={c.name}>{c.icon} {c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-amber-950 mb-1">
                      نص القطعة القرائية الكامل:
                    </label>
                    <textarea
                      placeholder="الصق أو اكتب نص القطعة القرائية هنا..."
                      value={quickPassage}
                      onChange={e => setQuickPassage(e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs text-slate-900"
                    />
                  </div>
                </div>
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
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {filteredPassageGroups.length === 0 && filteredNonPassageQuestions.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <h3 className="text-sm font-bold text-slate-700">لا توجد أسئلة أو قطع مطابقة للبحث أو التصفية</h3>
                <p className="text-xs text-slate-400 mt-1">جرّب تغيير كلمات البحث أو تصنيف القطع أو أضف سؤالاً جديداً الآن</p>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(true)}
                  className="mt-4 px-4 py-2 bg-amber-400 text-slate-950 font-bold rounded-xl text-xs cursor-pointer shadow-sm"
                >
                  + إضافة سؤال جديد
                </button>
              </div>
            ) : (
              <>
                {/* 1. COMPREHENSION PASSAGES SECTION (القطع المصنفة وأسئلتها) */}
                {filteredPassageGroups.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2 pb-1 border-b border-indigo-100">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-indigo-600" />
                        <h3 className="text-xs font-black text-indigo-950 font-['Cairo',sans-serif]">
                          قطع استيعاب المقروء ({filteredPassageGroups.length} قطعة - {filteredPassageGroups.reduce((acc, p) => acc + p.questions.length, 0)} سؤال)
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => expandAllPassages(filteredPassageGroups.map(p => p.passageKey))}
                          className="px-2.5 py-1 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold cursor-pointer transition flex items-center gap-1"
                        >
                          <ChevronDown className="w-3 h-3" />
                          <span>توسيع جميع القطع</span>
                        </button>
                        <button
                          type="button"
                          onClick={collapseAllPassages}
                          className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-[11px] font-bold cursor-pointer transition flex items-center gap-1"
                        >
                          <ChevronUp className="w-3 h-3" />
                          <span>طي القطع</span>
                        </button>
                      </div>
                    </div>

                    {/* Passage Cards Accordion */}
                    <div className="space-y-3">
                      {filteredPassageGroups.map(pg => {
                        const isExpanded = expandedPassageKeys.includes(pg.passageKey);
                        const categoryInfo = PASSAGE_CATEGORIES.find(c => c.name === pg.category) || {
                          id: 'custom',
                          name: pg.category,
                          icon: '🏷️',
                          color: 'bg-indigo-50 text-indigo-800 border-indigo-300'
                        };

                        return (
                          <div
                            key={pg.id}
                            className={`rounded-2xl border-2 transition overflow-hidden shadow-sm ${
                              pg.allSelected
                                ? 'border-emerald-400 bg-emerald-50/20'
                                : pg.someSelected
                                ? 'border-amber-400 bg-amber-50/20'
                                : 'border-indigo-200 bg-white hover:border-indigo-300'
                            }`}
                          >
                            {/* Passage Header Bar */}
                            <div
                              onClick={() => toggleExpandPassage(pg.passageKey)}
                              className="p-3.5 sm:p-4 bg-gradient-to-r from-slate-50 via-indigo-50/40 to-slate-50 border-b border-indigo-100 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer select-none"
                            >
                              <div className="flex items-start sm:items-center gap-2.5 flex-1 min-w-0">
                                <div className={`w-7 h-7 rounded-xl flex items-center justify-center transition flex-shrink-0 ${
                                  isExpanded ? 'bg-indigo-600 text-white rotate-180' : 'bg-indigo-100 text-indigo-700'
                                }`}>
                                  <ChevronDown className="w-4 h-4 transition-transform" />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap mb-1">
                                    {/* Category Badge & Edit Button */}
                                    <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-lg border flex items-center gap-1 shadow-2xs ${categoryInfo.color}`}>
                                      <span>{categoryInfo.icon}</span>
                                      <span>{pg.category}</span>
                                    </span>

                                    <button
                                      type="button"
                                      onClick={(e) => handleOpenCategoryModal(pg, e)}
                                      className="text-[10px] font-bold text-indigo-700 hover:text-indigo-900 bg-white hover:bg-indigo-100/70 border border-indigo-300 px-2 py-0.5 rounded-md transition flex items-center gap-1 cursor-pointer"
                                      title="تعديل تصنيف القطعة أو عنوانها"
                                    >
                                      <Tag className="w-3 h-3 text-indigo-600" />
                                      <span>تصنيف القطعة</span>
                                    </button>

                                    {/* Question Count Badge */}
                                    <span className="text-[11px] font-bold bg-slate-200/80 text-slate-800 px-2 py-0.5 rounded-md">
                                      {pg.questions.length} أسئلة مرتبطة
                                    </span>

                                    {/* Selection State Badge */}
                                    {pg.allSelected ? (
                                      <span className="text-[10px] font-black bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md border border-emerald-300">
                                        ✓ محددة بالكامل ({pg.selectedCount}/{pg.questions.length})
                                      </span>
                                    ) : pg.someSelected ? (
                                      <span className="text-[10px] font-black bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md border border-amber-300">
                                        محدد {pg.selectedCount} من {pg.questions.length} أسئلة
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md">
                                        غير مضافة للاختبار
                                      </span>
                                    )}
                                  </div>

                                  {/* Passage Title */}
                                  <h4 className="text-sm font-black text-slate-900 truncate font-['Cairo',sans-serif]">
                                    {pg.title}
                                  </h4>
                                </div>
                              </div>

                              {/* Action Buttons for this passage */}
                              <div className="flex items-center gap-2 flex-shrink-0 mr-9 md:mr-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleSelectPassageGroup(pg);
                                  }}
                                  className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm ${
                                    pg.allSelected
                                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                      : pg.someSelected
                                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                  <span>
                                    {pg.allSelected
                                      ? `✓ محددة بالكامل (${pg.questions.length})`
                                      : `تحديد كل أسئلة القطعة (${pg.questions.length})`}
                                  </span>
                                </button>
                              </div>
                            </div>

                            {/* Snippet preview when collapsed */}
                            {!isExpanded && (
                              <div 
                                onClick={() => toggleExpandPassage(pg.passageKey)}
                                className="px-4 py-2.5 bg-slate-50/60 hover:bg-indigo-50/40 text-xs text-slate-600 cursor-pointer flex items-center justify-between gap-3 border-t border-slate-100 transition"
                              >
                                <p className="truncate flex-1 text-slate-500 text-[11px]">
                                  {pg.passageText ? `${pg.passageText.substring(0, 120)}...` : 'انقر لعرض أسئلة القطعة'}
                                </p>
                                <span className="text-[11px] font-black text-indigo-700 hover:text-indigo-900 whitespace-nowrap flex items-center gap-1">
                                  <span>عرض الأسئلة ({pg.questions.length})</span>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            )}

                            {/* Expanded Body: Full Reader + Questions List */}
                            {isExpanded && (
                              <div className="p-4 space-y-4 bg-white border-t border-indigo-100 animate-in fade-in duration-150">
                                {/* Full Passage Reader Box */}
                                <div className="bg-amber-50/50 border border-amber-200/90 rounded-2xl p-4 space-y-2.5">
                                  <div className="flex items-center justify-between border-b border-amber-200/70 pb-2 flex-wrap gap-2">
                                    <div className="flex items-center gap-2">
                                      <BookOpen className="w-4 h-4 text-amber-800" />
                                      <span className="text-xs font-black text-amber-950 font-['Cairo',sans-serif]">
                                        النص القرائي الكامل للقطعة:
                                      </span>
                                      <span className="text-[11px] text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded-md">
                                        {pg.passageText.split(/\s+/).filter(Boolean).length} كلمة
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(pg.passageText);
                                          showToast('تم نسخ نص القطعة إلى الحافظة بنجاح 📋');
                                        }}
                                        className="text-[11px] font-bold text-amber-900 hover:text-amber-950 bg-white border border-amber-300 px-2.5 py-1 rounded-lg flex items-center gap-1 transition cursor-pointer"
                                      >
                                        <Copy className="w-3 h-3 text-amber-700" />
                                        <span>نسخ النص</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => handleOpenCategoryModal(pg, e)}
                                        className="text-[11px] font-bold text-amber-900 hover:text-amber-950 bg-white border border-amber-300 px-2.5 py-1 rounded-lg flex items-center gap-1 transition cursor-pointer"
                                      >
                                        <Tag className="w-3 h-3 text-amber-700" />
                                        <span>تعديل التصنيف والعنوان</span>
                                      </button>
                                    </div>
                                  </div>
                                  <p className="text-xs sm:text-sm text-slate-800 leading-relaxed sm:leading-loose whitespace-pre-line font-medium pr-1">
                                    {pg.passageText}
                                  </p>
                                </div>

                                {/* Questions of this Passage */}
                                <div className="space-y-3 pt-1">
                                  <div className="flex items-center justify-between flex-wrap gap-2">
                                    <h5 className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                                      <Layers className="w-3.5 h-3.5 text-indigo-600" />
                                      <span>أسئلة هذه القطعة ({pg.questions.length} أسئلة):</span>
                                    </h5>
                                    <button
                                      type="button"
                                      onClick={(e) => handleAddQuestionToPassage(pg, e)}
                                      className="text-xs font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1 rounded-xl transition flex items-center gap-1 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>+ إضافة سؤال جديد لهذه القطعة</span>
                                    </button>
                                  </div>

                                  <div className="space-y-2.5">
                                    {pg.questions.map((q, qIdx) => {
                                      const isSelected = selectedQuestionIds.includes(q.id);
                                      const isEditing = editingQId === q.id;

                                      if (isEditing) {
                                        return (
                                          <div 
                                            key={q.id}
                                            className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-lg animate-in fade-in"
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
                                              <div className="space-y-2 p-3 bg-white/90 rounded-xl border border-amber-300">
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                  <div>
                                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">عنوان القطعة:</label>
                                                    <input
                                                      type="text"
                                                      value={editPassageTitle}
                                                      onChange={e => setEditPassageTitle(e.target.value)}
                                                      placeholder="عنوان القطعة..."
                                                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                                                    />
                                                  </div>
                                                  <div>
                                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">تصنيف القطعة:</label>
                                                    <select
                                                      value={editPassageCategory}
                                                      onChange={e => setEditPassageCategory(e.target.value)}
                                                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800"
                                                    >
                                                      {PASSAGE_CATEGORIES.filter(c => c.id !== 'all').map(c => (
                                                        <option key={c.id} value={c.name}>{c.icon} {c.name}</option>
                                                      ))}
                                                    </select>
                                                  </div>
                                                </div>
                                                <div>
                                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">النص القرائي (القطعة):</label>
                                                  <textarea
                                                    value={editPassage}
                                                    onChange={e => setEditPassage(e.target.value)}
                                                    rows={2}
                                                    placeholder="نص القطعة..."
                                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs"
                                                  />
                                                </div>
                                              </div>
                                            )}

                                            <div>
                                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                                نص السؤال <span className="text-rose-500">*</span>:
                                              </label>
                                              <textarea
                                                value={editContent}
                                                onChange={e => setEditContent(e.target.value)}
                                                rows={2}
                                                required
                                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                                              />
                                            </div>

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
                                          className={`border-2 rounded-2xl p-3.5 transition space-y-2.5 ${
                                            isSelected
                                              ? 'bg-blue-50/70 border-blue-500 shadow-sm'
                                              : 'bg-white border-indigo-100 hover:border-indigo-300'
                                          }`}
                                        >
                                          <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-2 flex-wrap">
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

                                              <span className="text-[11px] font-black px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 border border-indigo-200">
                                                سؤال {qIdx + 1} من {pg.questions.length}
                                              </span>

                                              <h4 className="font-bold text-xs text-slate-900">{q.title}</h4>

                                              {isSelected && (
                                                <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">
                                                  ✓ مضاف للاختبار
                                                </span>
                                              )}
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => handleStartInlineEdit(q)}
                                                className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-slate-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                                                title="تعديل هذا السؤال"
                                              >
                                                <Pencil className="w-3.5 h-3.5 text-blue-600" />
                                                <span>تعديل</span>
                                              </button>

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

                                          <p className="text-sm font-bold text-slate-900 pr-8 leading-relaxed">
                                            {q.content}
                                          </p>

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
                                    })}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. NON-PASSAGE QUESTIONS SECTION (الأسئلة الفردية) */}
                {filteredNonPassageQuestions.length > 0 && (
                  <div className="space-y-3 pt-2">
                    {filteredPassageGroups.length > 0 && (
                      <div className="flex items-center gap-2 pb-1 border-b border-slate-200">
                        <FileText className="w-4 h-4 text-slate-500" />
                        <h3 className="text-xs font-black text-slate-800 font-['Cairo',sans-serif]">
                          الأسئلة الفردية (التناظر اللفظي، إكمال الجمل، الخطأ السياقي، الكمي) ({filteredNonPassageQuestions.length} سؤال)
                        </h3>
                      </div>
                    )}
                    <div className="space-y-2.5">
                      {filteredNonPassageQuestions.map((q, idx) => {
                        const isSelected = selectedQuestionIds.includes(q.id);
                        const isEditing = editingQId === q.id;

                        if (isEditing) {
                          return (
                            <div 
                              key={q.id}
                              className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-lg animate-in fade-in"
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

                              <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                  نص السؤال <span className="text-rose-500">*</span>:
                                </label>
                                <textarea
                                  value={editContent}
                                  onChange={e => setEditContent(e.target.value)}
                                  rows={2}
                                  required
                                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                                />
                              </div>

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
                                   q.question_type === 'quantitative' ? 'كمي' : q.question_type}
                                </span>

                                <h4 className="font-bold text-xs text-slate-900">{q.title}</h4>

                                {isSelected && (
                                  <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">
                                    ✓ مضاف للاختبار
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleStartInlineEdit(q)}
                                  className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-slate-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                                  title="تعديل هذا السؤال مباشرة"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-blue-600" />
                                  <span>تعديل</span>
                                </button>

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

                            <p className="text-sm font-bold text-slate-900 pr-8 leading-relaxed">
                              {q.content}
                            </p>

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
                      })}
                    </div>
                  </div>
                )}
              </>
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
                          <span className="text-[10px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                            <span>{q.title}</span>
                            {(q.passage_title || q.passage) && (
                              <span className="text-[9px] bg-indigo-50 text-indigo-700 px-1.5 py-0.2 rounded font-bold border border-indigo-200">
                                📖 {q.passage_title || 'قطعة استيعاب'}
                              </span>
                            )}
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
