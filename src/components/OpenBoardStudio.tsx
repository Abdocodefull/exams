import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Question, Quiz, PPTXPresentation, PPTXSlide } from '../types';
import { 
  api, 
  cleanOptionText, 
  isAnswerCorrect, 
  resolveCorrectAnswerDisplay 
} from '../services/api';
import { 
  parsePresentationFiles,
  parsePPTXArrayBuffer,
  rehydrateImageSlidesBuffer,
  getAllAvailablePresentations, 
  getPPTXBinary,
  BUILT_IN_PRESENTATIONS 
} from '../utils/pptxService';
import { QudratLogoEmblem } from './BrandLogo';
import { AppLoader } from './AppLoader';
import { PowerPointSlideRenderer } from './PowerPointSlideRenderer';
import {
  MousePointer,
  PenTool,
  Highlighter,
  Eraser,
  Minus,
  MoveUpRight,
  Square,
  Circle as CircleIcon,
  Type,
  Undo2,
  Redo2,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  BookOpen,
  Sparkles,
  Clock,
  Calculator as CalculatorIcon,
  Ruler as RulerIcon,
  Sun,
  Grid,
  AlignJustify,
  Moon,
  Layout,
  Columns,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowRight,
  Play,
  Pause,
  FileText,
  X,
  Check,
  Ban,
  Presentation,
  Upload,
  FolderOpen,
  HelpCircle,
  Table as TableIcon,
  SlidersHorizontal,
  Edit3,
  Cloud,
  Plus,
  Loader2,
  GripVertical,
  GripHorizontal,
  PictureInPicture2
} from 'lucide-react';

interface OpenBoardStudioProps {
  quizzes: Quiz[];
  allQuestions: Question[];
  initialQuizId?: string | null;
  initialMode?: 'quiz' | 'powerpoint';
  onQuestionUpdated?: (updated: Question) => void;
  onClose: () => void;
}

type ToolType =
  | 'pointer'
  | 'pen'
  | 'highlighter'
  | 'laser'
  | 'eraser'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'text';

type BoardBackground = 'qudrat' | 'white' | 'grid' | 'lined' | 'dark';
type DockEdge = 'bottom' | 'right' | 'left' | 'top';

interface Point {
  x: number;
  y: number;
}

interface DrawElement {
  id: string;
  tool: ToolType;
  color: string;
  size: number;
  fontSize?: number;
  points: Point[];
  text?: string;
  refW?: number;
  refH?: number;
}

function getCategoryKicker(type: string): string {
  switch (type) {
    case 'verbal_analogy':
      return 'القسم اللفظي – تناظر لفظي';
    case 'sentence_completion':
      return 'القسم اللفظي – إكمال الجمل';
    case 'contextual_error':
      return 'القسم اللفظي – الخطأ السياقي';
    case 'reading_comprehension':
      return 'القسم اللفظي – استيعاب المقروء';
    case 'quantitative':
      return 'القسم الكمي – مسائل كمية';
    default:
      return 'القسم العام – سؤال تدريبي';
  }
}

// Custom 3D Ribbon Waves matching the Qudrat brand
const QudratSlideCornerRibbons: React.FC = () => {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0">
      {/* Top-Left 3D Golden Wave */}
      <svg
        viewBox="0 0 260 280"
        className="absolute -top-4 -left-4 w-40 h-44 sm:w-52 sm:h-56 drop-shadow-[0_14px_24px_rgba(245,158,11,0.28)]"
        fill="none"
      >
        <defs>
          <linearGradient id="ob_tl_ribbon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="45%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#ea580c" />
          </linearGradient>
          <linearGradient id="ob_tl_highlight" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M 85 -20 C 165 15, 165 110, 65 115 C -25 120, -25 205, 35 215 C 65 220, 45 260, -20 250"
          stroke="url(#ob_tl_ribbon)"
          strokeWidth="44"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 85 -20 C 165 15, 165 110, 65 115 C -25 120, -25 205, 35 215"
          stroke="url(#ob_tl_highlight)"
          strokeWidth="14"
          strokeLinecap="round"
        />
      </svg>

      {/* Bottom-Right 3D Golden Wave */}
      <svg
        viewBox="0 0 260 260"
        className="absolute -bottom-6 -right-6 w-36 h-36 sm:w-48 sm:h-48 drop-shadow-[0_14px_24px_rgba(234,88,12,0.28)]"
        fill="none"
      >
        <defs>
          <linearGradient id="ob_br_ribbon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>
        <path
          d="M 270 180 C 190 120, 175 65, 210 55 C 245 45, 260 155, 185 205 C 125 245, 145 280, 215 270"
          stroke="url(#ob_br_ribbon)"
          strokeWidth="38"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

export const OpenBoardStudio: React.FC<OpenBoardStudioProps> = ({
  quizzes,
  allQuestions,
  initialQuizId,
  initialMode = 'quiz',
  onQuestionUpdated,
  onClose
}) => {
  // Mode selection: 'quiz' | 'powerpoint'
  const [boardMode, setBoardMode] = useState<'quiz' | 'powerpoint'>(initialMode);

  // Selected quiz or bank source: quiz ID, '__ALL_QUESTIONS__', '__BLANK_BOARD__'
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    initialQuizId || (quizzes[0]?.id ?? '__ALL_QUESTIONS__')
  );
  const [boardQuestions, setBoardQuestions] = useState<Question[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [loadingBoard, setLoadingBoard] = useState<boolean>(false);

  // PowerPoint Presentation States
  const [presentations, setPresentations] = useState<PPTXPresentation[]>(() => getAllAvailablePresentations());
  const [activePresentationId, setActivePresentationId] = useState<string>(() => {
    const list = getAllAvailablePresentations();
    return list[0]?.id || BUILT_IN_PRESENTATIONS[0].id;
  });
  const [pptxSlideIndex, setPptxSlideIndex] = useState<number>(0);
  const [isUploadingPPTX, setIsUploadingPPTX] = useState<boolean>(false);
  const [uploadPPTXError, setUploadPPTXError] = useState<string>('');
  const [activePptxBuffer, setActivePptxBuffer] = useState<ArrayBuffer | null>(null);
  const [dismissPdfTip, setDismissPdfTip] = useState<boolean>(false);
  const pptxFileInputRef = useRef<HTMLInputElement>(null);

  // Current Slide / Question index for Quiz
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isScratchpadMode, setIsScratchpadMode] = useState<boolean>(false);

  // Question interaction states (per question ID)
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [eliminatedOptions, setEliminatedOptions] = useState<Record<string, number[]>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [curtainHidden, setCurtainHidden] = useState<Record<string, boolean>>({});

  // Passage layout customization (delta on top of screen-adaptive base font size)
  const [passageFontDelta, setPassageFontDelta] = useState<number>(0);
  const [passageSplitRatio, setPassageSplitRatio] = useState<'50-50' | '55-45' | '45-55'>('50-50');
  const [optionsGridMode, setOptionsGridMode] = useState<'grid2x2' | 'stack'>('grid2x2');

  // Responsive stage size measurement (for fluid font & option scaling)
  const slideBodyRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1200,
    h: typeof window !== 'undefined' ? Math.max(420, window.innerHeight - 160) : 640
  });

  // Live In-Board Question Editing Modal + Cloud Toast
  const [editingQuestionModalOpen, setEditingQuestionModalOpen] = useState<boolean>(false);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editType, setEditType] = useState<string>('verbal_analogy');
  const [editContent, setEditContent] = useState<string>('');
  const [editPassage, setEditPassage] = useState<string>('');
  const [showEditPassageField, setShowEditPassageField] = useState<boolean>(false);
  const [editOptions, setEditOptions] = useState<string[]>(['', '', '', '']);
  const [editCorrectIdx, setEditCorrectIdx] = useState<number>(0);
  const [editExplanation, setEditExplanation] = useState<string>('');
  const [isSavingQuestion, setIsSavingQuestion] = useState<boolean>(false);
  const [editQuestionError, setEditQuestionError] = useState<string>('');
  const [boardToast, setBoardToast] = useState<{ text: string; tone: 'success' | 'warning' } | null>(null);

  // OpenBoard Fixed Tool States
  const [activeTool, setActiveTool] = useState<ToolType>('pointer');
  const [strokeColor, setStrokeColor] = useState<string>('#e11d48');
  const [strokeSize, setStrokeSize] = useState<number>(4);
  const [boardBg, setBoardBg] = useState<BoardBackground>('qudrat');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Bottom Fixed Toolbar popup, collapse, drag & 4-edge adaptive docking state
  const [isBottomToolbarCollapsed, setIsBottomToolbarCollapsed] = useState<boolean>(false);
  const [toolbarDockEdge, setToolbarDockEdge] = useState<DockEdge>('bottom');
  const [toolbarFreePos, setToolbarFreePos] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingToolbar, setIsDraggingToolbar] = useState<boolean>(false);
  const [dragLivePos, setDragLivePos] = useState<{ x: number; y: number } | null>(null);
  const [dragSnapPreviewEdge, setDragSnapPreviewEdge] = useState<DockEdge | null>(null);

  // Fullscreen auto-hide edge proximity states
  const [topBarHoveredOrNear, setTopBarHoveredOrNear] = useState<boolean>(false);
  const [dockBarHoveredOrNear, setDockBarHoveredOrNear] = useState<boolean>(false);

  // Smart Widgets (Movable Windows)
  const [showCalculator, setShowCalculator] = useState<boolean>(false);
  const [calcExpression, setCalcExpression] = useState<string>('');
  const [calcPos, setCalcPos] = useState<{ x: number; y: number }>({ x: 48, y: 72 });
  const [showRuler, setShowRuler] = useState<boolean>(false);
  const [rulerPos, setRulerPos] = useState<{ x: number; y: number; angle: number }>({
    x: 220,
    y: 260,
    angle: 0
  });
  const [showFloatingTimer, setShowFloatingTimer] = useState<boolean>(false);
  const [floatingTimerPos, setFloatingTimerPos] = useState<{ x: number; y: number }>({ x: 36, y: 72 });
  const [editModalOffset, setEditModalOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [focusedWidget, setFocusedWidget] = useState<'calc' | 'ruler' | 'timer' | 'text'>('calc');
  const [spotlightActive, setSpotlightActive] = useState<boolean>(false);
  const [mousePos, setMousePos] = useState<Point>({ x: 500, y: 350 });
  const [showQuestionDrawer, setShowQuestionDrawer] = useState<boolean>(false);

  // Live Timer / Stopwatch
  const [timerSeconds, setTimerSeconds] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  // Drawing History per slide key (`q.id`, `scratch-${q.id}`, or `pptx_${presId}_slide_${idx}`)
  const [drawingsBySlide, setDrawingsBySlide] = useState<Record<string, DrawElement[]>>({});
  const [redoBySlide, setRedoBySlide] = useState<Record<string, DrawElement[]>>({});
  const [currentElement, setCurrentElement] = useState<DrawElement | null>(null);
  const [laserTrail, setLaserTrail] = useState<Point[]>([]);

  // Text input floating box & placed movable/resizable text state
  const [textPromptPos, setTextPromptPos] = useState<Point | null>(null);
  const [textPromptValue, setTextPromptValue] = useState<string>('');
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [liveTextDrag, setLiveTextDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [liveTextResize, setLiveTextResize] = useState<{
    id: string;
    fontSize: number;
    x: number;
    y: number;
  } | null>(null);
  const [canvasBoxSize, setCanvasBoxSize] = useState<{ w: number; h: number }>({ w: 1000, h: 620 });

  // Refs
  const boardContainerRef = useRef<HTMLDivElement>(null);
  const stageSurfaceRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef<boolean>(false);
  const topBarRef = useRef<HTMLElement>(null);
  const floatingToolbarRef = useRef<HTMLDivElement>(null);
  const isTopBarDirectHoverRef = useRef<boolean>(false);
  const isDockDirectHoverRef = useRef<boolean>(false);
  const topHideTimerRef = useRef<number | null>(null);
  const dockHideTimerRef = useRef<number | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const dragSnapRef = useRef<DockEdge | null>(null);
  const dragPosRef = useRef<{ x: number; y: number } | null>(null);
  const activeWindowDragRef = useRef<{
    target: 'calc' | 'ruler' | 'text' | 'timer' | 'editModal';
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    scale: number;
  } | null>(null);
  const placedTextDragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    currentX: number;
    currentY: number;
    scale: number;
  } | null>(null);
  const placedTextResizeRef = useRef<{
    id: string;
    corner: 'nw' | 'ne' | 'sw' | 'se';
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    origW: number;
    origH: number;
    originFontPx: number;
    currentX: number;
    currentY: number;
    currentFontPx: number;
    scale: number;
  } | null>(null);

  // Active Presentation object
  const activePresentation = useMemo(() => {
    return presentations.find(p => p.id === activePresentationId) || presentations[0] || BUILT_IN_PRESENTATIONS[0];
  }, [presentations, activePresentationId]);

  const currentPPTXSlide: PPTXSlide | null = useMemo(() => {
    if (!activePresentation || !activePresentation.slides) return null;
    return activePresentation.slides[pptxSlideIndex] || activePresentation.slides[0] || null;
  }, [activePresentation, pptxSlideIndex]);

  // Load raw binary ArrayBuffer from cache / IndexedDB and re-hydrate PPTX or image slides after reload
  useEffect(() => {
    let mounted = true;
    if (!activePresentation?.hasRawBinary) {
      setActivePptxBuffer(null);
      return;
    }
    const presId = activePresentation.id;
    const srcType = activePresentation.sourceType || 'pptx';
    const fileName = activePresentation.fileName;
    const needsPptxHydration = srcType === 'pptx' && !activePresentation.slides[0]?.elements;
    const needsImgHydration = srcType === 'images' && !activePresentation.slides[0]?.background?.imageSrc;

    getPPTXBinary(presId).then(async buf => {
      if (!mounted) return;
      setActivePptxBuffer(buf);
      if (!buf) return;

      if (needsPptxHydration) {
        try {
          const hydrated = await parsePPTXArrayBuffer(buf, fileName, presId);
          if (mounted) {
            setPresentations(prev => prev.map(p => (p.id === presId ? hydrated : p)));
          }
        } catch (err) {
          console.warn('Failed to re-hydrate cached PPTX presentation:', err);
        }
      } else if (needsImgHydration) {
        const slides = rehydrateImageSlidesBuffer(buf);
        if (mounted && slides) {
          setPresentations(prev => prev.map(p => (p.id === presId ? { ...p, slides } : p)));
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [activePresentation?.id, activePresentation?.hasRawBinary, activePresentation?.sourceType]);

  // Sync updated questions from parent bank without resetting slide index
  const allQuestionsRef = useRef<Question[]>(allQuestions);
  allQuestionsRef.current = allQuestions;

  useEffect(() => {
    const qMap = new Map(allQuestions.map(q => [q.id, q]));
    setBoardQuestions(prev => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next = prev.map(q => {
        const fresh = qMap.get(q.id);
        if (fresh && fresh !== q) {
          changed = true;
          return fresh;
        }
        return q;
      });
      return changed ? next : prev;
    });
  }, [allQuestions]);

  // Load questions whenever selectedSourceId or boardMode changes
  useEffect(() => {
    if (boardMode === 'powerpoint') return;
    let isMounted = true;
    const loadSource = async () => {
      setLoadingBoard(true);
      try {
        const latestAll = allQuestionsRef.current;
        if (selectedSourceId === '__BLANK_BOARD__') {
          if (!isMounted) return;
          setActiveQuiz(null);
          setBoardQuestions([]);
          setIsScratchpadMode(true);
          setCurrentIndex(0);
        } else if (selectedSourceId === '__ALL_QUESTIONS__') {
          if (!isMounted) return;
          setActiveQuiz(null);
          setBoardQuestions(latestAll);
          setIsScratchpadMode(false);
          setCurrentIndex(0);
        } else {
          const details = await api.getQuizById(selectedSourceId);
          if (!isMounted) return;
          if (details && details.quiz) {
            setActiveQuiz(details.quiz);
            setBoardQuestions(details.questions);
            setIsScratchpadMode(false);
            setCurrentIndex(0);
          } else {
            const fallbackQuiz = quizzes.find(q => q.id === selectedSourceId) || null;
            setActiveQuiz(fallbackQuiz);
            if (fallbackQuiz) {
              const qMap = new Map(latestAll.map(q => [q.id, q]));
              const matched = fallbackQuiz.questionIds
                .map(id => qMap.get(id))
                .filter(Boolean) as Question[];
              setBoardQuestions(matched);
            } else {
              setBoardQuestions(latestAll);
            }
            setCurrentIndex(0);
          }
        }
      } finally {
        if (isMounted) {
          setTimeout(() => setLoadingBoard(false), 200);
        }
      }
    };
    loadSource();
    return () => {
      isMounted = false;
    };
  }, [selectedSourceId, quizzes, boardMode]);

  // Fullscreen event listener to sync state with Escape key / F11
  useEffect(() => {
    const handleFsChange = () => {
      const doc = document as any;
      const isFs = Boolean(
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
      );
      setIsFullscreen(isFs);
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    document.addEventListener('mozfullscreenchange', handleFsChange);
    document.addEventListener('MSFullscreenChange', handleFsChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
      document.removeEventListener('mozfullscreenchange', handleFsChange);
      document.removeEventListener('MSFullscreenChange', handleFsChange);
    };
  }, []);

  // Reset Fullscreen hover states when exiting Fullscreen
  useEffect(() => {
    if (!isFullscreen) {
      setTopBarHoveredOrNear(false);
      setDockBarHoveredOrNear(false);
      isTopBarDirectHoverRef.current = false;
      isDockDirectHoverRef.current = false;
      if (topHideTimerRef.current) {
        window.clearTimeout(topHideTimerRef.current);
        topHideTimerRef.current = null;
      }
      if (dockHideTimerRef.current) {
        window.clearTimeout(dockHideTimerRef.current);
        dockHideTimerRef.current = null;
      }
    }
  }, [isFullscreen]);

  // Cleanup hover timers on unmount
  useEffect(() => {
    return () => {
      if (topHideTimerRef.current) window.clearTimeout(topHideTimerRef.current);
      if (dockHideTimerRef.current) window.clearTimeout(dockHideTimerRef.current);
    };
  }, []);

  // Dragging logic for the movable 4-edge adaptive drawing toolbar
  const handleToolbarDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const toolbarEl = floatingToolbarRef.current;
    const rect = toolbarEl?.getBoundingClientRect();
    const startLeft = rect ? rect.left : Math.max(16, e.clientX - 180);
    const startTop = rect ? rect.top : Math.max(16, e.clientY - 24);

    dragOffsetRef.current = {
      dx: e.clientX - startLeft,
      dy: e.clientY - startTop
    };
    const initialPos = { x: startLeft, y: startTop };
    dragPosRef.current = initialPos;
    dragSnapRef.current = null;
    setDragLivePos(initialPos);
    setDragSnapPreviewEdge(null);
    setIsDraggingToolbar(true);
  };

  useEffect(() => {
    if (!isDraggingToolbar) return;

    const handleMove = (ev: PointerEvent) => {
      const containerRect = boardContainerRef.current?.getBoundingClientRect() || {
        left: 0,
        top: 0,
        right: window.innerWidth,
        bottom: window.innerHeight,
        width: window.innerWidth,
        height: window.innerHeight
      };

      const toolbarEl = floatingToolbarRef.current;
      const tbW = toolbarEl?.offsetWidth || 320;
      const tbH = toolbarEl?.offsetHeight || 56;

      const nextX = Math.max(
        containerRect.left + 8,
        Math.min(containerRect.right - Math.min(tbW, containerRect.width - 16), ev.clientX - dragOffsetRef.current.dx)
      );
      const nextY = Math.max(
        containerRect.top + 8,
        Math.min(containerRect.bottom - Math.min(tbH, containerRect.height - 16), ev.clientY - dragOffsetRef.current.dy)
      );

      const livePos = { x: nextX, y: nextY };
      dragPosRef.current = livePos;
      setDragLivePos(livePos);

      // Compute proximity to the 4 edges for adaptive docking
      const dLeft = ev.clientX - containerRect.left;
      const dRight = containerRect.right - ev.clientX;
      const dTop = ev.clientY - containerRect.top;
      const dBottom = containerRect.bottom - ev.clientY;

      const sideThreshold = 135;
      const vertThreshold = 115;

      const candidates: { edge: DockEdge; score: number }[] = [];
      if (dLeft <= sideThreshold) candidates.push({ edge: 'left', score: dLeft / sideThreshold });
      if (dRight <= sideThreshold) candidates.push({ edge: 'right', score: dRight / sideThreshold });
      if (dTop <= vertThreshold) candidates.push({ edge: 'top', score: dTop / vertThreshold });
      if (dBottom <= vertThreshold) candidates.push({ edge: 'bottom', score: dBottom / vertThreshold });

      candidates.sort((a, b) => a.score - b.score);
      const snapEdge = candidates[0]?.edge || null;
      dragSnapRef.current = snapEdge;
      setDragSnapPreviewEdge(snapEdge);
    };

    const handleUp = () => {
      const snapped = dragSnapRef.current;
      const lastPos = dragPosRef.current;
      if (snapped) {
        setToolbarDockEdge(snapped);
        setToolbarFreePos(null);
      } else if (lastPos) {
        setToolbarFreePos(lastPos);
      }
      setIsDraggingToolbar(false);
      setDragLivePos(null);
      setDragSnapPreviewEdge(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isDraggingToolbar]);

  // Unified Window Dragging for Floating Widgets (Calculator, Ruler, Text Box, Floating Timer, Edit Modal)
  const startWidgetDrag = (
    target: 'calc' | 'ruler' | 'text' | 'timer' | 'editModal',
    e: React.PointerEvent
  ) => {
    e.stopPropagation();
    e.preventDefault();

    if (target !== 'editModal') {
      setFocusedWidget(target);
    }

    const scale = target === 'timer' || target === 'editModal' ? 1 : Math.max(0.5, zoomLevel / 100);
    const origin =
      target === 'calc'
        ? calcPos
        : target === 'ruler'
        ? { x: rulerPos.x, y: rulerPos.y }
        : target === 'timer'
        ? floatingTimerPos
        : target === 'editModal'
        ? editModalOffset
        : textPromptPos || { x: 80, y: 80 };

    activeWindowDragRef.current = {
      target,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: origin.x,
      originY: origin.y,
      scale
    };

    const handleWindowMove = (ev: PointerEvent) => {
      const drag = activeWindowDragRef.current;
      if (!drag) return;

      const dx = (ev.clientX - drag.startClientX) / drag.scale;
      const dy = (ev.clientY - drag.startClientY) / drag.scale;

      if (drag.target === 'editModal') {
        const maxX = Math.max(120, window.innerWidth * 0.35);
        const maxY = Math.max(80, window.innerHeight * 0.3);
        setEditModalOffset({
          x: Math.max(-maxX, Math.min(maxX, drag.originX + dx)),
          y: Math.max(-maxY, Math.min(maxY, drag.originY + dy))
        });
        return;
      }

      if (drag.target === 'timer') {
        const bRect = boardContainerRef.current?.getBoundingClientRect();
        const maxW = (bRect?.width || window.innerWidth) - 210;
        const maxH = (bRect?.height || window.innerHeight) - 70;
        setFloatingTimerPos({
          x: Math.max(8, Math.min(maxW, drag.originX + dx)),
          y: Math.max(8, Math.min(maxH, drag.originY + dy))
        });
        return;
      }

      const stageEl = stageSurfaceRef.current;
      const stageW = stageEl?.clientWidth || 1000;
      const stageH = stageEl?.clientHeight || 620;

      if (drag.target === 'calc') {
        setCalcPos({
          x: Math.max(8, Math.min(Math.max(8, stageW - 268), drag.originX + dx)),
          y: Math.max(8, Math.min(Math.max(8, stageH - 220), drag.originY + dy))
        });
      } else if (drag.target === 'ruler') {
        setRulerPos(prev => ({
          ...prev,
          x: Math.max(-160, Math.min(Math.max(40, stageW - 120), drag.originX + dx)),
          y: Math.max(-20, Math.min(Math.max(40, stageH - 56), drag.originY + dy))
        }));
      } else if (drag.target === 'text') {
        setTextPromptPos({
          x: Math.max(8, Math.min(Math.max(8, stageW - 290), drag.originX + dx)),
          y: Math.max(8, Math.min(Math.max(8, stageH - 64), drag.originY + dy))
        });
      }
    };

    const handleWindowUp = () => {
      activeWindowDragRef.current = null;
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowUp);
      window.removeEventListener('pointercancel', handleWindowUp);
    };

    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('pointerup', handleWindowUp);
    window.addEventListener('pointercancel', handleWindowUp);
  };

  // Drag-and-move placed text annotations directly on the board after placement
  const startPlacedTextDrag = (
    el: DrawElement,
    originX: number,
    originY: number,
    e: React.PointerEvent
  ) => {
    e.stopPropagation();
    e.preventDefault();

    if (activeTool === 'eraser') {
      setDrawingsBySlide(prev => ({
        ...prev,
        [slideKey]: (prev[slideKey] || []).filter(item => item.id !== el.id)
      }));
      return;
    }

    if (activeTool !== 'pointer' && activeTool !== 'text') return;
    setSelectedTextId(el.id);

    const scale = Math.max(0.5, zoomLevel / 100);
    placedTextDragRef.current = {
      id: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX,
      originY,
      currentX: originX,
      currentY: originY,
      scale
    };
    setLiveTextDrag({ id: el.id, x: originX, y: originY });

    const handleTextMove = (ev: PointerEvent) => {
      const drag = placedTextDragRef.current;
      if (!drag) return;

      const stageEl = stageSurfaceRef.current;
      const stageW = stageEl?.clientWidth || canvasBoxSize.w || 1000;
      const stageH = stageEl?.clientHeight || canvasBoxSize.h || 620;

      const dx = (ev.clientX - drag.startClientX) / drag.scale;
      const dy = (ev.clientY - drag.startClientY) / drag.scale;

      const nextX = Math.max(4, Math.min(Math.max(40, stageW - 60), drag.originX + dx));
      const nextY = Math.max(4, Math.min(Math.max(30, stageH - 36), drag.originY + dy));

      drag.currentX = nextX;
      drag.currentY = nextY;
      setLiveTextDrag({ id: drag.id, x: nextX, y: nextY });
    };

    const handleTextUp = () => {
      const drag = placedTextDragRef.current;
      placedTextDragRef.current = null;
      setLiveTextDrag(null);

      if (drag && Math.hypot(drag.currentX - drag.originX, drag.currentY - drag.originY) > 1) {
        const canvas = canvasRef.current;
        const stageEl = stageSurfaceRef.current;
        const refW = canvas?.width || stageEl?.clientWidth || canvasBoxSize.w || 1000;
        const refH = canvas?.height || stageEl?.clientHeight || canvasBoxSize.h || 620;
        setDrawingsBySlide(prev => ({
          ...prev,
          [slideKey]: (prev[slideKey] || []).map(item =>
            item.id === drag.id
              ? { ...item, points: [{ x: drag.currentX, y: drag.currentY }], refW, refH }
              : item
          )
        }));
      }

      window.removeEventListener('pointermove', handleTextMove);
      window.removeEventListener('pointerup', handleTextUp);
      window.removeEventListener('pointercancel', handleTextUp);
    };

    window.addEventListener('pointermove', handleTextMove);
    window.addEventListener('pointerup', handleTextUp);
    window.addEventListener('pointercancel', handleTextUp);
  };

  // Corner-drag resizing for placed text boxes (like dragging corners of an image)
  const startPlacedTextResize = (
    el: DrawElement,
    corner: 'nw' | 'ne' | 'sw' | 'se',
    originX: number,
    originY: number,
    originFontPx: number,
    e: React.PointerEvent
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedTextId(el.id);

    const boxEl = (e.currentTarget as HTMLElement).parentElement;
    const origW = Math.max(32, boxEl?.offsetWidth || 100);
    const origH = Math.max(24, boxEl?.offsetHeight || 36);
    const scale = Math.max(0.5, zoomLevel / 100);

    placedTextResizeRef.current = {
      id: el.id,
      corner,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX,
      originY,
      origW,
      origH,
      originFontPx,
      currentX: originX,
      currentY: originY,
      currentFontPx: originFontPx,
      scale
    };
    setLiveTextResize({ id: el.id, fontSize: originFontPx, x: originX, y: originY });

    const handleResizeMove = (ev: PointerEvent) => {
      const r = placedTextResizeRef.current;
      if (!r) return;

      const stageEl = stageSurfaceRef.current;
      const stageW = stageEl?.clientWidth || canvasBoxSize.w || 1000;
      const stageH = stageEl?.clientHeight || canvasBoxSize.h || 620;

      const dx = (ev.clientX - r.startClientX) / r.scale;
      const dy = (ev.clientY - r.startClientY) / r.scale;

      // Positive outward delta grows the text box regardless of which corner is grabbed
      const dxOut = r.corner === 'ne' || r.corner === 'se' ? dx : -dx;
      const dyOut = r.corner === 'sw' || r.corner === 'se' ? dy : -dy;

      const factorW = (r.origW + dxOut) / Math.max(28, r.origW);
      const factorH = (r.origH + dyOut) / Math.max(22, r.origH);
      const scaleFactor =
        Math.abs(factorW - 1) >= Math.abs(factorH - 1) ? factorW : factorH;

      const nextFontPx = Math.round(Math.max(12, Math.min(130, r.originFontPx * scaleFactor)));
      const appliedRatio = nextFontPx / Math.max(12, r.originFontPx);

      const rawNextX =
        r.corner === 'nw' || r.corner === 'sw'
          ? r.originX - r.origW * (appliedRatio - 1)
          : r.originX;
      const rawNextY =
        r.corner === 'nw' || r.corner === 'ne'
          ? r.originY - r.origH * (appliedRatio - 1)
          : r.originY;

      const nextX = Math.max(4, Math.min(Math.max(40, stageW - 48), rawNextX));
      const nextY = Math.max(4, Math.min(Math.max(24, stageH - 28), rawNextY));

      r.currentX = nextX;
      r.currentY = nextY;
      r.currentFontPx = nextFontPx;
      setLiveTextResize({ id: r.id, fontSize: nextFontPx, x: nextX, y: nextY });
    };

    const handleResizeUp = () => {
      const r = placedTextResizeRef.current;
      placedTextResizeRef.current = null;
      setLiveTextResize(null);

      if (r && (r.currentFontPx !== r.originFontPx || r.currentX !== r.originX || r.currentY !== r.originY)) {
        const canvas = canvasRef.current;
        const stageEl = stageSurfaceRef.current;
        const refW = canvas?.width || stageEl?.clientWidth || canvasBoxSize.w || 1000;
        const refH = canvas?.height || stageEl?.clientHeight || canvasBoxSize.h || 620;
        setDrawingsBySlide(prev => ({
          ...prev,
          [slideKey]: (prev[slideKey] || []).map(item =>
            item.id === r.id
              ? {
                  ...item,
                  fontSize: r.currentFontPx,
                  points: [{ x: r.currentX, y: r.currentY }],
                  refW,
                  refH
                }
              : item
          )
        }));
      }

      window.removeEventListener('pointermove', handleResizeMove);
      window.removeEventListener('pointerup', handleResizeUp);
      window.removeEventListener('pointercancel', handleResizeUp);
    };

    window.addEventListener('pointermove', handleResizeMove);
    window.addEventListener('pointerup', handleResizeUp);
    window.addEventListener('pointercancel', handleResizeUp);
  };

  // Fullscreen edge proximity reveal/auto-hide tracking
  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isFullscreen || isDraggingToolbar) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const distRight = rect.right - e.clientX;
    const distBottom = rect.bottom - e.clientY;

    // 1. Top bar proximity
    const topThreshold = topBarHoveredOrNear ? 115 : 44;
    if (relY <= topThreshold || isTopBarDirectHoverRef.current) {
      if (topHideTimerRef.current) {
        window.clearTimeout(topHideTimerRef.current);
        topHideTimerRef.current = null;
      }
      if (!topBarHoveredOrNear) setTopBarHoveredOrNear(true);
    } else if (topBarHoveredOrNear && !topHideTimerRef.current) {
      topHideTimerRef.current = window.setTimeout(() => {
        topHideTimerRef.current = null;
        if (!isTopBarDirectHoverRef.current) {
          setTopBarHoveredOrNear(false);
        }
      }, 550);
    }

    // 2. Movable drawing toolbar proximity based on current dock edge or free position
    let nearDock = isDockDirectHoverRef.current;
    if (!nearDock) {
      if (toolbarFreePos) {
        const tbRect = floatingToolbarRef.current?.getBoundingClientRect();
        if (tbRect) {
          const pad = 64;
          nearDock =
            e.clientX >= tbRect.left - pad &&
            e.clientX <= tbRect.right + pad &&
            e.clientY >= tbRect.top - pad &&
            e.clientY <= tbRect.bottom + pad;
        }
      } else if (toolbarDockEdge === 'bottom') {
        const nearBottomCenter =
          distBottom <= (dockBarHoveredOrNear ? 140 : 68) &&
          Math.abs(relX - rect.width / 2) <= 320;
        const nearBottomEdge = distBottom <= 36 && distRight > 360;
        nearDock = nearBottomCenter || nearBottomEdge;
      } else if (toolbarDockEdge === 'top') {
        nearDock = relY <= (dockBarHoveredOrNear ? 135 : 54);
      } else if (toolbarDockEdge === 'right') {
        nearDock = distRight <= (dockBarHoveredOrNear ? 130 : 54) && distBottom > 88;
      } else if (toolbarDockEdge === 'left') {
        nearDock = relX <= (dockBarHoveredOrNear ? 130 : 54);
      }
    }

    if (nearDock) {
      if (dockHideTimerRef.current) {
        window.clearTimeout(dockHideTimerRef.current);
        dockHideTimerRef.current = null;
      }
      if (!dockBarHoveredOrNear) setDockBarHoveredOrNear(true);
    } else if (dockBarHoveredOrNear && !dockHideTimerRef.current) {
      dockHideTimerRef.current = window.setTimeout(() => {
        dockHideTimerRef.current = null;
        if (!isDockDirectHoverRef.current) {
          setDockBarHoveredOrNear(false);
        }
      }, 550);
    }
  };

  // Keyboard navigation shortcuts (ArrowRight, ArrowLeft, Space)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingQuestionModalOpen) {
        if (e.key === 'Escape') setEditingQuestionModalOpen(false);
        return;
      }

      // Don't trigger shortcuts if typing inside an input, textarea, or select
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target as HTMLElement).isContentEditable
      ) {
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'PageDown') {
        // Next slide / question (In RTL, Left is Next)
        if (boardMode === 'powerpoint') {
          if (activePresentation && pptxSlideIndex < activePresentation.slides.length - 1) {
            setPptxSlideIndex(prev => prev + 1);
            setIsScratchpadMode(false);
          }
        } else {
          if (currentIndex < boardQuestions.length - 1) {
            setCurrentIndex(prev => prev + 1);
            setIsScratchpadMode(false);
          }
        }
      } else if (e.key === 'ArrowRight' || e.key === 'PageUp') {
        // Previous slide / question (In RTL, Right is Previous)
        if (boardMode === 'powerpoint') {
          if (pptxSlideIndex > 0) {
            setPptxSlideIndex(prev => prev - 1);
            setIsScratchpadMode(false);
          }
        } else {
          if (currentIndex > 0) {
            setCurrentIndex(prev => prev - 1);
            setIsScratchpadMode(false);
          }
        }
      } else if (e.key === 'f' || e.key === 'F') {
        // 'F' key toggles fullscreen
        toggleFullscreen();
      } else if (e.key === 'Escape') {
        setShowQuestionDrawer(false);
        setTextPromptPos(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [boardMode, pptxSlideIndex, activePresentation, currentIndex, boardQuestions, editingQuestionModalOpen]);

  // Measure live slide stage dimensions so font size & options adapt smoothly to screen space
  useEffect(() => {
    const measureStage = () => {
      const el = slideBodyRef.current;
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setStageSize(prev => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    measureStage();
    const observer = new ResizeObserver(measureStage);
    if (slideBodyRef.current) {
      observer.observe(slideBodyRef.current);
    }
    window.addEventListener('resize', measureStage);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measureStage);
    };
  }, [loadingBoard, boardMode, isFullscreen, isBottomToolbarCollapsed]);

  // Timer interval
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const currentQuestion: Question | null = boardQuestions[currentIndex] || null;

  // Compute screen-adaptive typography & option card sizing based on available board dimensions and question density
  const adaptiveLayout = useMemo(() => {
    const w = stageSize.w || 1024;
    const h = stageSize.h || 600;
    const qLen = currentQuestion?.content?.trim().length || 0;
    const opts = currentQuestion?.options || [];
    const maxOptLen = opts.length > 0 ? Math.max(...opts.map(o => cleanOptionText(o).length)) : 12;
    const optCount = opts.length || 4;

    const qDensityFactor = qLen > 220 ? 0.72 : qLen > 140 ? 0.84 : qLen > 75 ? 0.94 : 1.08;
    const optDensityFactor = maxOptLen > 70 ? 0.76 : maxOptLen > 42 ? 0.88 : maxOptLen > 24 ? 0.96 : 1.06;
    const rowFactor = optCount > 4 || optionsGridMode === 'stack' ? 0.88 : 1;

    const questionFontPx = Math.round(
      Math.max(18, Math.min(54, Math.min(w * 0.036, h * 0.068) * qDensityFactor))
    );
    const kickerFontPx = Math.round(Math.max(12, Math.min(22, Math.min(w * 0.015, h * 0.026))));
    const optionFontPx = Math.round(
      Math.max(14, Math.min(34, Math.min(w * 0.024, h * 0.044) * optDensityFactor * rowFactor))
    );
    const badgeSizePx = Math.round(Math.max(30, Math.min(54, optionFontPx * 1.65)));
    const badgeFontPx = Math.round(Math.max(13, Math.min(24, optionFontPx * 0.88)));
    const optionPadY = Math.round(Math.max(9, Math.min(24, h * 0.024 * rowFactor)));
    const optionPadX = Math.round(Math.max(12, Math.min(28, w * 0.018)));
    const gridGapPx = Math.round(Math.max(10, Math.min(26, Math.min(w * 0.016, h * 0.026))));
    const sectionGapPx = Math.round(Math.max(14, Math.min(34, h * 0.036)));
    const containerMaxW = Math.round(Math.max(760, Math.min(1440, w * 0.92)));
    const explanationFontPx = Math.round(Math.max(13, Math.min(22, optionFontPx * 0.8)));

    const pLen = currentQuestion?.passage?.trim().length || 0;
    const passageDensity = pLen > 900 ? 0.86 : pLen > 500 ? 0.94 : 1.04;
    const splitBasePassagePx = Math.round(
      Math.max(13, Math.min(24, Math.min(w * 0.016, h * 0.032) * passageDensity))
    );
    const splitQuestionPx = Math.round(
      Math.max(16, Math.min(34, Math.min(w * 0.022, h * 0.044) * qDensityFactor))
    );
    const splitOptionPx = Math.round(
      Math.max(13, Math.min(24, Math.min(w * 0.016, h * 0.032) * optDensityFactor))
    );
    const splitBadgePx = Math.round(Math.max(28, Math.min(42, splitOptionPx * 1.65)));
    const splitOptionPadY = Math.round(Math.max(8, Math.min(18, h * 0.018)));

    return {
      questionFontPx,
      kickerFontPx,
      optionFontPx,
      badgeSizePx,
      badgeFontPx,
      optionPadY,
      optionPadX,
      gridGapPx,
      sectionGapPx,
      containerMaxW,
      explanationFontPx,
      splitBasePassagePx,
      splitQuestionPx,
      splitOptionPx,
      splitBadgePx,
      splitOptionPadY
    };
  }, [stageSize.w, stageSize.h, currentQuestion, optionsGridMode]);

  const effectivePassageFontPx = Math.max(12, Math.min(34, adaptiveLayout.splitBasePassagePx + passageFontDelta));

  const showBoardToast = (text: string, tone: 'success' | 'warning' = 'success') => {
    setBoardToast({ text, tone });
    setTimeout(() => {
      setBoardToast(prev => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const openEditCurrentQuestionModal = () => {
    if (!currentQuestion) return;
    const opts = currentQuestion.options.length > 0 ? [...currentQuestion.options] : ['أ. ', 'ب. ', 'ج. ', 'د. '];
    const matchedCorrectIdx = opts.findIndex(opt =>
      isAnswerCorrect(opt, currentQuestion.correct_answer, opts)
    );
    setEditTitle(currentQuestion.title || 'سؤال');
    setEditType(currentQuestion.question_type || 'general');
    setEditContent(currentQuestion.content || '');
    setEditPassage(currentQuestion.passage || '');
    setShowEditPassageField(Boolean(currentQuestion.passage?.trim()) || currentQuestion.question_type === 'reading_comprehension');
    setEditOptions(opts);
    setEditCorrectIdx(matchedCorrectIdx >= 0 ? matchedCorrectIdx : 0);
    setEditExplanation(currentQuestion.explanation || '');
    setEditQuestionError('');
    setEditModalOffset({ x: 0, y: 0 });
    setEditingQuestionModalOpen(true);
  };

  const handleSaveEditedQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion) return;

    const cleanContent = editContent.trim();
    if (!cleanContent) {
      setEditQuestionError('الرجاء كتابة نص السؤال.');
      return;
    }

    const cleanedOptions = editOptions.map(o => o.trim()).filter(Boolean);
    if (cleanedOptions.length < 2) {
      setEditQuestionError('الرجاء كتابة خيارين على الأقل.');
      return;
    }

    // Resolve chosen correct option cleanly even if empty slots before it were filtered out
    const chosenRaw = editOptions[editCorrectIdx]?.trim() || cleanedOptions[0];
    const correctAnswer = cleanedOptions.includes(chosenRaw) ? chosenRaw : cleanedOptions[0];

    setIsSavingQuestion(true);
    setEditQuestionError('');

    try {
      const updates: Partial<Question> = {
        title: editTitle.trim() || currentQuestion.title || 'سؤال',
        question_type: editType,
        content: cleanContent,
        options: cleanedOptions,
        correct_answer: correctAnswer,
        explanation: editExplanation.trim(),
        passage: editPassage.trim()
      };

      const { question: savedQ, cloudSaved } = await api.updateQuestionWithCloudStatus(
        currentQuestion.id,
        updates
      );

      const finalQuestion: Question = savedQ || { ...currentQuestion, ...updates };
      setBoardQuestions(prev => prev.map(q => (q.id === finalQuestion.id ? finalQuestion : q)));
      onQuestionUpdated?.(finalQuestion);
      setEditingQuestionModalOpen(false);

      if (cloudSaved) {
        showBoardToast('تم حفظ تعديلات السؤال في بنك الأسئلة السحابي بنجاح ☁️', 'success');
      } else {
        showBoardToast('تم حفظ التعديل على السبورة محلياً (تعذر الوصول للسحابة حالياً)', 'warning');
      }
    } catch (err: any) {
      setEditQuestionError(err?.message || 'حدث خطأ أثناء حفظ التعديلات.');
    } finally {
      setIsSavingQuestion(false);
    }
  };

  // Slide Key calculation for saving canvas drawings per slide
  const slideKey = useMemo(() => {
    if (boardMode === 'powerpoint') {
      const presId = activePresentation?.id || 'default_pptx';
      const sId = currentPPTXSlide?.id || `slide_${pptxSlideIndex}`;
      return isScratchpadMode ? `scratch_pptx_${presId}_${sId}` : `pptx_${presId}_${sId}`;
    }
    if (selectedSourceId === '__BLANK_BOARD__') return 'blank_board_main';
    const baseId = currentQuestion?.id || `slide_${currentIndex}`;
    return isScratchpadMode ? `scratch_${baseId}` : baseId;
  }, [boardMode, activePresentation, currentPPTXSlide, pptxSlideIndex, selectedSourceId, currentQuestion, currentIndex, isScratchpadMode]);

  const currentElements = useMemo(
    () => drawingsBySlide[slideKey] || [],
    [drawingsBySlide, slideKey]
  );

  // Sibling questions sharing passage
  const siblingPassageQuestions = useMemo(() => {
    if (boardMode === 'powerpoint' || !currentQuestion?.passage || !currentQuestion.passage.trim()) return [];
    const normalizedPassage = currentQuestion.passage.trim();
    return boardQuestions
      .map((q, idx) => ({ q, idx }))
      .filter(item => item.q.passage && item.q.passage.trim() === normalizedPassage);
  }, [boardMode, boardQuestions, currentQuestion]);

  // Robust Fullscreen Handler (handles iframes, vendor prefixes, and window fullscreen fallback)
  const toggleFullscreen = async () => {
    try {
      const doc = document as any;
      const elem = boardContainerRef.current as any;
      const isCurrentlyFullscreen = Boolean(
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
      );

      if (!isCurrentlyFullscreen) {
        if (elem && elem.requestFullscreen) {
          await elem.requestFullscreen();
        } else if (elem && elem.webkitRequestFullscreen) {
          await elem.webkitRequestFullscreen();
        } else if (elem && elem.mozRequestFullScreen) {
          await elem.mozRequestFullScreen();
        } else if (elem && elem.msRequestFullscreen) {
          await elem.msRequestFullscreen();
        } else if (doc.documentElement.requestFullscreen) {
          await doc.documentElement.requestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        } else if (doc.mozCancelFullScreen) {
          await doc.mozCancelFullScreen();
        } else if (doc.msExitFullscreen) {
          await doc.msExitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch (err) {
      console.warn('Native fullscreen rejected or restricted by iframe permissions, toggling window fullscreen fallback:', err);
      setIsFullscreen(prev => !prev);
    }
  };

  // Render Canvas strokes
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const allToDraw = currentElement ? [...currentElements, currentElement] : currentElements;

    allToDraw.forEach(el => {
      if (!el.points || el.points.length === 0) return;
      const sx = el.refW && el.refW > 0 ? canvas.width / el.refW : 1;
      const sy = el.refH && el.refH > 0 ? canvas.height / el.refH : 1;
      const pts = el.points.map(p => ({ x: p.x * sx, y: p.y * sy }));

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = el.color;
      ctx.fillStyle = el.color;
      ctx.lineWidth = el.size;

      if (el.tool === 'highlighter') {
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = el.size * 3.2;
      } else {
        ctx.globalAlpha = 1;
      }

      if (el.tool === 'pen' || el.tool === 'highlighter') {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          const midX = (pts[i - 1].x + pts[i].x) / 2;
          const midY = (pts[i - 1].y + pts[i].y) / 2;
          ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      } else if (el.tool === 'line' && pts.length >= 2) {
        const start = pts[0];
        const end = pts[pts.length - 1];
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      } else if (el.tool === 'arrow' && pts.length >= 2) {
        const start = pts[0];
        const end = pts[pts.length - 1];
        const headLength = Math.max(14, el.size * 3.5);
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const angle = Math.atan2(dy, dx);

        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLength * Math.cos(angle - Math.PI / 6),
          end.y - headLength * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
          end.x - headLength * Math.cos(angle + Math.PI / 6),
          end.y - headLength * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
      } else if (el.tool === 'rect' && pts.length >= 2) {
        const start = pts[0];
        const end = pts[pts.length - 1];
        ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
      } else if (el.tool === 'circle' && pts.length >= 2) {
        const start = pts[0];
        const end = pts[pts.length - 1];
        const rx = Math.abs(end.x - start.x) / 2;
        const ry = Math.abs(end.y - start.y) / 2;
        const cx = (start.x + end.x) / 2;
        const cy = (start.y + end.y) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    });

    // Draw Laser trail if active
    if (laserTrail.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(laserTrail[0].x, laserTrail[0].y);
      for (let i = 1; i < laserTrail.length; i++) {
        ctx.lineTo(laserTrail[i].x, laserTrail[i].y);
      }
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
      ctx.lineCap = 'round';
      ctx.stroke();

      const tip = laserTrail[laserTrail.length - 1];
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ef4444';
      ctx.stroke();
      ctx.restore();
    }
  }, [currentElements, currentElement, laserTrail]);

  // Resize canvas to match container (including fullscreen / layout transitions)
  useEffect(() => {
    const updateSize = () => {
      const canvas = canvasRef.current;
      const parent = canvas?.parentElement;
      if (!canvas || !parent) return;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (w > 0 && h > 0) {
        setCanvasBoxSize(prev => (prev.w === w && prev.h === h ? prev : { w, h }));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          renderCanvas();
        }
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    if (canvasRef.current?.parentElement) {
      observer.observe(canvasRef.current.parentElement);
    }
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [renderCanvas, loadingBoard, currentIndex, pptxSlideIndex, boardMode, isScratchpadMode, passageSplitRatio, isFullscreen]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const syncCanvasBoxToStage = () => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return { w: canvasBoxSize.w || 1000, h: canvasBoxSize.h || 620 };
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w > 0 && h > 0) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (canvasBoxSize.w !== w || canvasBoxSize.h !== h) {
        setCanvasBoxSize({ w, h });
      }
      return { w, h };
    }
    return { w: canvas.width || 1000, h: canvas.height || 620 };
  };

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const stageEl = canvas.parentElement;
    const w = stageEl?.clientWidth || canvas.width || 1;
    const h = stageEl?.clientHeight || canvas.height || 1;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? w / rect.width : 1;
    const scaleY = rect.height > 0 ? h / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setSelectedTextId(null);
    if (activeTool === 'pointer') return;
    const { w: stageW, h: stageH } = syncCanvasBoxToStage();
    const pt = getRelativePoint(e);

    if (activeTool === 'text') {
      const promptEstW = Math.min(310, Math.max(200, stageW - 16));
      const promptEstH = 56;
      const maxX = Math.max(8, stageW - promptEstW);
      const maxY = Math.max(8, stageH - promptEstH);
      setEditingTextId(null);
      setTextPromptPos({
        x: Math.max(8, Math.min(maxX, pt.x)),
        y: Math.max(8, Math.min(maxY, pt.y - 22))
      });
      setTextPromptValue('');
      return;
    }

    isDrawingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (activeTool === 'laser') {
      setLaserTrail([pt]);
      return;
    }

    if (activeTool === 'eraser') {
      eraseNearPoint(pt);
      return;
    }

    const canvas = canvasRef.current;
    setCurrentElement({
      id: `el_${Date.now()}`,
      tool: activeTool,
      color: strokeColor,
      size: strokeSize,
      points: [pt],
      refW: canvas?.width || undefined,
      refH: canvas?.height || undefined
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getRelativePoint(e);
    setMousePos(pt);

    if (!isDrawingRef.current) return;

    if (activeTool === 'laser') {
      setLaserTrail(prev => [...prev.slice(-18), pt]);
      return;
    }

    if (activeTool === 'eraser') {
      eraseNearPoint(pt);
      return;
    }

    if (!currentElement) return;

    if (activeTool === 'pen' || activeTool === 'highlighter') {
      setCurrentElement(prev => (prev ? { ...prev, points: [...prev.points, pt] } : null));
    } else {
      // Shape tools (line, arrow, rect, circle) update only the endpoint
      setCurrentElement(prev => (prev ? { ...prev, points: [prev.points[0], pt] } : null));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    if (activeTool === 'laser') {
      setTimeout(() => setLaserTrail([]), 450);
      return;
    }

    if (currentElement) {
      setDrawingsBySlide(prev => ({
        ...prev,
        [slideKey]: [...(prev[slideKey] || []), currentElement]
      }));
      setRedoBySlide(prev => ({ ...prev, [slideKey]: [] }));
      setCurrentElement(null);
    }
  };

  const eraseNearPoint = (pt: Point) => {
    const threshold = 24;
    const canvas = canvasRef.current;
    const cw = canvas?.width || 1;
    const ch = canvas?.height || 1;
    setDrawingsBySlide(prev => {
      const list = prev[slideKey] || [];
      const filtered = list.filter(el => {
        const sx = el.refW && el.refW > 0 ? cw / el.refW : 1;
        const sy = el.refH && el.refH > 0 ? ch / el.refH : 1;
        return !el.points.some(p => Math.hypot(p.x * sx - pt.x, p.y * sy - pt.y) < threshold);
      });
      if (filtered.length === list.length) return prev;
      return { ...prev, [slideKey]: filtered };
    });
  };

  const handleConfirmTextAnnotation = () => {
    if (!textPromptPos || !textPromptValue.trim()) {
      setTextPromptPos(null);
      setEditingTextId(null);
      return;
    }
    const canvas = canvasRef.current;
    const cleanText = textPromptValue.trim();

    if (editingTextId) {
      setDrawingsBySlide(prev => ({
        ...prev,
        [slideKey]: (prev[slideKey] || []).map(el =>
          el.id === editingTextId
            ? {
                ...el,
                text: cleanText,
                color: strokeColor,
                size: strokeSize,
                fontSize: el.fontSize ?? Math.max(16, el.size * 4),
                points: [textPromptPos],
                refW: canvas?.width || el.refW,
                refH: canvas?.height || el.refH
              }
            : el
        )
      }));
      setSelectedTextId(editingTextId);
    } else {
      const newId = `txt_${Date.now()}`;
      const newEl: DrawElement = {
        id: newId,
        tool: 'text',
        color: strokeColor,
        size: strokeSize,
        fontSize: Math.max(16, strokeSize * 4.5),
        points: [textPromptPos],
        text: cleanText,
        refW: canvas?.width || undefined,
        refH: canvas?.height || undefined
      };
      setDrawingsBySlide(prev => ({
        ...prev,
        [slideKey]: [...(prev[slideKey] || []), newEl]
      }));
      setRedoBySlide(prev => ({ ...prev, [slideKey]: [] }));
      setSelectedTextId(newId);
    }

    setEditingTextId(null);
    setTextPromptPos(null);
    setTextPromptValue('');
  };

  const handleUndo = () => {
    const list = drawingsBySlide[slideKey] || [];
    if (list.length === 0) return;
    const popped = list[list.length - 1];
    setDrawingsBySlide(prev => ({
      ...prev,
      [slideKey]: list.slice(0, -1)
    }));
    setRedoBySlide(prev => ({
      ...prev,
      [slideKey]: [...(prev[slideKey] || []), popped]
    }));
  };

  const handleRedo = () => {
    const rList = redoBySlide[slideKey] || [];
    if (rList.length === 0) return;
    const restored = rList[rList.length - 1];
    setRedoBySlide(prev => ({
      ...prev,
      [slideKey]: rList.slice(0, -1)
    }));
    setDrawingsBySlide(prev => ({
      ...prev,
      [slideKey]: [...(prev[slideKey] || []), restored]
    }));
  };

  const handleClearSlide = () => {
    setDrawingsBySlide(prev => ({ ...prev, [slideKey]: [] }));
  };

  const toggleEliminateOption = (qId: string, optIdx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setEliminatedOptions(prev => {
      const current = prev[qId] || [];
      const exists = current.includes(optIdx);
      return {
        ...prev,
        [qId]: exists ? current.filter(i => i !== optIdx) : [...current, optIdx]
      };
    });
  };

  const toggleRevealAnswer = (qId: string) => {
    setRevealedAnswers(prev => ({ ...prev, [qId]: !prev[qId] }));
  };

  const toggleCurtain = (qId: string) => {
    setCurtainHidden(prev => ({ ...prev, [qId]: !prev[qId] }));
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const evalCalc = () => {
    try {
      const sanitized = calcExpression.replace(/[^0-9+\-*/.()]/g, '');
      if (!sanitized) return;
      // eslint-disable-next-line no-new-func
      const res = Function(`"use strict"; return (${sanitized})`)();
      setCalcExpression(String(Number(res.toFixed(4))));
    } catch {
      setCalcExpression('خطأ');
    }
  };

  // Upload Presentation Handler (.pdf, .pptx, .ppsx, images, or .zip of slide images)
  const handleUploadPPTXFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingPPTX(true);
    setUploadPPTXError('');

    try {
      const parsedPresentation = await parsePresentationFiles(files);
      setPresentations(prev => [parsedPresentation, ...prev]);
      setActivePresentationId(parsedPresentation.id);
      setPptxSlideIndex(0);
      setBoardMode('powerpoint');
      setIsScratchpadMode(false);
    } catch (err: any) {
      setUploadPPTXError(err.message || 'حدث خطأ أثناء معالجة ملف العرض التقديمي');
    } finally {
      setIsUploadingPPTX(false);
      if (pptxFileInputRef.current) {
        pptxFileInputRef.current.value = '';
      }
    }
  };

  // Board background styles
  const getBoardBackgroundStyle = (): React.CSSProperties => {
    switch (boardBg) {
      case 'qudrat':
        return {
          background: 'linear-gradient(115deg, #fdebd2 0%, #fef8ef 38%, #ffffff 100%)'
        };
      case 'white':
        return { background: '#ffffff' };
      case 'grid':
        return {
          backgroundColor: '#ffffff',
          backgroundImage:
            'linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)',
          backgroundSize: '28px 28px'
        };
      case 'lined':
        return {
          backgroundColor: '#fefce8',
          backgroundImage: 'linear-gradient(to bottom, transparent 35px, #cbd5e1 36px)',
          backgroundSize: '100% 36px'
        };
      case 'dark':
        return {
          backgroundColor: '#0f172a',
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 0)',
          backgroundSize: '28px 28px'
        };
    }
  };

  const isDarkBg = boardBg === 'dark';
  const hasPassage = Boolean(currentQuestion?.passage && currentQuestion.passage.trim() !== '');

  const colorPalette = [
    { color: '#e11d48', label: 'أحمر' },
    { color: '#1777c5', label: 'أزرق' },
    { color: '#059669', label: 'أخضر' },
    { color: '#d97706', label: 'برتقالي' },
    { color: '#7c3aed', label: 'بنفسجي' },
    { color: '#1e293b', label: 'أسود' },
    { color: '#facc15', label: 'أصفر' }
  ];

  // Computed Fullscreen visibility & adaptive toolbar layout
  const isTopBarVisible =
    !isFullscreen ||
    topBarHoveredOrNear ||
    showQuestionDrawer ||
    isUploadingPPTX ||
    editingQuestionModalOpen;

  const isDockToolbarVisible =
    !isFullscreen ||
    dockBarHoveredOrNear ||
    isDraggingToolbar ||
    Boolean(textPromptPos);

  const activeDockEdge: DockEdge | 'free' = isDraggingToolbar
    ? 'free'
    : toolbarFreePos
    ? 'free'
    : toolbarDockEdge;

  const isVerticalDock = activeDockEdge === 'left' || activeDockEdge === 'right';

  const getToolbarPositionClasses = () => {
    if (activeDockEdge === 'free') {
      return 'fixed z-40 transition-opacity duration-200';
    }
    if (activeDockEdge === 'right') {
      return `fixed right-2.5 sm:right-3 top-1/2 -translate-y-1/2 z-40 transition-all duration-300 ease-out ${
        isFullscreen && !isDockToolbarVisible
          ? 'translate-x-[125%] opacity-0 pointer-events-none'
          : 'translate-x-0 opacity-100 pointer-events-auto'
      }`;
    }
    if (activeDockEdge === 'left') {
      return `fixed left-2.5 sm:left-3 top-1/2 -translate-y-1/2 z-40 transition-all duration-300 ease-out ${
        isFullscreen && !isDockToolbarVisible
          ? '-translate-x-[125%] opacity-0 pointer-events-none'
          : 'translate-x-0 opacity-100 pointer-events-auto'
      }`;
    }
    if (activeDockEdge === 'top') {
      const topOffset = isFullscreen
        ? isTopBarVisible
          ? 'top-[62px]'
          : 'top-3'
        : 'top-16';
      return `fixed ${topOffset} left-1/2 -translate-x-1/2 z-40 transition-all duration-300 ease-out ${
        isFullscreen && !isDockToolbarVisible
          ? '-translate-y-[150%] opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100 pointer-events-auto'
      }`;
    }
    // Default: 'bottom'
    return `fixed ${
      isFullscreen ? 'bottom-16 sm:bottom-[68px]' : 'bottom-3 sm:bottom-4'
    } left-1/2 -translate-x-1/2 z-40 transition-all duration-300 ease-out ${
      isFullscreen && !isDockToolbarVisible
        ? 'translate-y-[150%] opacity-0 pointer-events-none'
        : 'translate-y-0 opacity-100 pointer-events-auto'
    }`;
  };

  const freeToolbarPos = isDraggingToolbar ? dragLivePos : toolbarFreePos;

  return (
    <div
      ref={boardContainerRef}
      dir="rtl"
      onPointerMove={handleBoardPointerMove}
      className={`fixed inset-0 z-50 bg-slate-950 flex flex-col select-none overflow-hidden font-['IBM_Plex_Sans_Arabic','Tajawal',sans-serif] ${
        isFullscreen ? 'w-screen h-screen' : ''
      }`}
    >
      {/* Hidden file input for uploading .pdf, .pptx, .ppsx, slide images, or .zip */}
      <input
        ref={pptxFileInputRef}
        type="file"
        multiple
        accept=".pptx,.ppsx,.pdf,.png,.jpg,.jpeg,.webp,.zip"
        onChange={handleUploadPPTXFile}
        className="hidden"
      />

      {/* Subtle Edge Hover Cue when Top Bar is hidden in Fullscreen */}
      {isFullscreen && !isTopBarVisible && (
        <div className="fixed top-1.5 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-900/75 backdrop-blur-sm border border-white/15 text-[10px] font-bold text-slate-300 shadow-lg">
          <ChevronDown className="w-3 h-3 text-amber-400" />
          <span>أدوات العرض</span>
        </div>
      )}

      {/* Subtle Edge Hover Cue when Movable Drawing Toolbar is hidden in Fullscreen */}
      {isFullscreen && !isDockToolbarVisible && !toolbarFreePos && (
        <div
          className={`fixed z-40 pointer-events-none flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/75 backdrop-blur-sm border border-amber-400/35 text-[10px] font-bold text-amber-300 shadow-lg ${
            toolbarDockEdge === 'bottom'
              ? 'bottom-1.5 left-1/2 -translate-x-1/2'
              : toolbarDockEdge === 'top'
              ? 'top-1.5 right-6'
              : toolbarDockEdge === 'right'
              ? 'right-1.5 top-1/2 -translate-y-1/2 flex-col py-2.5 px-1'
              : 'left-1.5 top-1/2 -translate-y-1/2 flex-col py-2.5 px-1'
          }`}
        >
          {toolbarDockEdge === 'bottom' && (
            <>
              <ChevronUp className="w-3 h-3 text-amber-400" />
              <span>أدوات الرسم</span>
            </>
          )}
          {toolbarDockEdge === 'top' && (
            <>
              <ChevronDown className="w-3 h-3 text-amber-400" />
              <span>أدوات الرسم</span>
            </>
          )}
          {toolbarDockEdge === 'right' && <ChevronLeft className="w-3.5 h-3.5 text-amber-400" />}
          {toolbarDockEdge === 'left' && <ChevronRight className="w-3.5 h-3.5 text-amber-400" />}
        </div>
      )}

      {/* Visual Snap-Zone Edge Guide while Dragging the Movable Toolbar */}
      {isDraggingToolbar && dragSnapPreviewEdge && (
        <div
          className={`fixed z-30 pointer-events-none border-2 border-dashed border-amber-400 bg-amber-400/15 backdrop-blur-[1px] rounded-2xl transition-all duration-150 ${
            dragSnapPreviewEdge === 'right'
              ? 'right-2 top-16 bottom-20 w-24'
              : dragSnapPreviewEdge === 'left'
              ? 'left-2 top-16 bottom-20 w-24'
              : dragSnapPreviewEdge === 'top'
              ? 'top-14 left-8 right-8 h-16'
              : `${isFullscreen ? 'bottom-16' : 'bottom-3'} left-8 right-8 h-16`
          }`}
        />
      )}

      {/* ===================================================================== */}
      {/* 1. TOP CONTROL BAR (أدوات العرض من فوق: التنقل، البوربوينت، المؤقت)   */}
      {/* ===================================================================== */}
      <header
        ref={topBarRef}
        onMouseEnter={() => {
          isTopBarDirectHoverRef.current = true;
          if (topHideTimerRef.current) {
            window.clearTimeout(topHideTimerRef.current);
            topHideTimerRef.current = null;
          }
          if (isFullscreen) setTopBarHoveredOrNear(true);
        }}
        onMouseLeave={() => {
          isTopBarDirectHoverRef.current = false;
        }}
        className={`bg-slate-900/95 backdrop-blur-md text-white border-b border-slate-800 px-3 sm:px-6 py-2 flex items-center justify-between gap-2.5 flex-wrap z-40 shadow-xl ${
          isFullscreen
            ? `fixed top-0 inset-x-0 transition-all duration-300 ease-out ${
                isTopBarVisible
                  ? 'translate-y-0 opacity-100 pointer-events-auto'
                  : '-translate-y-full opacity-0 pointer-events-none'
              }`
            : 'relative shrink-0'
        }`}
      >
        {/* Right Zone: Exit + Brand + Mode Switcher & Source Selector */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border border-slate-700 shadow-xs"
            title="العودة إلى لوحة التحكم"
          >
            <ArrowRight className="w-4 h-4" />
            <span className="hidden sm:inline">لوحة التحكم</span>
          </button>

          <div className="h-6 w-px bg-slate-700 hidden sm:block" />

          {/* Mode Switcher Tabs: اختبارات / بنك الأسئلة vs عرض PowerPoint */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setBoardMode('quiz');
                setIsScratchpadMode(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                boardMode === 'quiz'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>شرح الاختبارات</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBoardMode('powerpoint');
                setIsScratchpadMode(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                boardMode === 'powerpoint'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Presentation className="w-3.5 h-3.5" />
              <span>عرض PowerPoint</span>
            </button>
          </div>

          {/* Conditional Dropdown depending on Mode */}
          {boardMode === 'quiz' ? (
            <select
              value={selectedSourceId}
              onChange={e => setSelectedSourceId(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-white rounded-xl px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:border-amber-400 max-w-[190px] sm:max-w-xs truncate cursor-pointer"
            >
              <optgroup label="الاختبارات المنشورة">
                {quizzes.map(q => (
                  <option key={q.id} value={q.id}>
                    اختبار: {q.title} ({q.questionIds?.length || 0} سؤال)
                  </option>
                ))}
              </optgroup>
              <optgroup label="المصادر الشاملة">
                <option value="__ALL_QUESTIONS__">
                  بنك الأسئلة بالكامل ({allQuestions.length} سؤال)
                </option>
                <option value="__BLANK_BOARD__">سبورة بيضاء فارغة للشرح الحر</option>
              </optgroup>
            </select>
          ) : (
            <div className="flex items-center gap-1.5">
              <select
                value={activePresentationId}
                onChange={e => {
                  setActivePresentationId(e.target.value);
                  setPptxSlideIndex(0);
                  setIsScratchpadMode(false);
                }}
                className="bg-slate-800 border border-slate-700 text-white rounded-xl px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:border-amber-400 max-w-[210px] sm:max-w-xs truncate cursor-pointer"
              >
                {presentations.map(p => (
                  <option key={p.id} value={p.id}>
                    📽️ {p.title} ({p.slideCount} شرائح)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => pptxFileInputRef.current?.click()}
                disabled={isUploadingPPTX}
                className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition shadow-xs"
                title="ارفع ملف PDF (تطابق 100% من PowerPoint) أو PPTX أو صور الشرائح"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden md:inline">
                  {isUploadingPPTX ? 'جارٍ المعالجة...' : 'رفع عرض (PDF / PPTX)'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Center Zone: Presentation Navigation (السابق / التالي / فهرس الشرائح / الإجراءات) */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center">
          {boardMode === 'powerpoint' ? (
            /* PowerPoint Slide Nav Controls */
            <div className="flex items-center gap-1.5 bg-slate-950/80 px-2 py-1 rounded-2xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsScratchpadMode(false);
                  setPptxSlideIndex(prev => Math.max(0, prev - 1));
                }}
                disabled={pptxSlideIndex === 0}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-white rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition"
                title="الشريحة السابقة (سهم يمين)"
              >
                <ChevronRight className="w-4 h-4" />
                <span className="hidden sm:inline">السابق</span>
              </button>

              <button
                type="button"
                onClick={() => setShowQuestionDrawer(prev => !prev)}
                className="px-3 py-1 bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-amber-300 rounded-xl text-xs font-black cursor-pointer tabular-nums flex items-center gap-1.5"
                title="فتح فهرس شرائح العرض السريع"
              >
                <Presentation className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  شريحة {pptxSlideIndex + 1} من {activePresentation?.slideCount || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsScratchpadMode(false);
                  if (activePresentation) {
                    setPptxSlideIndex(prev => Math.min(activePresentation.slides.length - 1, prev + 1));
                  }
                }}
                disabled={Boolean(activePresentation && pptxSlideIndex >= activePresentation.slides.length - 1)}
                className="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-30 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition shadow-xs"
                title="الشريحة التالية (سهم يسار)"
              >
                <span className="hidden sm:inline">التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="h-4 w-px bg-slate-700 mx-1 hidden lg:block" />

              <button
                type="button"
                onClick={() => setIsScratchpadMode(prev => !prev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition border ${
                  isScratchpadMode
                    ? 'bg-sky-500 text-white border-sky-400 font-black'
                    : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
                }`}
                title="فتح مسودة بيضاء فارغة خاصة بهذه الشريحة"
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">
                  {isScratchpadMode ? 'العودة للشريحة' : 'مسودة شرح إضافية'}
                </span>
              </button>
            </div>
          ) : (
            /* Quiz Questions Nav Controls */
            boardQuestions.length > 0 && selectedSourceId !== '__BLANK_BOARD__' && (
              <div className="flex items-center gap-1.5 bg-slate-950/80 px-2 py-1 rounded-2xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsScratchpadMode(false);
                    setCurrentIndex(prev => Math.max(0, prev - 1));
                  }}
                  disabled={currentIndex === 0}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-white rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition"
                  title="السؤال السابق"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span className="hidden sm:inline">السابق</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowQuestionDrawer(prev => !prev)}
                  className="px-2.5 py-1 bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-amber-300 rounded-xl text-xs font-black cursor-pointer tabular-nums flex items-center gap-1"
                  title="فتح فهرس أسئلة الاختبار"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    سؤال {currentIndex + 1} من {boardQuestions.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsScratchpadMode(false);
                    setCurrentIndex(prev => Math.min(boardQuestions.length - 1, prev + 1));
                  }}
                  disabled={currentIndex === boardQuestions.length - 1}
                  className="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition shadow-xs"
                  title="السؤال التالي"
                >
                  <span className="hidden sm:inline">التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {currentQuestion && (
                  <>
                    <div className="h-4 w-px bg-slate-700 mx-1 hidden lg:block" />

                    {/* Reveal Correct Answer Button */}
                    <button
                      type="button"
                      onClick={() => toggleRevealAnswer(currentQuestion.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition border ${
                        revealedAnswers[currentQuestion.id]
                          ? 'bg-emerald-500 text-white border-emerald-400 shadow-sm'
                          : 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">
                        {revealedAnswers[currentQuestion.id] ? 'إخفاء الحل' : 'إظهار الحل والشرح'}
                      </span>
                    </button>

                    {/* Hide/Show Options Curtain */}
                    <button
                      type="button"
                      onClick={() => toggleCurtain(currentQuestion.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition border ${
                        curtainHidden[currentQuestion.id]
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                      }`}
                      title="إخفاء الخيارات مؤقتاً للتفكير"
                    >
                      {curtainHidden[currentQuestion.id] ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>كشف الخيارات</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span className="hidden xl:inline">ستارة الخيارات</span>
                        </>
                      )}
                    </button>

                    {/* Blank Scratchpad for Current Question */}
                    <button
                      type="button"
                      onClick={() => setIsScratchpadMode(prev => !prev)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition border ${
                        isScratchpadMode
                          ? 'bg-sky-500 text-white border-sky-400 font-black'
                          : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
                      }`}
                      title="فتح مسودة بيضاء إضافية"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span className="hidden xl:inline">
                        {isScratchpadMode ? 'العودة للسؤال' : 'مسودة حل'}
                      </span>
                    </button>

                    {/* Edit Current Question (Cloud Sync) */}
                    <button
                      type="button"
                      onClick={openEditCurrentQuestionModal}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition border bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border-slate-700 hover:border-amber-300"
                      title="تعديل هذا السؤال وحفظ التغيير في بنك الأسئلة السحابي"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">تعديل السؤال</span>
                    </button>
                  </>
                )}
              </div>
            )
          )}
        </div>

        {/* Left Zone: Live Timer, Background Themes, Fullscreen Toggle */}
        <div className="flex items-center gap-2">
          {/* Live Timer */}
          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl px-2 py-1 text-xs">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono font-bold text-slate-200 tabular-nums">
              {formatTimer(timerSeconds)}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning(prev => !prev)}
              className="p-1 hover:bg-slate-700 rounded-lg text-amber-400 cursor-pointer"
              title={timerRunning ? 'إيقاف المؤقت' : 'تشغيل المؤقت'}
            >
              {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(0);
              }}
              className="p-1 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              title="تصفير المؤقت"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setShowFloatingTimer(prev => !prev)}
              className={`p-1 rounded-lg cursor-pointer transition ${
                showFloatingTimer
                  ? 'bg-amber-400 text-slate-950'
                  : 'hover:bg-slate-700 text-slate-400 hover:text-amber-300'
              }`}
              title={showFloatingTimer ? 'إخفاء نافذة المؤقت العائمة' : 'إخراج المؤقت كنافذة متحركة'}
            >
              <PictureInPicture2 className="w-3 h-3" />
            </button>
          </div>

          {/* Board Background Switcher */}
          <div className="hidden sm:flex items-center bg-slate-800 border border-slate-700 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setBoardBg('qudrat')}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                boardBg === 'qudrat' ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-300 hover:text-white'
              }`}
              title="ثيم قدراتك الأصلي"
            >
              قدراتك
            </button>
            <button
              type="button"
              onClick={() => setBoardBg('white')}
              className={`p-1.5 rounded-lg cursor-pointer transition ${
                boardBg === 'white' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
              title="سبورة بيضاء سادة"
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setBoardBg('grid')}
              className={`p-1.5 rounded-lg cursor-pointer transition ${
                boardBg === 'grid' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
              title="سبورة شبكية (مربعات)"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setBoardBg('lined')}
              className={`p-1.5 rounded-lg cursor-pointer transition ${
                boardBg === 'lined' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
              title="سبورة مسطرة"
            >
              <AlignJustify className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setBoardBg('dark')}
              className={`p-1.5 rounded-lg cursor-pointer transition ${
                boardBg === 'dark' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
              title="سبورة داكنة"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Fullscreen Action Button */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-black cursor-pointer transition shadow-sm ${
              isFullscreen
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title={isFullscreen ? 'مغادرة وضع ملء الشاشة (Esc)' : 'تشغيل وضع ملء الشاشة الكامل (F)'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{isFullscreen ? 'تصغير' : 'ملء الشاشة'}</span>
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* SLIDE / QUESTION QUICK INDEX DRAWER                                   */}
      {/* ===================================================================== */}
      {showQuestionDrawer && (
        <div
          className={`bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-6 py-4 z-40 shadow-2xl animate-in fade-in duration-150 ${
            isFullscreen ? 'fixed top-[56px] inset-x-3 sm:inset-x-6 rounded-2xl border' : ''
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-black text-amber-400 flex items-center gap-1.5">
              {boardMode === 'powerpoint' ? (
                <>
                  <Presentation className="w-4 h-4" />
                  <span>
                    فهرس شرائح العرض: {activePresentation?.title} ({activePresentation?.slideCount} شرائح):
                  </span>
                </>
              ) : (
                <>
                  <FolderOpen className="w-4 h-4" />
                  <span>فهرس أسئلة الاختبار ({boardQuestions.length} سؤال):</span>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => setShowQuestionDrawer(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              إغلاق ✕
            </button>
          </div>

          <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
            {boardMode === 'powerpoint'
              ? activePresentation?.slides.map((s, idx) => {
                  const isCurrent = idx === pptxSlideIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setPptxSlideIndex(idx);
                        setIsScratchpadMode(false);
                        setShowQuestionDrawer(false);
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border text-right ${
                        isCurrent
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-md'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      <span className="tabular-nums font-black">{idx + 1}.</span>
                      <span className="max-w-[200px] truncate">{s.title}</span>
                    </button>
                  );
                })
              : boardQuestions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const hasPass = Boolean(q.passage && q.passage.trim());
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        setIsScratchpadMode(false);
                        setShowQuestionDrawer(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                        isCurrent
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-sm'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      <span className="tabular-nums">{idx + 1}.</span>
                      <span className="max-w-[150px] truncate">{q.title || q.content}</span>
                      {hasPass && (
                        <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded">
                          قطعة
                        </span>
                      )}
                    </button>
                  );
                })}
          </div>
        </div>
      )}

      {/* Error notification for PPTX upload */}
      {uploadPPTXError && (
        <div
          className={`bg-rose-500 text-white text-xs font-bold px-4 py-2 flex items-center justify-between z-40 ${
            isFullscreen ? 'fixed top-14 inset-x-4 rounded-xl shadow-xl' : ''
          }`}
        >
          <span>⚠️ {uploadPPTXError}</span>
          <button type="button" onClick={() => setUploadPPTXError('')} className="font-black text-sm">
            ✕
          </button>
        </div>
      )}

      {/* Smart Tip Banner when viewing raw PPTX: guide user to PDF for 100% Microsoft PowerPoint pixel parity */}
      {boardMode === 'powerpoint' && !isScratchpadMode && activePresentation?.sourceType === 'pptx' && !dismissPdfTip && (
        <div
          className={`bg-slate-900/95 border-b border-amber-400/30 text-slate-200 text-[11px] sm:text-xs px-4 py-1.5 flex items-center justify-between gap-2 z-40 shrink-0 ${
            isFullscreen ? (isTopBarVisible ? 'fixed top-[54px] inset-x-0' : 'hidden') : ''
          }`}
        >
          <span className="truncate font-semibold">
            💡 للحصول على تطابق 100% مع برنامج PowerPoint (نفس الخطوط والأشكال والمعادلات تماماً): احفظ العرض كـ PDF من PowerPoint ← ملف ← حفظ باسم PDF ثم ارفعه هنا.
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => pptxFileInputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] cursor-pointer transition"
            >
              رفع PDF الآن
            </button>
            <button
              type="button"
              onClick={() => setDismissPdfTip(true)}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              title="إخفاء التنبيه"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. MAIN OPENBOARD STAGE (SLIDE CANVAS + OVERLAY DRAWING CANVAS)       */}
      {/* ===================================================================== */}
      <div
        className={`flex-1 min-h-0 relative overflow-hidden flex items-center justify-center bg-slate-950 ${
          isFullscreen ? 'p-1.5 sm:p-3 pb-16' : 'p-2 sm:p-4 lg:p-5 pb-24'
        }`}
      >
        {loadingBoard ? (
          <div className="w-full max-w-3xl">
            <AppLoader
              title="جارٍ تجهيز السبورة التفاعلية (OpenBoard)..."
              subtitle="يتم الآن تحميل أسئلة الاختبار والقطع وتنسيق شرائح العرض"
            />
          </div>
        ) : (
          <div
            ref={stageSurfaceRef}
            onPointerDown={() => {
              if (selectedTextId) setSelectedTextId(null);
            }}
            style={{
              ...(boardMode === 'powerpoint' && !isScratchpadMode
                ? { backgroundColor: 'transparent' }
                : getBoardBackgroundStyle()),
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: 'center center'
            }}
            className={`relative w-full h-full max-w-[1600px] overflow-hidden flex flex-col min-h-0 transition-transform duration-150 ${
              boardMode === 'powerpoint' && !isScratchpadMode
                ? 'rounded-xl border-0 shadow-none'
                : isDarkBg
                ? 'rounded-3xl shadow-2xl border border-slate-700 text-slate-100'
                : 'rounded-3xl shadow-2xl border border-stone-200/90 text-[#424242]'
            }`}
          >
            {/* Decorative 3D Corner Ribbons when Qudrat theme is active (Quiz/Scratchpad only, never over PowerPoint!) */}
            {(boardMode !== 'powerpoint' || isScratchpadMode) && boardBg === 'qudrat' && (
              <QudratSlideCornerRibbons />
            )}

            {/* Slide Top Branding (Quiz/Scratchpad only; PowerPoint keeps its own authentic slide design!) */}
            {(boardMode !== 'powerpoint' || isScratchpadMode) && (
              <div className="relative z-10 px-6 sm:px-10 pt-3.5 pb-1.5 flex items-start justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <QudratLogoEmblem size={36} />
                  <span
                    className={`text-lg sm:text-2xl font-bold tracking-tight font-['IBM_Plex_Sans_Arabic','Tajawal',sans-serif] ${
                      isDarkBg ? 'text-white' : 'text-[#525252]'
                    }`}
                  >
                    قدراتك
                  </span>
                </div>

                {/* Layout controls */}
                <div className="flex items-center gap-2 flex-wrap mt-6 sm:mt-8">
                  {boardMode === 'quiz' && hasPassage && !isScratchpadMode && (
                    <div className="flex items-center gap-1.5 bg-black/5 backdrop-blur-xs px-3 py-1 rounded-xl border border-black/10 text-xs font-bold">
                      <Columns className="w-3.5 h-3.5 text-amber-600" />
                      <span className={isDarkBg ? 'text-slate-300' : 'text-slate-600'}>
                        توزيع القطعة والسؤال:
                      </span>
                      <button
                        type="button"
                        onClick={() => setPassageSplitRatio('50-50')}
                        className={`px-2 py-0.5 rounded-md cursor-pointer ${
                          passageSplitRatio === '50-50' ? 'bg-amber-500 text-white' : 'hover:bg-black/10'
                        }`}
                      >
                        50 / 50
                      </button>
                      <button
                        type="button"
                        onClick={() => setPassageSplitRatio('55-45')}
                        className={`px-2 py-0.5 rounded-md cursor-pointer ${
                          passageSplitRatio === '55-45' ? 'bg-amber-500 text-white' : 'hover:bg-black/10'
                        }`}
                      >
                        توسيع القطعة
                      </button>
                      <button
                        type="button"
                        onClick={() => setPassageSplitRatio('45-55')}
                        className={`px-2 py-0.5 rounded-md cursor-pointer ${
                          passageSplitRatio === '45-55' ? 'bg-amber-500 text-white' : 'hover:bg-black/10'
                        }`}
                      >
                        توسيع السؤال
                      </button>
                    </div>
                  )}

                  {boardMode === 'quiz' && !isScratchpadMode && currentQuestion && (
                    <div className="flex items-center gap-1 bg-black/5 px-2.5 py-1 rounded-xl border border-black/10 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() =>
                          setOptionsGridMode(prev => (prev === 'grid2x2' ? 'stack' : 'grid2x2'))
                        }
                        className="cursor-pointer hover:text-amber-600 transition flex items-center gap-1"
                        title="تبديل عرض الخيارات بين شبكة (2×2) أو قائمة عمودية"
                      >
                        <Layout className="w-3.5 h-3.5" />
                        <span>{optionsGridMode === 'grid2x2' ? 'شبكة 2×2' : 'قائمة رأسية'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Slide Body Content */}
            <div
              ref={slideBodyRef}
              className={`relative z-10 flex-1 min-h-0 flex flex-col justify-center ${
                boardMode === 'powerpoint' && !isScratchpadMode
                  ? 'overflow-hidden p-1'
                  : 'overflow-y-auto px-4 sm:px-8 lg:px-12 py-2.5 sm:py-4'
              }`}
            >
              {isScratchpadMode ? (
                /* Blank Scratchpad View */
                <div className="w-full h-full flex flex-col justify-between pointer-events-none">
                  <div className="flex items-center justify-between opacity-60">
                    <span className="text-xs sm:text-sm font-semibold text-amber-600">
                      {boardMode === 'powerpoint'
                        ? `مسودة حل وشرح إضافية — الشريحة ${pptxSlideIndex + 1}: ${currentPPTXSlide?.title}`
                        : currentQuestion
                        ? `مسودة حل إضافية — سؤال ${currentIndex + 1}: ${currentQuestion.content}`
                        : 'سبورة شرح حرة — استخدم أدوات القلم والأشكال المنبثقة من الأسفل'}
                    </span>
                  </div>
                </div>
              ) : boardMode === 'powerpoint' ? (
                /* ============================================================= */
                /* AUTHENTIC POWERPOINT SLIDE SHOW RENDERER                      */
                /* ============================================================= */
                !currentPPTXSlide ? (
                  <div className="text-center py-20">
                    <p className="text-base font-bold text-slate-400">
                      لم يتم العثور على شرائح في هذا العرض.
                    </p>
                  </div>
                ) : (
                  <PowerPointSlideRenderer
                    slide={currentPPTXSlide}
                    slideWidth={activePresentation?.slideWidth}
                    slideHeight={activePresentation?.slideHeight}
                    zoomLevel={100}
                    rawBuffer={activePptxBuffer}
                    slideIndex={pptxSlideIndex}
                    sourceType={activePresentation?.sourceType}
                  />
                )
              ) : selectedSourceId === '__BLANK_BOARD__' ? (
                /* Blank Board */
                <div className="w-full h-full flex flex-col justify-between pointer-events-none">
                  <span className="text-xs sm:text-sm font-semibold text-amber-600 opacity-60">
                    سبورة شرح حرة — استخدم أدوات القلم والأشكال المنبثقة من الأسفل للكتابة
                  </span>
                </div>
              ) : !currentQuestion ? (
                <div className="text-center py-20">
                  <p className="text-base font-bold text-slate-500">
                    لا توجد أسئلة في هذا الاختبار لعرضها على السبورة.
                  </p>
                </div>
              ) : hasPassage ? (
                /* ============================================================= */
                /* SPLIT SCREEN FOR READING COMPREHENSION PASSAGE                */
                /* ============================================================= */
                <div
                  style={{ gap: `${adaptiveLayout.gridGapPx}px` }}
                  className="grid grid-cols-1 lg:grid-cols-12 items-stretch h-full min-h-0"
                >
                  {/* RIGHT COLUMN: Reading Comprehension Passage */}
                  <div
                    className={`${
                      passageSplitRatio === '55-45'
                        ? 'lg:col-span-7'
                        : passageSplitRatio === '45-55'
                        ? 'lg:col-span-5'
                        : 'lg:col-span-6'
                    } flex flex-col min-h-0 rounded-3xl border-2 ${
                      isDarkBg ? 'bg-slate-800/80 border-slate-700' : 'bg-white/90 border-[#e2dcd3] shadow-md'
                    } overflow-hidden`}
                  >
                    <div
                      className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 flex-wrap shrink-0 ${
                        isDarkBg ? 'bg-slate-800 border-slate-700' : 'bg-[#fdf8f0] border-[#ebe4da]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#f59e0b]" />
                        <h3 className={`font-bold text-sm sm:text-base ${isDarkBg ? 'text-white' : 'text-[#3d3d3d]'}`}>
                          {currentQuestion.passage_title || 'النص القرائي (قطعة الاستيعاب)'}
                        </h3>
                        {currentQuestion.passage_category && (
                          <span className="text-[11px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-lg">
                            {currentQuestion.passage_category}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPassageFontDelta(d => Math.min(12, d + 2))}
                          className="px-2 py-0.5 rounded-lg bg-black/5 hover:bg-black/10 text-xs font-bold cursor-pointer"
                          title="تكبير خط القطعة"
                        >
                          A+
                        </button>
                        <button
                          type="button"
                          onClick={() => setPassageFontDelta(d => Math.max(-6, d - 2))}
                          className="px-2 py-0.5 rounded-lg bg-black/5 hover:bg-black/10 text-xs font-bold cursor-pointer"
                          title="تصغير خط القطعة"
                        >
                          A-
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 p-4 sm:p-5 overflow-y-auto">
                      <p
                        style={{ fontSize: `${effectivePassageFontPx}px` }}
                        className={`font-medium leading-loose text-justify transition-[font-size] duration-150 ${
                          isDarkBg ? 'text-slate-200' : 'text-[#2e2e2e]'
                        }`}
                      >
                        {currentQuestion.passage}
                      </p>
                    </div>

                    {siblingPassageQuestions.length > 1 && (
                      <div
                        className={`p-2.5 border-t flex items-center gap-2 overflow-x-auto shrink-0 ${
                          isDarkBg ? 'bg-slate-900/80 border-slate-700' : 'bg-[#f7f3ed] border-[#ebe4da]'
                        }`}
                      >
                        <span className="text-xs font-bold text-amber-700 shrink-0">أسئلة هذه القطعة:</span>
                        <div className="flex items-center gap-1.5">
                          {siblingPassageQuestions.map(item => (
                            <button
                              key={item.q.id}
                              type="button"
                              onClick={() => {
                                setCurrentIndex(item.idx);
                                setIsScratchpadMode(false);
                              }}
                              className={`w-7 h-7 rounded-lg text-xs font-bold cursor-pointer transition ${
                                item.idx === currentIndex
                                  ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                                  : 'bg-black/5 hover:bg-black/10 text-slate-700'
                              }`}
                            >
                              {item.idx + 1}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* LEFT COLUMN: Question Content & Options */}
                  <div
                    className={`${
                      passageSplitRatio === '55-45'
                        ? 'lg:col-span-5'
                        : passageSplitRatio === '45-55'
                        ? 'lg:col-span-7'
                        : 'lg:col-span-6'
                    } flex flex-col min-h-0 overflow-y-auto`}
                  >
                    <div
                      style={{ gap: `${Math.max(12, Math.round(adaptiveLayout.sectionGapPx * 0.65))}px` }}
                      className="my-auto flex flex-col py-1 sm:py-2"
                    >
                      <div className="space-y-1.5">
                        <span
                          style={{ fontSize: `${Math.max(11, adaptiveLayout.kickerFontPx - 2)}px` }}
                          className="font-bold text-[#f59e0b] block tracking-wide"
                        >
                          {getCategoryKicker(currentQuestion.question_type)}
                        </span>
                        <h2
                          style={{ fontSize: `${adaptiveLayout.splitQuestionPx}px` }}
                          className={`font-bold leading-relaxed transition-[font-size] duration-150 ${
                            isDarkBg ? 'text-white' : 'text-[#3f3f3f]'
                          }`}
                        >
                          {currentQuestion.content}
                        </h2>
                      </div>

                      {/* Options list */}
                      {curtainHidden[currentQuestion.id] ? (
                        <div
                          onClick={() => toggleCurtain(currentQuestion.id)}
                          className="p-6 rounded-3xl border-2 border-dashed border-amber-400 bg-amber-50/80 text-center cursor-pointer hover:bg-amber-100/80 transition space-y-2"
                        >
                          <Eye className="w-7 h-7 text-amber-600 mx-auto" />
                          <p className="text-sm font-bold text-amber-900">الخيارات مخفية حالياً للتفكير</p>
                          <span className="text-xs text-amber-700 font-semibold">انقر لكشف الخيارات</span>
                        </div>
                      ) : (
                        <div
                          style={{ gap: `${Math.max(8, Math.round(adaptiveLayout.gridGapPx * 0.72))}px` }}
                          className={`grid ${
                            optionsGridMode === 'grid2x2' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                          }`}
                        >
                          {currentQuestion.options.map((rawOption, optIdx) => {
                            const optionLetters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                            const letter = optionLetters[optIdx] || `${optIdx + 1}`;
                            const cleanText = cleanOptionText(rawOption);
                            const isEliminated = (eliminatedOptions[currentQuestion.id] || []).includes(optIdx);
                            const isSelected = selectedOptions[currentQuestion.id] === rawOption;
                            const isRevealed = Boolean(revealedAnswers[currentQuestion.id]);
                            const isCorrect = isAnswerCorrect(rawOption, currentQuestion.correct_answer, currentQuestion.options);

                            let cardClasses = isDarkBg
                              ? 'bg-slate-800/90 border-slate-700 text-slate-100 hover:border-amber-400'
                              : 'bg-[#f2f2f2] border-[#dcdcdc] text-[#4b4b4b] hover:border-amber-400 shadow-2xs';
                            let badgeClasses = isDarkBg ? 'bg-slate-700 text-slate-200' : 'bg-[#cccccc] text-[#555555]';

                            if (isRevealed && isCorrect) {
                              cardClasses = 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-4 ring-emerald-500/20 shadow-md';
                              badgeClasses = 'bg-emerald-600 text-white';
                            } else if (isSelected) {
                              cardClasses = 'bg-amber-50 border-amber-500 text-slate-950 ring-2 ring-amber-400/30 shadow-md';
                              badgeClasses = 'bg-amber-500 text-white';
                            }

                            return (
                              <div
                                key={optIdx}
                                onClick={() =>
                                  setSelectedOptions(prev => ({
                                    ...prev,
                                    [currentQuestion.id]: rawOption
                                  }))
                                }
                                style={{
                                  paddingTop: `${adaptiveLayout.splitOptionPadY}px`,
                                  paddingBottom: `${adaptiveLayout.splitOptionPadY}px`,
                                  paddingInline: `${Math.max(10, Math.round(adaptiveLayout.optionPadX * 0.78))}px`
                                }}
                                className={`group relative rounded-2xl border-2 flex items-center justify-between gap-2.5 transition cursor-pointer ${cardClasses} ${
                                  isEliminated ? 'opacity-30 line-through grayscale' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                                  <span
                                    style={{
                                      width: `${adaptiveLayout.splitBadgePx}px`,
                                      height: `${adaptiveLayout.splitBadgePx}px`,
                                      fontSize: `${Math.max(12, Math.round(adaptiveLayout.splitOptionPx * 0.9))}px`
                                    }}
                                    className={`rounded-xl flex items-center justify-center font-bold shrink-0 ${badgeClasses}`}
                                  >
                                    {letter}
                                  </span>
                                  <span
                                    style={{ fontSize: `${adaptiveLayout.splitOptionPx}px` }}
                                    className="font-semibold leading-snug break-words"
                                  >
                                    {cleanText}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={e => toggleEliminateOption(currentQuestion.id, optIdx, e)}
                                  className={`opacity-0 group-hover:opacity-100 p-1.5 rounded-xl text-xs transition cursor-pointer ${
                                    isEliminated ? 'opacity-100 bg-rose-100 text-rose-700' : 'bg-black/5 hover:bg-rose-100 text-slate-500 hover:text-rose-700'
                                  }`}
                                  title={isEliminated ? 'إلغاء استبعاد الخيار' : 'استبعاد الخيار ✕'}
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Revealed Answer explanation */}
                      {revealedAnswers[currentQuestion.id] && (
                        <div
                          style={{ fontSize: `${Math.max(12, adaptiveLayout.splitOptionPx - 2)}px` }}
                          className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 space-y-1 shadow-sm animate-in fade-in"
                        >
                          <div className="flex items-center gap-2 font-bold text-emerald-800">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>الإجابة النموذجية الصحيحة: {cleanOptionText(currentQuestion.correct_answer)}</span>
                          </div>
                          {currentQuestion.explanation && (
                            <p className="font-medium text-slate-700 leading-relaxed pr-6">
                              💡 الشرح: {currentQuestion.explanation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* ============================================================= */
                /* STANDARD 2x2 QUESTION SLIDE (SCREEN-ADAPTIVE RESPONSIVE)      */
                /* ============================================================= */
                <div
                  style={{
                    maxWidth: `${adaptiveLayout.containerMaxW}px`,
                    gap: `${adaptiveLayout.sectionGapPx}px`
                  }}
                  className="w-full mx-auto flex flex-col py-2"
                >
                  <div className="text-right space-y-2">
                    <span
                      style={{ fontSize: `${adaptiveLayout.kickerFontPx}px` }}
                      className="font-bold text-[#f59e0b] block tracking-wide"
                    >
                      {getCategoryKicker(currentQuestion.question_type)}
                    </span>
                    <h1
                      style={{ fontSize: `${adaptiveLayout.questionFontPx}px` }}
                      className={`font-bold leading-snug font-['IBM_Plex_Sans_Arabic','Tajawal',sans-serif] transition-[font-size] duration-150 ${
                        isDarkBg ? 'text-white' : 'text-[#3f3f3f]'
                      }`}
                    >
                      {currentQuestion.content}
                    </h1>
                  </div>

                  {curtainHidden[currentQuestion.id] ? (
                    <div
                      onClick={() => toggleCurtain(currentQuestion.id)}
                      className="p-10 rounded-3xl border-2 border-dashed border-amber-400 bg-amber-50/80 text-center cursor-pointer hover:bg-amber-100/80 transition space-y-2"
                    >
                      <Eye className="w-8 h-8 text-amber-600 mx-auto" />
                      <p className="text-base font-bold text-amber-900">
                        الخيارات مخفية حالياً لإتاحة التفكير للطلاب
                      </p>
                      <span className="text-xs text-amber-700 font-semibold">انقر هنا لكشف الخيارات الأربعة</span>
                    </div>
                  ) : (
                    <div
                      style={{ gap: `${adaptiveLayout.gridGapPx}px` }}
                      className={`grid ${
                        optionsGridMode === 'grid2x2' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {currentQuestion.options.map((rawOption, optIdx) => {
                        const optionLetters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                        const letter = optionLetters[optIdx] || `${optIdx + 1}`;
                        const cleanText = cleanOptionText(rawOption);

                        const isEliminated = (eliminatedOptions[currentQuestion.id] || []).includes(optIdx);
                        const isSelected = selectedOptions[currentQuestion.id] === rawOption;
                        const isRevealed = Boolean(revealedAnswers[currentQuestion.id]);
                        const isCorrect = isAnswerCorrect(rawOption, currentQuestion.correct_answer, currentQuestion.options);

                        let cardClasses = isDarkBg
                          ? 'bg-slate-800/90 border-slate-700 text-slate-100 hover:border-amber-400'
                          : 'bg-[#f2f2f2] border-[#dcdcdc] text-[#4b4b4b] hover:border-amber-400 shadow-2xs';
                        let badgeClasses = isDarkBg ? 'bg-slate-700 text-slate-200' : 'bg-[#cccccc] text-[#555555]';

                        if (isRevealed && isCorrect) {
                          cardClasses = 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-4 ring-emerald-500/20 shadow-lg';
                          badgeClasses = 'bg-emerald-600 text-white';
                        } else if (isSelected) {
                          cardClasses = 'bg-amber-50 border-amber-500 text-slate-950 ring-2 ring-amber-400/30 shadow-md';
                          badgeClasses = 'bg-amber-500 text-white';
                        }

                        return (
                          <div
                            key={optIdx}
                            onClick={() =>
                              setSelectedOptions(prev => ({
                                ...prev,
                                [currentQuestion.id]: rawOption
                              }))
                            }
                            style={{
                              paddingTop: `${adaptiveLayout.optionPadY}px`,
                              paddingBottom: `${adaptiveLayout.optionPadY}px`,
                              paddingInline: `${adaptiveLayout.optionPadX}px`
                            }}
                            className={`group relative rounded-2xl border-2 flex items-center justify-between gap-3 transition cursor-pointer ${cardClasses} ${
                              isEliminated ? 'opacity-35 line-through grayscale' : ''
                            }`}
                          >
                            <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                              <span
                                style={{
                                  width: `${adaptiveLayout.badgeSizePx}px`,
                                  height: `${adaptiveLayout.badgeSizePx}px`,
                                  fontSize: `${adaptiveLayout.badgeFontPx}px`
                                }}
                                className={`rounded-xl flex items-center justify-center font-bold shrink-0 transition ${badgeClasses}`}
                              >
                                {letter}
                              </span>
                              <span
                                style={{ fontSize: `${adaptiveLayout.optionFontPx}px` }}
                                className="font-semibold leading-snug break-words transition-[font-size] duration-150"
                              >
                                {cleanText}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={e => toggleEliminateOption(currentQuestion.id, optIdx, e)}
                              className={`opacity-0 group-hover:opacity-100 p-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                                isEliminated ? 'opacity-100 bg-rose-100 text-rose-700' : 'bg-black/5 hover:bg-rose-100 text-slate-500 hover:text-rose-700'
                              }`}
                              title={isEliminated ? 'إلغاء استبعاد الخيار' : 'استبعاد هذا الخيار ✕'}
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Revealed Explanation Banner */}
                  {revealedAnswers[currentQuestion.id] && (
                    <div
                      style={{ fontSize: `${adaptiveLayout.explanationFontPx}px` }}
                      className="p-4 sm:p-5 rounded-3xl bg-emerald-50/95 border-2 border-emerald-400 text-emerald-950 space-y-1.5 shadow-md animate-in fade-in duration-150"
                    >
                      <div className="flex items-center gap-2 font-bold text-emerald-800">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span>
                          الإجابة النموذجية الصحيحة: {cleanOptionText(currentQuestion.correct_answer)}
                        </span>
                      </div>
                      {currentQuestion.explanation && (
                        <p className="font-medium text-slate-700 leading-relaxed pr-7">
                          💡 الشرح: {currentQuestion.explanation}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* =============================================================== */}
            {/* INTERACTIVE DRAWING CANVAS LAYER (ACTIVE ON QUESTIONS & PPTX)   */}
            {/* =============================================================== */}
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`absolute inset-0 z-20 w-full h-full ${
                activeTool === 'pointer'
                  ? 'pointer-events-none'
                  : activeTool === 'eraser'
                  ? 'cursor-cell pointer-events-auto'
                  : 'cursor-crosshair pointer-events-auto'
              }`}
            />

            {/* Placed Text Boxes Layer (Draggable & Corner-Resizable Like Images) */}
            <div className="absolute inset-0 z-[24] pointer-events-none overflow-hidden">
              {currentElements
                .filter(el => el.tool === 'text' && el.text && el.points?.[0] && el.id !== editingTextId)
                .map(el => {
                  const sx = el.refW && el.refW > 0 ? canvasBoxSize.w / el.refW : 1;
                  const sy = el.refH && el.refH > 0 ? canvasBoxSize.h / el.refH : 1;
                  const isBeingDragged = liveTextDrag?.id === el.id;
                  const isBeingResized = liveTextResize?.id === el.id;
                  const isSelected = selectedTextId === el.id;
                  const px = isBeingDragged
                    ? liveTextDrag.x
                    : isBeingResized
                    ? liveTextResize.x
                    : el.points[0].x * sx;
                  const py = isBeingDragged
                    ? liveTextDrag.y
                    : isBeingResized
                    ? liveTextResize.y
                    : el.points[0].y * sy;
                  const canMove = activeTool === 'pointer' || activeTool === 'text';
                  const isEraser = activeTool === 'eraser';
                  const baseFont = el.fontSize ?? Math.max(16, el.size * 4.5);
                  const fontPx = isBeingResized
                    ? liveTextResize.fontSize
                    : Math.round(Math.max(12, Math.min(130, baseFont * sy)));

                  return (
                    <div
                      key={el.id}
                      onPointerDown={e => startPlacedTextDrag(el, px, py, e)}
                      onDoubleClick={e => {
                        if (!canMove) return;
                        e.stopPropagation();
                        setEditingTextId(el.id);
                        setTextPromptPos({ x: px, y: py });
                        setTextPromptValue(el.text || '');
                      }}
                      style={{
                        left: px,
                        top: py,
                        color: el.color,
                        fontSize: `${fontPx}px`,
                        maxWidth: 'calc(100% - 24px)'
                      }}
                      dir="auto"
                      title={
                        isEraser
                          ? 'انقر لمسح النص'
                          : canMove
                          ? 'اسحب للتحريك، أو اسحب من الزوايا لتكبير وتصغير النص، أو انقر مرتين للتعديل'
                          : undefined
                      }
                      className={`group absolute select-none rounded-xl px-2.5 py-1 font-semibold leading-snug whitespace-pre-wrap transition-shadow ${
                        canMove
                          ? `pointer-events-auto cursor-grab active:cursor-grabbing touch-none border border-dashed ${
                              isBeingDragged || isBeingResized
                                ? 'border-amber-500 bg-white/85 shadow-xl ring-2 ring-amber-400/40 z-30'
                                : isSelected
                                ? 'border-amber-400 bg-white/60 shadow-md z-20'
                                : 'border-transparent hover:border-amber-400/90 hover:bg-white/75 hover:shadow-md'
                            }`
                          : isEraser
                          ? 'pointer-events-auto cursor-cell border border-transparent hover:border-rose-400 hover:bg-rose-500/15'
                          : 'pointer-events-none'
                      }`}
                    >
                      {/* 4 Corner Resize Handles (Just like resizing an image!) */}
                      {canMove && !isBeingDragged && (
                        <>
                          <div
                            onPointerDown={e => startPlacedTextResize(el, 'nw', px, py, fontPx, e)}
                            title="اسحب لتكبير أو تصغير النص"
                            className={`absolute -top-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-amber-500 shadow-md cursor-nwse-resize z-30 transition-opacity ${
                              isSelected || isBeingResized ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          />
                          <div
                            onPointerDown={e => startPlacedTextResize(el, 'ne', px, py, fontPx, e)}
                            title="اسحب لتكبير أو تصغير النص"
                            className={`absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-amber-500 shadow-md cursor-nesw-resize z-30 transition-opacity ${
                              isSelected || isBeingResized ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          />
                          <div
                            onPointerDown={e => startPlacedTextResize(el, 'sw', px, py, fontPx, e)}
                            title="اسحب لتكبير أو تصغير النص"
                            className={`absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-amber-500 shadow-md cursor-nesw-resize z-30 transition-opacity ${
                              isSelected || isBeingResized ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          />
                          <div
                            onPointerDown={e => startPlacedTextResize(el, 'se', px, py, fontPx, e)}
                            title="اسحب لتكبير أو تصغير النص"
                            className={`absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-amber-500 shadow-md cursor-nwse-resize z-30 transition-opacity ${
                              isSelected || isBeingResized ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          />
                        </>
                      )}

                      {/* Live Resize Font Size Indicator */}
                      {isBeingResized && (
                        <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-amber-500 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-md shadow-md pointer-events-none whitespace-nowrap">
                          {fontPx}px
                        </div>
                      )}

                      {canMove && !isBeingDragged && !isBeingResized && (
                        <div
                          onPointerDown={e => e.stopPropagation()}
                          className={`absolute -top-7 right-0 flex items-center gap-1 bg-slate-900/95 text-white border border-slate-700 rounded-lg px-1.5 py-0.5 shadow-lg transition-opacity z-30 ${
                            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <span className="text-[10px] text-amber-300 font-bold flex items-center gap-0.5 px-0.5">
                            <GripVertical className="w-3 h-3" />
                            <span>{fontPx}px</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTextId(el.id);
                              setTextPromptPos({ x: px, y: py });
                              setTextPromptValue(el.text || '');
                            }}
                            className="p-0.5 text-slate-300 hover:text-amber-300 cursor-pointer"
                            title="تعديل النص"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDrawingsBySlide(prev => ({
                                ...prev,
                                [slideKey]: (prev[slideKey] || []).filter(item => item.id !== el.id)
                              }))
                            }
                            className="p-0.5 text-slate-300 hover:text-rose-400 cursor-pointer"
                            title="حذف النص"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      <span>{el.text}</span>
                    </div>
                  );
                })}
            </div>

            {/* Floating Text Annotation Box (Movable Window) */}
            {textPromptPos && (
              <div
                onPointerDown={() => setFocusedWidget('text')}
                style={{ left: textPromptPos.x, top: textPromptPos.y }}
                className={`absolute ${
                  focusedWidget === 'text' ? 'z-[36]' : 'z-[32]'
                } bg-white border-2 border-amber-400 rounded-2xl p-2 shadow-2xl flex items-center gap-1.5`}
              >
                <button
                  type="button"
                  onPointerDown={e => startWidgetDrag('text', e)}
                  className="p-1.5 text-slate-400 hover:text-amber-600 rounded-lg hover:bg-slate-100 cursor-grab active:cursor-grabbing touch-none shrink-0"
                  title="اسحب لتحريك مربع النص"
                >
                  <GripVertical className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  autoFocus
                  value={textPromptValue}
                  onChange={e => setTextPromptValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleConfirmTextAnnotation();
                    if (e.key === 'Escape') {
                      setTextPromptPos(null);
                      setEditingTextId(null);
                    }
                  }}
                  placeholder="اكتب النص أو القانون هنا..."
                  className="px-3 py-1.5 text-sm font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 min-w-[200px]"
                />
                <button
                  type="button"
                  onClick={handleConfirmTextAnnotation}
                  className="p-2 bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTextPromptPos(null);
                    setEditingTextId(null);
                  }}
                  className="p-2 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Spotlight Overlay */}
            {spotlightActive && (
              <div
                style={{
                  background: `radial-gradient(circle 160px at ${mousePos.x}px ${mousePos.y}px, transparent 0%, rgba(2,6,23,0.82) 100%)`
                }}
                className="absolute inset-0 z-25 pointer-events-none transition-opacity"
              />
            )}

            {/* Interactive Geometry Ruler Widget (Movable & Rotatable Window) */}
            {showRuler && (
              <div
                onPointerDown={e => startWidgetDrag('ruler', e)}
                style={{
                  left: rulerPos.x,
                  top: rulerPos.y,
                  transform: `rotate(${rulerPos.angle}deg)`
                }}
                className={`absolute ${
                  focusedWidget === 'ruler' ? 'z-[36]' : 'z-[32]'
                } w-[440px] h-16 bg-amber-100/95 border-2 border-amber-500 rounded-xl shadow-2xl flex flex-col justify-between px-3 py-1.5 select-none cursor-grab active:cursor-grabbing touch-none`}
              >
                <div className="flex items-center justify-between border-b border-amber-300 pb-1">
                  <div className="flex items-center gap-1.5">
                    <GripHorizontal className="w-3.5 h-3.5 text-amber-700" />
                    <span className="text-[10px] font-black text-amber-900">
                      مسطرة القياس الهندسية ({rulerPos.angle}°)
                    </span>
                  </div>
                  <div
                    onPointerDown={e => e.stopPropagation()}
                    className="flex items-center gap-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => setRulerPos(p => ({ ...p, angle: (p.angle - 15) % 360 }))}
                      className="px-1.5 py-0.5 bg-amber-200 hover:bg-amber-300 rounded text-[10px] font-bold text-amber-950 cursor-pointer"
                    >
                      -15°
                    </button>
                    <button
                      type="button"
                      onClick={() => setRulerPos(p => ({ ...p, angle: 0 }))}
                      className="px-1.5 py-0.5 bg-amber-200 hover:bg-amber-300 rounded text-[10px] font-bold text-amber-950 cursor-pointer"
                    >
                      0°
                    </button>
                    <button
                      type="button"
                      onClick={() => setRulerPos(p => ({ ...p, angle: (p.angle + 15) % 360 }))}
                      className="px-1.5 py-0.5 bg-amber-200 hover:bg-amber-300 rounded text-[10px] font-bold text-amber-950 cursor-pointer"
                    >
                      +15°
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRuler(false)}
                      className="text-rose-600 font-bold text-xs px-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
                <div className="flex items-end justify-between h-6">
                  {Array.from({ length: 21 }).map((_, i) => (
                    <div key={i} className="flex flex-col items-center">
                      <span className="text-[8px] font-mono text-amber-950 font-bold">{i}</span>
                      <div className={`w-0.5 bg-amber-900 ${i % 5 === 0 ? 'h-3' : 'h-1.5'}`} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Floating Calculator Widget (Movable Window) */}
            {showCalculator && (
              <div
                onPointerDown={() => setFocusedWidget('calc')}
                style={{ left: calcPos.x, top: calcPos.y }}
                className={`absolute ${
                  focusedWidget === 'calc' ? 'z-[36]' : 'z-[32]'
                } w-64 bg-slate-900 text-white border-2 border-slate-700 rounded-2xl p-3.5 shadow-2xl space-y-3`}
              >
                <div
                  onPointerDown={e => startWidgetDrag('calc', e)}
                  className="flex items-center justify-between border-b border-slate-800 pb-2 cursor-grab active:cursor-grabbing touch-none select-none"
                  title="اسحب لتحريك الآلة الحاسبة"
                >
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-400">
                    <GripHorizontal className="w-3.5 h-3.5 text-slate-400" />
                    <CalculatorIcon className="w-4 h-4" />
                    <span>آلة حاسبة سريعة</span>
                  </div>
                  <button
                    type="button"
                    onPointerDown={e => e.stopPropagation()}
                    onClick={() => setShowCalculator(false)}
                    className="text-slate-400 hover:text-white text-xs px-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={calcExpression}
                  onChange={e => setCalcExpression(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && evalCalc()}
                  placeholder="0"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-right font-mono text-lg font-bold text-amber-300 focus:outline-none"
                />
                <div dir="ltr" className="grid grid-cols-4 gap-1.5 text-xs font-bold">
                  {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '=', '+'].map(
                    btn => (
                      <button
                        key={btn}
                        type="button"
                        onClick={() => {
                          if (btn === '=') evalCalc();
                          else setCalcExpression(prev => prev + btn);
                        }}
                        className={`py-2 rounded-lg cursor-pointer transition ${
                          btn === '='
                            ? 'bg-amber-400 text-slate-950 font-black'
                            : ['/', '*', '-', '+'].includes(btn)
                            ? 'bg-slate-700 text-amber-300 hover:bg-slate-600'
                            : 'bg-slate-800 hover:bg-slate-700 text-white'
                        }`}
                      >
                        {btn}
                      </button>
                    )
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setCalcExpression('')}
                  className="w-full py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded-lg text-xs font-bold cursor-pointer"
                >
                  مسح (C)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 3. MOVABLE 4-EDGE ADAPTIVE DRAWING TOOLBAR                            */}
      {/* ===================================================================== */}
      <div
        ref={floatingToolbarRef}
        onMouseEnter={() => {
          isDockDirectHoverRef.current = true;
          if (dockHideTimerRef.current) {
            window.clearTimeout(dockHideTimerRef.current);
            dockHideTimerRef.current = null;
          }
          if (isFullscreen) setDockBarHoveredOrNear(true);
        }}
        onMouseLeave={() => {
          isDockDirectHoverRef.current = false;
        }}
        style={
          freeToolbarPos
            ? {
                left: freeToolbarPos.x,
                top: freeToolbarPos.y,
                opacity: isFullscreen && !isDockToolbarVisible ? 0 : 1,
                pointerEvents: isFullscreen && !isDockToolbarVisible ? 'none' : 'auto'
              }
            : undefined
        }
        className={getToolbarPositionClasses()}
      >
        {isBottomToolbarCollapsed ? (
          /* Minimized floating pill */
          <div className="flex items-center gap-1 bg-slate-900/95 backdrop-blur-md text-amber-400 border-2 border-amber-400/80 px-2.5 py-1.5 rounded-2xl shadow-2xl">
            <button
              type="button"
              onPointerDown={handleToolbarDragStart}
              onDoubleClick={() => {
                setToolbarDockEdge('bottom');
                setToolbarFreePos(null);
              }}
              className="p-1 text-slate-400 hover:text-amber-300 cursor-grab active:cursor-grabbing touch-none"
              title="اسحب لتحريك الشريط إلى أي جانب (نقر مزدوج للإرجاع للأسفل)"
            >
              <GripVertical className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsBottomToolbarCollapsed(false)}
              className="flex items-center gap-1.5 px-1.5 py-0.5 text-xs font-black hover:text-amber-300 cursor-pointer transition"
              title="إظهار شريط أدوات الرسم والشرح الثابتة"
            >
              <PenTool className="w-4 h-4 text-amber-400" />
              {!isVerticalDock && <span>إظهار أدوات السبورة</span>}
              <ChevronUp className="w-4 h-4" />
            </button>
          </div>
        ) : (
          /* Full Popped-up Movable Toolbar (Horizontal Top/Bottom/Free OR Vertical Left/Right) */
          <div
            className={`bg-slate-900/95 backdrop-blur-md border-2 border-slate-700/80 rounded-2xl sm:rounded-3xl shadow-2xl p-1.5 sm:p-2 flex items-center gap-1.5 sm:gap-2 ${
              isVerticalDock
                ? 'flex-col max-h-[82vh] overflow-y-auto'
                : 'flex-row flex-wrap justify-center max-w-[96vw]'
            }`}
          >
            {/* Drag Handle + Collapse Toggle */}
            <div className={`flex items-center gap-1 ${isVerticalDock ? 'w-full justify-between px-0.5' : ''}`}>
              <button
                type="button"
                onPointerDown={handleToolbarDragStart}
                onDoubleClick={() => {
                  setToolbarDockEdge('bottom');
                  setToolbarFreePos(null);
                }}
                className="p-1.5 text-slate-400 hover:text-amber-400 rounded-xl hover:bg-slate-800 cursor-grab active:cursor-grabbing touch-none transition"
                title="اسحب لتحريك الشريط والتكيف مع الجوانب (نقر مزدوج للإرجاع للأسفل)"
              >
                {isVerticalDock ? (
                  <GripHorizontal className="w-4 h-4" />
                ) : (
                  <GripVertical className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsBottomToolbarCollapsed(true)}
                className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer transition"
                title="طي شريط الأدوات مؤقتاً"
              >
                {activeDockEdge === 'right' ? (
                  <ChevronRight className="w-4 h-4" />
                ) : activeDockEdge === 'left' ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : activeDockEdge === 'top' ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* 1. Primary Drawing Tools */}
            <div
              className={`bg-slate-800/90 p-1 rounded-2xl border border-slate-700 ${
                isVerticalDock ? 'grid grid-cols-2 gap-1' : 'flex items-center gap-1'
              }`}
            >
              {[
                { id: 'pointer', label: 'مؤشر وتفاعل', icon: MousePointer },
                { id: 'pen', label: 'قلم شرح', icon: PenTool },
                { id: 'highlighter', label: 'تظليل فسفوري', icon: Highlighter },
                { id: 'laser', label: 'مؤشر ليزر', icon: Sparkles },
                { id: 'line', label: 'خط مستقيم', icon: Minus },
                { id: 'arrow', label: 'سهم علاقة', icon: MoveUpRight },
                { id: 'rect', label: 'مستطيل', icon: Square },
                { id: 'circle', label: 'دائرة', icon: CircleIcon },
                { id: 'text', label: 'نص / قانون', icon: Type },
                { id: 'eraser', label: 'ممحاة', icon: Eraser }
              ].map(item => {
                const Icon = item.icon;
                const isActive = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTool(item.id as ToolType)}
                    className={`px-2 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                        : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                    title={item.label}
                  >
                    <Icon className="w-4 h-4" />
                    {!isVerticalDock && <span className="hidden xl:inline">{item.label}</span>}
                  </button>
                );
              })}
            </div>

            {/* 2. Color Swatches & Stroke Sizes */}
            <div
              className={`bg-slate-800/90 rounded-2xl border border-slate-700 flex items-center ${
                isVerticalDock ? 'flex-col gap-2 p-1.5 w-full' : 'flex-row gap-2.5 px-2.5 py-1'
              }`}
            >
              <div
                className={
                  isVerticalDock ? 'grid grid-cols-2 gap-1.5 place-items-center' : 'flex items-center gap-1'
                }
              >
                {colorPalette.map(c => (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => {
                      setStrokeColor(c.color);
                      if (activeTool === 'pointer' || activeTool === 'eraser') {
                        setActiveTool('pen');
                      }
                    }}
                    style={{ backgroundColor: c.color }}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      strokeColor === c.color
                        ? 'scale-125 ring-2 ring-white ring-offset-2 ring-offset-slate-900'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    title={c.label}
                  />
                ))}
                <input
                  type="color"
                  value={strokeColor}
                  onChange={e => setStrokeColor(e.target.value)}
                  className="w-5 h-5 rounded-lg cursor-pointer bg-transparent border-0"
                  title="اختيار لون مخصص"
                />
              </div>

              <div className={isVerticalDock ? 'w-full h-px bg-slate-700' : 'h-4 w-px bg-slate-700'} />

              <div
                className={
                  isVerticalDock ? 'grid grid-cols-2 gap-1 place-items-center' : 'flex items-center gap-1'
                }
              >
                {[2, 4, 8, 14].map(sz => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setStrokeSize(sz)}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer transition ${
                      strokeSize === sz ? 'bg-amber-400/20 border border-amber-400' : 'hover:bg-slate-700'
                    }`}
                    title={`سُمك الخط ${sz}px`}
                  >
                    <span
                      style={{
                        width: Math.min(14, sz + 2),
                        height: Math.min(14, sz + 2),
                        backgroundColor: strokeColor
                      }}
                      className="rounded-full block"
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Undo, Redo, Clear, Widgets & Zoom */}
            <div
              className={`bg-slate-800/90 p-1 rounded-2xl border border-slate-700 ${
                isVerticalDock ? 'grid grid-cols-2 gap-1 place-items-center w-full' : 'flex items-center gap-1'
              }`}
            >
              <button
                type="button"
                onClick={handleUndo}
                disabled={currentElements.length === 0}
                className="p-1.5 rounded-xl text-slate-300 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                title="تراجع (Undo)"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={(redoBySlide[slideKey] || []).length === 0}
                className="p-1.5 rounded-xl text-slate-300 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                title="إعادة (Redo)"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleClearSlide}
                disabled={currentElements.length === 0}
                className="px-2 py-1.5 rounded-xl text-rose-400 hover:bg-rose-500/20 disabled:opacity-30 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                title="مسح جميع الرسومات على هذه الشريحة"
              >
                <Trash2 className="w-4 h-4" />
                {!isVerticalDock && <span className="hidden sm:inline">مسح</span>}
              </button>

              {!isVerticalDock && <div className="h-4 w-px bg-slate-700 mx-0.5" />}

              {/* Smart Widgets */}
              <button
                type="button"
                onClick={() => setShowRuler(prev => !prev)}
                className={`p-1.5 rounded-xl cursor-pointer transition ${
                  showRuler ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-300 hover:bg-slate-700'
                }`}
                title="المسطرة الهندسية"
              >
                <RulerIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowCalculator(prev => !prev)}
                className={`p-1.5 rounded-xl cursor-pointer transition ${
                  showCalculator ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-300 hover:bg-slate-700'
                }`}
                title="الآلة الحاسبة"
              >
                <CalculatorIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSpotlightActive(prev => !prev)}
                className={`p-1.5 rounded-xl cursor-pointer transition ${
                  spotlightActive ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-300 hover:bg-slate-700'
                }`}
                title="تركيز الإضاءة (Spotlight)"
              >
                <Sun className="w-4 h-4" />
              </button>

              {!isVerticalDock && <div className="h-4 w-px bg-slate-700 mx-0.5 hidden md:block" />}

              {/* Zoom Controls */}
              <div
                className={
                  isVerticalDock
                    ? 'col-span-2 flex items-center justify-center gap-0.5 pt-1 border-t border-slate-700 w-full'
                    : 'hidden md:flex items-center gap-0.5'
                }
              >
                <button
                  type="button"
                  onClick={() => setZoomLevel(z => Math.max(75, z - 10))}
                  className="p-1 text-slate-300 hover:bg-slate-700 rounded-lg cursor-pointer"
                  title="تصغير"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(100)}
                  className="text-[11px] font-mono text-slate-300 px-1 cursor-pointer tabular-nums"
                  title="إعادة الضبط 100%"
                >
                  {zoomLevel}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(z => Math.min(135, z + 10))}
                  className="p-1 text-slate-300 hover:bg-slate-700 rounded-lg cursor-pointer"
                  title="تكبير"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 4. FULLSCREEN FIXED BOTTOM-RIGHT ACTION BAR (تحت يمين ثابت دائماً)   */}
      {/* ===================================================================== */}
      {isFullscreen && (
        <div className="fixed bottom-3 right-3 z-40 pointer-events-auto max-w-[calc(100vw-24px)]">
          {boardMode === 'quiz' && boardQuestions.length > 0 && selectedSourceId !== '__BLANK_BOARD__' ? (
            <div className="bg-slate-900/95 backdrop-blur-md border border-slate-700/90 rounded-2xl shadow-2xl px-2 py-1.5 flex items-center gap-1 sm:gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setIsScratchpadMode(false);
                  setCurrentIndex(prev => Math.max(0, prev - 1));
                }}
                disabled={currentIndex === 0}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-white rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition"
                title="السؤال السابق"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>السابق</span>
              </button>

              <button
                type="button"
                onClick={() => setShowQuestionDrawer(prev => !prev)}
                className="px-2.5 py-1.5 bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-amber-300 rounded-xl text-xs font-black cursor-pointer tabular-nums flex items-center gap-1"
                title="فهرس الأسئلة"
              >
                <span>
                  {currentIndex + 1} / {boardQuestions.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsScratchpadMode(false);
                  setCurrentIndex(prev => Math.min(boardQuestions.length - 1, prev + 1));
                }}
                disabled={currentIndex === boardQuestions.length - 1}
                className="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition shadow-xs"
                title="السؤال التالي"
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {currentQuestion && (
                <>
                  <div className="w-px h-5 bg-slate-700 mx-0.5 hidden sm:block" />

                  <button
                    type="button"
                    onClick={() => toggleRevealAnswer(currentQuestion.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition border ${
                      revealedAnswers[currentQuestion.id]
                        ? 'bg-emerald-500 text-white border-emerald-400 shadow-sm'
                        : 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700'
                    }`}
                    title="إظهار أو إخفاء الإجابة الصحيحة"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{revealedAnswers[currentQuestion.id] ? 'إخفاء الإجابة' : 'إظهار الإجابة'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCurtain(currentQuestion.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition border ${
                      curtainHidden[currentQuestion.id]
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    }`}
                    title="إخفاء أو كشف الخيارات"
                  >
                    {curtainHidden[currentQuestion.id] ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>كشف الخيارات</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>إخفاء الخيارات</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsScratchpadMode(prev => !prev)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition border ${
                      isScratchpadMode
                        ? 'bg-sky-500 text-white border-sky-400 font-black'
                        : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
                    }`}
                    title="فتح أو إغلاق مسودة الحل"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{isScratchpadMode ? 'السؤال' : 'المسودة'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={openEditCurrentQuestionModal}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition border bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border-slate-700 hover:border-amber-300"
                    title="تعديل السؤال وحفظه سحابياً"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل السؤال</span>
                  </button>
                </>
              )}
            </div>
          ) : boardMode === 'powerpoint' && activePresentation ? (
            <div className="bg-slate-900/95 backdrop-blur-md border border-slate-700/90 rounded-2xl shadow-2xl px-2 py-1.5 flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setIsScratchpadMode(false);
                  setPptxSlideIndex(prev => Math.max(0, prev - 1));
                }}
                disabled={pptxSlideIndex === 0}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-white rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>السابق</span>
              </button>

              <button
                type="button"
                onClick={() => setShowQuestionDrawer(prev => !prev)}
                className="px-2.5 py-1.5 bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-amber-300 rounded-xl text-xs font-black cursor-pointer tabular-nums"
              >
                شريحة {pptxSlideIndex + 1} / {activePresentation.slideCount}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsScratchpadMode(false);
                  setPptxSlideIndex(prev => Math.min(activePresentation.slides.length - 1, prev + 1));
                }}
                disabled={pptxSlideIndex >= activePresentation.slides.length - 1}
                className="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition"
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIsScratchpadMode(prev => !prev)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition border ${
                  isScratchpadMode
                    ? 'bg-sky-500 text-white border-sky-400 font-black'
                    : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isScratchpadMode ? 'الشريحة' : 'المسودة'}</span>
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* ===================================================================== */}
      {/* IN-BOARD CLOUD TOAST NOTIFICATION (VISIBLE EVEN IN FULLSCREEN)        */}
      {/* ===================================================================== */}
      {boardToast && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl shadow-2xl border text-xs sm:text-sm font-black flex items-center gap-2 animate-in fade-in duration-150 ${
            boardToast.tone === 'success'
              ? 'bg-emerald-600 text-white border-emerald-400'
              : 'bg-amber-500 text-slate-950 border-amber-300'
          }`}
        >
          <Cloud className="w-4 h-4 shrink-0" />
          <span>{boardToast.text}</span>
        </div>
      )}

      {/* Movable Floating Live Timer Window */}
      {showFloatingTimer && (
        <div
          onPointerDown={() => setFocusedWidget('timer')}
          style={{ left: floatingTimerPos.x, top: floatingTimerPos.y }}
          className={`fixed ${
            focusedWidget === 'timer' ? 'z-[45]' : 'z-[41]'
          } bg-slate-900/95 backdrop-blur-md text-white border-2 border-slate-700 rounded-2xl px-3 py-2 shadow-2xl flex items-center gap-2.5 select-none`}
        >
          <div
            onPointerDown={e => startWidgetDrag('timer', e)}
            className="flex items-center gap-1.5 cursor-grab active:cursor-grabbing touch-none text-amber-400"
            title="اسحب لتحريك نافذة المؤقت"
          >
            <GripVertical className="w-3.5 h-3.5 text-slate-400" />
            <Clock className="w-4 h-4" />
          </div>
          <span className="font-mono font-black text-base text-slate-100 tabular-nums min-w-[54px] text-center">
            {formatTimer(timerSeconds)}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTimerRunning(prev => !prev)}
              className="p-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer transition"
              title={timerRunning ? 'إيقاف المؤقت' : 'تشغيل المؤقت'}
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(0);
              }}
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg cursor-pointer transition"
              title="تصفير المؤقت"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowFloatingTimer(false)}
              className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
              title="إغلاق النافذة"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* LIVE QUESTION EDIT MODAL (SAVES DIRECTLY TO CLOUD QUESTION BANK)      */}
      {/* ===================================================================== */}
      {editingQuestionModalOpen && currentQuestion && (
        <div
          onClick={() => !isSavingQuestion && setEditingQuestionModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ transform: `translate(${editModalOffset.x}px, ${editModalOffset.y}px)` }}
            className="w-full max-w-2xl bg-slate-900 text-white border border-slate-700 rounded-3xl shadow-2xl overflow-hidden my-auto"
          >
            <div
              onPointerDown={e => startWidgetDrag('editModal', e)}
              className="px-5 py-4 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing touch-none select-none"
              title="اسحب لتحريك نافذة تعديل السؤال"
            >
              <div className="flex items-center gap-2.5">
                <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-400">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm sm:text-base text-white">
                    تعديل السؤال وحفظه في بنك الأسئلة السحابي
                  </h3>
                  <p className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                    <Cloud className="w-3 h-3 text-sky-400" />
                    <span>ينعكس التعديل فوراً على السبورة وفي قاعدة البيانات السحابية</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingQuestion}
                onPointerDown={e => e.stopPropagation()}
                onClick={() => setEditingQuestionModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-700 cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedQuestion} className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
              {editQuestionError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
                  ⚠️ {editQuestionError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">قسم السؤال</label>
                  <select
                    value={editType}
                    onChange={e => setEditType(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="verbal_analogy">التناظر اللفظي</option>
                    <option value="sentence_completion">إكمال الجمل</option>
                    <option value="contextual_error">الخطأ السياقي</option>
                    <option value="reading_comprehension">استيعاب المقروء</option>
                    <option value="quantitative">القسم الكمي</option>
                    <option value="general">قسم عام</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">عنوان مختصر</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={e => setEditTitle(e.target.value)}
                    placeholder="مثال: سؤال تناظر"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-300">نص السؤال</label>
                  {!showEditPassageField && (
                    <button
                      type="button"
                      onClick={() => setShowEditPassageField(true)}
                      className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      + إضافة قطعة قرائية
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={editContent}
                  onChange={e => setEditContent(e.target.value)}
                  placeholder="اكتب نص السؤال هنا..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400 leading-relaxed"
                />
              </div>

              {showEditPassageField && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    القطعة القرائية (اختياري)
                  </label>
                  <textarea
                    rows={4}
                    value={editPassage}
                    onChange={e => setEditPassage(e.target.value)}
                    placeholder="اكتب نص قطعة استيعاب المقروء هنا..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-100 focus:outline-none focus:border-amber-400 leading-relaxed"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-300">
                    الخيارات (اختر الدائرة بجانب الإجابة الصحيحة)
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditOptions(prev => [...prev, ''])}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer border border-slate-700"
                  >
                    <Plus className="w-3 h-3" />
                    <span>إضافة خيار</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {editOptions.map((opt, idx) => {
                    const isMarkedCorrect = editCorrectIdx === idx;
                    const optLetters = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
                    return (
                      <div key={idx} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditCorrectIdx(idx)}
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center font-black text-xs shrink-0 cursor-pointer transition ${
                            isMarkedCorrect
                              ? 'bg-emerald-500 border-emerald-400 text-white shadow-sm'
                              : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-emerald-400'
                          }`}
                          title="تحديد كإجابة صحيحة"
                        >
                          {isMarkedCorrect ? <Check className="w-4 h-4" /> : optLetters[idx] || idx + 1}
                        </button>
                        <input
                          type="text"
                          value={opt}
                          onChange={e =>
                            setEditOptions(prev => prev.map((v, i) => (i === idx ? e.target.value : v)))
                          }
                          placeholder={`نص الخيار ${optLetters[idx] || idx + 1}`}
                          className={`flex-1 bg-slate-950 border rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-white focus:outline-none ${
                            isMarkedCorrect
                              ? 'border-emerald-500/70 focus:border-emerald-400'
                              : 'border-slate-700 focus:border-amber-400'
                          }`}
                        />
                        {editOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditOptions(prev => prev.filter((_, i) => i !== idx));
                              setEditCorrectIdx(prevIdx =>
                                prevIdx === idx ? 0 : prevIdx > idx ? prevIdx - 1 : prevIdx
                              );
                            }}
                            className="p-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer transition"
                            title="حذف الخيار"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  تفسير وشرح الإجابة (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={editExplanation}
                  onChange={e => setEditExplanation(e.target.value)}
                  placeholder="اكتب شرح الحل الذي يظهر عند الضغط على إظهار الحل..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-100 focus:outline-none focus:border-amber-400 leading-relaxed"
                />
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSavingQuestion}
                  onClick={() => setEditingQuestionModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-bold cursor-pointer transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSavingQuestion}
                  className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer transition shadow-md"
                >
                  {isSavingQuestion ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جارٍ الحفظ سحابياً...</span>
                    </>
                  ) : (
                    <>
                      <Cloud className="w-4 h-4" />
                      <span>حفظ في بنك الأسئلة السحابي</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
