import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Question, Quiz, PPTXPresentation, PPTXSlide } from '../types';
import { 
  api, 
  cleanOptionText, 
  isAnswerCorrect, 
  resolveCorrectAnswerDisplay 
} from '../services/api';
import { 
  parsePPTXFile, 
  getAllAvailablePresentations, 
  BUILT_IN_PRESENTATIONS 
} from '../utils/pptxService';
import { QudratLogoEmblem } from './BrandLogo';
import { AppLoader } from './AppLoader';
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
  SlidersHorizontal
} from 'lucide-react';

interface OpenBoardStudioProps {
  quizzes: Quiz[];
  allQuestions: Question[];
  initialQuizId?: string | null;
  initialMode?: 'quiz' | 'powerpoint';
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

interface Point {
  x: number;
  y: number;
}

interface DrawElement {
  id: string;
  tool: ToolType;
  color: string;
  size: number;
  points: Point[];
  text?: string;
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
  const pptxFileInputRef = useRef<HTMLInputElement>(null);

  // Current Slide / Question index for Quiz
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isScratchpadMode, setIsScratchpadMode] = useState<boolean>(false);

  // Question interaction states (per question ID)
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [eliminatedOptions, setEliminatedOptions] = useState<Record<string, number[]>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [curtainHidden, setCurtainHidden] = useState<Record<string, boolean>>({});

  // Passage layout customization
  const [passageFontSize, setPassageFontSize] = useState<number>(18);
  const [passageSplitRatio, setPassageSplitRatio] = useState<'50-50' | '55-45' | '45-55'>('50-50');
  const [optionsGridMode, setOptionsGridMode] = useState<'grid2x2' | 'stack'>('grid2x2');

  // OpenBoard Fixed Tool States
  const [activeTool, setActiveTool] = useState<ToolType>('pointer');
  const [strokeColor, setStrokeColor] = useState<string>('#e11d48');
  const [strokeSize, setStrokeSize] = useState<number>(4);
  const [boardBg, setBoardBg] = useState<BoardBackground>('qudrat');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Bottom Fixed Toolbar popup & collapse state
  const [isBottomToolbarCollapsed, setIsBottomToolbarCollapsed] = useState<boolean>(false);

  // Smart Widgets
  const [showCalculator, setShowCalculator] = useState<boolean>(false);
  const [calcExpression, setCalcExpression] = useState<string>('');
  const [showRuler, setShowRuler] = useState<boolean>(false);
  const [rulerPos, setRulerPos] = useState<{ x: number; y: number; angle: number }>({
    x: 220,
    y: 260,
    angle: 0
  });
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

  // Text input floating box state
  const [textPromptPos, setTextPromptPos] = useState<Point | null>(null);
  const [textPromptValue, setTextPromptValue] = useState<string>('');

  // Refs
  const boardContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef<boolean>(false);

  // Active Presentation object
  const activePresentation = useMemo(() => {
    return presentations.find(p => p.id === activePresentationId) || presentations[0] || BUILT_IN_PRESENTATIONS[0];
  }, [presentations, activePresentationId]);

  const currentPPTXSlide: PPTXSlide | null = useMemo(() => {
    if (!activePresentation || !activePresentation.slides) return null;
    return activePresentation.slides[pptxSlideIndex] || activePresentation.slides[0] || null;
  }, [activePresentation, pptxSlideIndex]);

  // Load questions whenever selectedSourceId changes
  useEffect(() => {
    if (boardMode === 'powerpoint') return;
    let isMounted = true;
    const loadSource = async () => {
      setLoadingBoard(true);
      try {
        if (selectedSourceId === '__BLANK_BOARD__') {
          if (!isMounted) return;
          setActiveQuiz(null);
          setBoardQuestions([]);
          setIsScratchpadMode(true);
          setCurrentIndex(0);
        } else if (selectedSourceId === '__ALL_QUESTIONS__') {
          if (!isMounted) return;
          setActiveQuiz(null);
          setBoardQuestions(allQuestions);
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
              const qMap = new Map(allQuestions.map(q => [q.id, q]));
              const matched = fallbackQuiz.questionIds
                .map(id => qMap.get(id))
                .filter(Boolean) as Question[];
              setBoardQuestions(matched);
            } else {
              setBoardQuestions(allQuestions);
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
  }, [selectedSourceId, quizzes, allQuestions, boardMode]);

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

  // Keyboard navigation shortcuts (ArrowRight, ArrowLeft, Space)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts if typing inside an input or textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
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
  }, [boardMode, pptxSlideIndex, activePresentation, currentIndex, boardQuestions]);

  // Timer interval
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const currentQuestion: Question | null = boardQuestions[currentIndex] || null;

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
        ctx.moveTo(el.points[0].x, el.points[0].y);
        for (let i = 1; i < el.points.length; i++) {
          const midX = (el.points[i - 1].x + el.points[i].x) / 2;
          const midY = (el.points[i - 1].y + el.points[i].y) / 2;
          ctx.quadraticCurveTo(el.points[i - 1].x, el.points[i - 1].y, midX, midY);
        }
        const last = el.points[el.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      } else if (el.tool === 'line' && el.points.length >= 2) {
        const start = el.points[0];
        const end = el.points[el.points.length - 1];
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      } else if (el.tool === 'arrow' && el.points.length >= 2) {
        const start = el.points[0];
        const end = el.points[el.points.length - 1];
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
      } else if (el.tool === 'rect' && el.points.length >= 2) {
        const start = el.points[0];
        const end = el.points[el.points.length - 1];
        ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
      } else if (el.tool === 'circle' && el.points.length >= 2) {
        const start = el.points[0];
        const end = el.points[el.points.length - 1];
        const rx = Math.abs(end.x - start.x) / 2;
        const ry = Math.abs(end.y - start.y) / 2;
        const cx = (start.x + end.x) / 2;
        const cy = (start.y + end.y) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (el.tool === 'text' && el.text) {
        ctx.font = `bold ${Math.max(18, el.size * 5)}px Cairo, sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText(el.text, el.points[0].x, el.points[0].y);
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

  // Resize canvas to match container
  useEffect(() => {
    const updateSize = () => {
      const canvas = canvasRef.current;
      const parent = canvas?.parentElement;
      if (!canvas || !parent) return;
      const rect = parent.getBoundingClientRect();
      if (canvas.width !== rect.width || canvas.height !== rect.height) {
        canvas.width = rect.width;
        canvas.height = rect.height;
        renderCanvas();
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [renderCanvas, currentIndex, pptxSlideIndex, boardMode, isScratchpadMode, passageSplitRatio]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool === 'pointer') return;
    const pt = getRelativePoint(e);

    if (activeTool === 'text') {
      setTextPromptPos(pt);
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

    setCurrentElement({
      id: `el_${Date.now()}`,
      tool: activeTool,
      color: strokeColor,
      size: strokeSize,
      points: [pt]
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
    setDrawingsBySlide(prev => {
      const list = prev[slideKey] || [];
      const filtered = list.filter(
        el => !el.points.some(p => Math.hypot(p.x - pt.x, p.y - pt.y) < threshold)
      );
      if (filtered.length === list.length) return prev;
      return { ...prev, [slideKey]: filtered };
    });
  };

  const handleConfirmTextAnnotation = () => {
    if (!textPromptPos || !textPromptValue.trim()) {
      setTextPromptPos(null);
      return;
    }
    const newEl: DrawElement = {
      id: `txt_${Date.now()}`,
      tool: 'text',
      color: strokeColor,
      size: strokeSize,
      points: [textPromptPos],
      text: textPromptValue.trim()
    };
    setDrawingsBySlide(prev => ({
      ...prev,
      [slideKey]: [...(prev[slideKey] || []), newEl]
    }));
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

  // Upload PPTX Handler
  const handleUploadPPTXFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPPTX(true);
    setUploadPPTXError('');

    try {
      const parsedPresentation = await parsePPTXFile(file);
      setPresentations(prev => [parsedPresentation, ...prev]);
      setActivePresentationId(parsedPresentation.id);
      setPptxSlideIndex(0);
      setBoardMode('powerpoint');
      setIsScratchpadMode(false);
    } catch (err: any) {
      setUploadPPTXError(err.message || 'حدث خطأ أثناء معالجة ملف البوربوينت');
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

  return (
    <div
      ref={boardContainerRef}
      dir="rtl"
      className={`fixed inset-0 z-50 bg-slate-950 flex flex-col select-none overflow-hidden font-['Cairo',sans-serif] ${
        isFullscreen ? 'w-screen h-screen' : ''
      }`}
    >
      {/* Hidden file input for uploading .pptx */}
      <input
        ref={pptxFileInputRef}
        type="file"
        accept=".pptx"
        onChange={handleUploadPPTXFile}
        className="hidden"
      />

      {/* ===================================================================== */}
      {/* 1. TOP CONTROL BAR (أدوات العرض من فوق: التنقل، البوربوينت، المؤقت)   */}
      {/* ===================================================================== */}
      <header className="bg-slate-900/95 backdrop-blur-md text-white border-b border-slate-800 px-3 sm:px-6 py-2 flex items-center justify-between gap-2.5 flex-wrap z-40 shadow-xl shrink-0">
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
                title="رفع ملف بوربوينت من جهازك (.pptx)"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden md:inline">
                  {isUploadingPPTX ? 'جارٍ المعالجة...' : 'رفع PPTX'}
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
        <div className="bg-slate-900/95 border-b border-slate-800 px-6 py-4 z-40 shadow-2xl animate-in fade-in duration-150">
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
        <div className="bg-rose-500 text-white text-xs font-bold px-4 py-2 flex items-center justify-between z-40">
          <span>⚠️ {uploadPPTXError}</span>
          <button type="button" onClick={() => setUploadPPTXError('')} className="font-black text-sm">
            ✕
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. MAIN OPENBOARD STAGE (SLIDE CANVAS + OVERLAY DRAWING CANVAS)       */}
      {/* ===================================================================== */}
      <div className="flex-1 relative overflow-hidden flex items-center justify-center p-2 sm:p-4 lg:p-6 bg-slate-950 pb-24">
        {loadingBoard ? (
          <div className="w-full max-w-3xl">
            <AppLoader
              title="جارٍ تجهيز السبورة التفاعلية (OpenBoard)..."
              subtitle="يتم الآن تحميل أسئلة الاختبار والقطع وتنسيق شرائح العرض"
            />
          </div>
        ) : (
          <div
            style={{
              ...getBoardBackgroundStyle(),
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: 'center center'
            }}
            className={`relative w-full h-full max-w-[1600px] rounded-3xl shadow-2xl border overflow-hidden flex flex-col transition-transform duration-150 ${
              isDarkBg ? 'border-slate-700 text-slate-100' : 'border-stone-200/90 text-[#424242]'
            }`}
          >
            {/* Decorative 3D Corner Ribbons when Qudrat theme is active */}
            {boardBg === 'qudrat' && <QudratSlideCornerRibbons />}

            {/* Slide Top Branding */}
            <div className="relative z-10 px-6 sm:px-10 pt-4 pb-2 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <QudratLogoEmblem size={42} />
                <span
                  className={`text-xl sm:text-3xl font-black tracking-tight font-['Cairo',sans-serif] ${
                    isDarkBg ? 'text-white' : 'text-[#525252]'
                  }`}
                >
                  قدراتك
                </span>
              </div>

              {/* Layout controls */}
              <div className="flex items-center gap-2">
                {boardMode === 'quiz' && hasPassage && !isScratchpadMode && (
                  <div className="flex items-center gap-1.5 bg-black/5 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-black/10 text-xs font-bold">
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

            {/* Slide Body Content */}
            <div className="relative z-10 flex-1 overflow-y-auto px-6 sm:px-12 lg:px-16 py-3 flex flex-col justify-center">
              {isScratchpadMode ? (
                /* Blank Scratchpad View */
                <div className="w-full h-full flex flex-col justify-between pointer-events-none">
                  <div className="flex items-center justify-between opacity-60">
                    <span className="text-sm font-bold text-amber-600">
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
                /* POWERPOINT SLIDE RENDERER                                     */
                /* ============================================================= */
                !currentPPTXSlide ? (
                  <div className="text-center py-20">
                    <p className="text-lg font-bold text-slate-500">
                      لم يتم العثور على شرائح في هذا العرض.
                    </p>
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col justify-between py-2 sm:py-4 space-y-4">
                    {/* Slide Header: Category & Slide Title */}
                    <div className="space-y-2 border-b pb-3 border-black/10">
                      <div className="flex items-center justify-between gap-3">
                        <span
                          style={{ color: currentPPTXSlide.accentColor || '#f59e0b' }}
                          className="text-xs sm:text-sm font-black tracking-wide flex items-center gap-1.5"
                        >
                          <Presentation className="w-4 h-4" />
                          <span>
                            {activePresentation?.title} — الشريحة {pptxSlideIndex + 1} من {activePresentation?.slideCount}
                          </span>
                        </span>

                        <span className="text-[11px] font-bold text-slate-500 bg-black/5 px-2.5 py-0.5 rounded-lg">
                          PowerPoint Slide
                        </span>
                      </div>

                      <h1
                        className={`text-2xl sm:text-4xl lg:text-5xl font-black leading-snug font-['Cairo',sans-serif] ${
                          isDarkBg ? 'text-white' : 'text-[#333333]'
                        }`}
                      >
                        {currentPPTXSlide.title}
                      </h1>

                      {currentPPTXSlide.subTitle && (
                        <p className="text-sm sm:text-base font-bold text-slate-500 leading-relaxed">
                          {currentPPTXSlide.subTitle}
                        </p>
                      )}
                    </div>

                    {/* Slide Content Layouts: hero | split | table | content */}
                    <div className="flex-1 space-y-4">
                      {/* Paragraphs */}
                      {currentPPTXSlide.contentParagraphs && currentPPTXSlide.contentParagraphs.length > 0 && (
                        <div className="space-y-2">
                          {currentPPTXSlide.contentParagraphs.map((para, pIdx) => (
                            <p
                              key={pIdx}
                              className={`text-base sm:text-xl lg:text-2xl font-bold leading-relaxed ${
                                isDarkBg ? 'text-slate-200' : 'text-slate-800'
                              }`}
                            >
                              {para}
                            </p>
                          ))}
                        </div>
                      )}

                      {/* Tables if any */}
                      {currentPPTXSlide.tables && currentPPTXSlide.tables.length > 0 && (
                        <div className="space-y-3">
                          {currentPPTXSlide.tables.map((table, tIdx) => (
                            <div key={tIdx} className="overflow-x-auto rounded-2xl border-2 border-amber-400/50 shadow-sm">
                              <table className="w-full text-right border-collapse text-xs sm:text-sm">
                                <thead>
                                  <tr className="bg-amber-400 text-slate-950 font-black">
                                    {table[0]?.map((head, hIdx) => (
                                      <th key={hIdx} className="p-3 border-b border-amber-500">
                                        {head}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {table.slice(1).map((row, rIdx) => (
                                    <tr
                                      key={rIdx}
                                      className={`${
                                        rIdx % 2 === 0
                                          ? isDarkBg
                                            ? 'bg-slate-800/80'
                                            : 'bg-white'
                                          : isDarkBg
                                          ? 'bg-slate-900/60'
                                          : 'bg-amber-50/40'
                                      } border-b border-black/5 font-bold`}
                                    >
                                      {row.map((cell, cIdx) => (
                                        <td key={cIdx} className="p-3">
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Bullet points */}
                      {currentPPTXSlide.bulletPoints && currentPPTXSlide.bulletPoints.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 pt-1">
                          {currentPPTXSlide.bulletPoints.map((bullet, bIdx) => (
                            <div
                              key={bIdx}
                              className={`p-4 sm:p-5 rounded-2xl border-2 transition flex items-start gap-3.5 shadow-2xs ${
                                isDarkBg
                                  ? 'bg-slate-800/90 border-slate-700 text-slate-100 hover:border-amber-400'
                                  : 'bg-white/90 border-slate-200 text-slate-800 hover:border-amber-400'
                              }`}
                            >
                              <span
                                style={{ backgroundColor: currentPPTXSlide.accentColor || '#f59e0b' }}
                                className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center font-black text-xs sm:text-sm text-slate-950 shrink-0 shadow-xs"
                              >
                                {bIdx + 1}
                              </span>
                              <span className="text-sm sm:text-lg font-bold leading-snug">
                                {bullet}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Slide Embedded Images (from PPTX media) */}
                      {currentPPTXSlide.images && currentPPTXSlide.images.length > 0 && (
                        <div className="flex flex-wrap gap-4 items-center justify-center pt-2">
                          {currentPPTXSlide.images.map((imgSrc, iIdx) => (
                            <img
                              key={iIdx}
                              src={imgSrc}
                              alt={`Slide diagram ${iIdx + 1}`}
                              className="max-h-72 rounded-2xl shadow-lg border border-black/10 object-contain"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              ) : selectedSourceId === '__BLANK_BOARD__' ? (
                /* Blank Board */
                <div className="w-full h-full flex flex-col justify-between pointer-events-none">
                  <span className="text-sm font-bold text-amber-600 opacity-60">
                    سبورة شرح حرة — استخدم أدوات القلم والأشكال المنبثقة من الأسفل للكتابة
                  </span>
                </div>
              ) : !currentQuestion ? (
                <div className="text-center py-20">
                  <p className="text-lg font-bold text-slate-500">
                    لا توجد أسئلة في هذا الاختبار لعرضها على السبورة.
                  </p>
                </div>
              ) : hasPassage ? (
                /* ============================================================= */
                /* SPLIT SCREEN FOR READING COMPREHENSION PASSAGE                */
                /* ============================================================= */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch h-full max-h-[calc(100vh-210px)]">
                  {/* RIGHT COLUMN: Reading Comprehension Passage */}
                  <div
                    className={`${
                      passageSplitRatio === '55-45'
                        ? 'lg:col-span-7'
                        : passageSplitRatio === '45-55'
                        ? 'lg:col-span-5'
                        : 'lg:col-span-6'
                    } flex flex-col rounded-3xl border-2 ${
                      isDarkBg ? 'bg-slate-800/80 border-slate-700' : 'bg-white/90 border-[#e2dcd3] shadow-md'
                    } overflow-hidden`}
                  >
                    <div
                      className={`px-5 py-3 border-b flex items-center justify-between gap-2 flex-wrap ${
                        isDarkBg ? 'bg-slate-800 border-slate-700' : 'bg-[#fdf8f0] border-[#ebe4da]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-[#f59e0b]" />
                        <h3 className={`font-black text-base sm:text-lg ${isDarkBg ? 'text-white' : 'text-[#3d3d3d]'}`}>
                          {currentQuestion.passage_title || 'النص القرائي (قطعة الاستيعاب)'}
                        </h3>
                        {currentQuestion.passage_category && (
                          <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-lg">
                            {currentQuestion.passage_category}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPassageFontSize(s => Math.min(28, s + 2))}
                          className="px-2 py-1 rounded-lg bg-black/5 hover:bg-black/10 text-xs font-black cursor-pointer"
                          title="تكبير خط القطعة"
                        >
                          A+
                        </button>
                        <button
                          type="button"
                          onClick={() => setPassageFontSize(s => Math.max(14, s - 2))}
                          className="px-2 py-1 rounded-lg bg-black/5 hover:bg-black/10 text-xs font-black cursor-pointer"
                          title="تصغير خط القطعة"
                        >
                          A-
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 p-6 overflow-y-auto">
                      <p
                        style={{ fontSize: `${passageFontSize}px` }}
                        className={`font-semibold leading-loose text-justify ${
                          isDarkBg ? 'text-slate-200' : 'text-[#2e2e2e]'
                        }`}
                      >
                        {currentQuestion.passage}
                      </p>
                    </div>

                    {siblingPassageQuestions.length > 1 && (
                      <div
                        className={`p-3 border-t flex items-center gap-2 overflow-x-auto ${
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
                              className={`w-7 h-7 rounded-lg text-xs font-black cursor-pointer transition ${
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
                    } flex flex-col justify-between space-y-4`}
                  >
                    <div className="space-y-3">
                      <span className="text-sm sm:text-base font-extrabold text-[#f59e0b] block tracking-wide">
                        {getCategoryKicker(currentQuestion.question_type)}
                      </span>
                      <h2
                        className={`text-2xl sm:text-3xl lg:text-4xl font-black leading-tight ${
                          isDarkBg ? 'text-white' : 'text-[#484848]'
                        }`}
                      >
                        {currentQuestion.content}
                      </h2>
                    </div>

                    {/* Options list */}
                    {curtainHidden[currentQuestion.id] ? (
                      <div
                        onClick={() => toggleCurtain(currentQuestion.id)}
                        className="p-8 rounded-3xl border-2 border-dashed border-amber-400 bg-amber-50/80 text-center cursor-pointer hover:bg-amber-100/80 transition space-y-2"
                      >
                        <Eye className="w-8 h-8 text-amber-600 mx-auto" />
                        <p className="text-base font-black text-amber-900">الخيارات مخفية حالياً للتفكير</p>
                        <span className="text-xs text-amber-700 font-bold">انقر لكشف الخيارات</span>
                      </div>
                    ) : (
                      <div
                        className={`grid ${
                          optionsGridMode === 'grid2x2' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                        } gap-3 sm:gap-4`}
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
                              className={`group relative rounded-2xl border-2 px-4 py-3 flex items-center justify-between gap-3 transition cursor-pointer ${cardClasses} ${
                                isEliminated ? 'opacity-30 line-through grayscale' : ''
                              }`}
                            >
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-lg shrink-0 ${badgeClasses}`}>
                                  {letter}
                                </span>
                                <span className="text-base sm:text-xl font-black leading-snug break-words">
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
                      <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 space-y-1.5 shadow-sm animate-in fade-in">
                        <div className="flex items-center gap-2 font-black text-sm sm:text-base text-emerald-800">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <span>الإجابة النموذجية الصحيحة: {cleanOptionText(currentQuestion.correct_answer)}</span>
                        </div>
                        {currentQuestion.explanation && (
                          <p className="text-xs sm:text-sm font-bold text-slate-700 leading-relaxed pr-6">
                            💡 الشرح: {currentQuestion.explanation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* ============================================================= */
                /* STANDARD 2x2 QUESTION SLIDE (VERBAL ANALOGY / QUANTITATIVE)   */
                /* ============================================================= */
                <div className="w-full max-w-5xl mx-auto space-y-6 sm:space-y-8 py-4">
                  <div className="text-right space-y-3">
                    <span className="text-base sm:text-xl font-extrabold text-[#f59e0b] block tracking-wide">
                      {getCategoryKicker(currentQuestion.question_type)}
                    </span>
                    <h1
                      className={`text-3xl sm:text-5xl lg:text-6xl font-black leading-tight font-['Cairo',sans-serif] ${
                        isDarkBg ? 'text-white' : 'text-[#484848]'
                      }`}
                    >
                      {currentQuestion.content}
                    </h1>
                  </div>

                  {curtainHidden[currentQuestion.id] ? (
                    <div
                      onClick={() => toggleCurtain(currentQuestion.id)}
                      className="p-12 rounded-3xl border-2 border-dashed border-amber-400 bg-amber-50/80 text-center cursor-pointer hover:bg-amber-100/80 transition space-y-2"
                    >
                      <Eye className="w-10 h-10 text-amber-600 mx-auto" />
                      <p className="text-lg font-black text-amber-900">
                        الخيارات مخفية حالياً لإتاحة التفكير للطلاب
                      </p>
                      <span className="text-xs text-amber-700 font-bold">انقر هنا لكشف الخيارات الأربعة</span>
                    </div>
                  ) : (
                    <div
                      className={`grid ${
                        optionsGridMode === 'grid2x2' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                      } gap-5 sm:gap-7`}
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
                            className={`group relative rounded-2xl border-2 px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-4 transition cursor-pointer ${cardClasses} ${
                              isEliminated ? 'opacity-35 line-through grayscale' : ''
                            }`}
                          >
                            <div className="flex items-center gap-4 sm:gap-5 flex-1 min-w-0">
                              <span
                                className={`w-11 h-11 sm:w-13 sm:h-13 rounded-xl flex items-center justify-center font-black text-xl sm:text-2xl shrink-0 transition ${badgeClasses}`}
                              >
                                {letter}
                              </span>
                              <span className="text-xl sm:text-3xl font-black leading-snug break-words">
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
                    <div className="p-5 sm:p-6 rounded-3xl bg-emerald-50/95 border-2 border-emerald-400 text-emerald-950 space-y-2 shadow-md animate-in fade-in duration-150">
                      <div className="flex items-center gap-2.5 font-black text-base sm:text-lg text-emerald-800">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                        <span>
                          الإجابة النموذجية الصحيحة: {cleanOptionText(currentQuestion.correct_answer)}
                        </span>
                      </div>
                      {currentQuestion.explanation && (
                        <p className="text-sm sm:text-base font-bold text-slate-700 leading-relaxed pr-8">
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

            {/* Floating Text Annotation Box */}
            {textPromptPos && (
              <div
                style={{ left: textPromptPos.x, top: textPromptPos.y }}
                className="absolute z-30 bg-white border-2 border-amber-400 rounded-2xl p-2.5 shadow-2xl flex items-center gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={textPromptValue}
                  onChange={e => setTextPromptValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleConfirmTextAnnotation();
                    if (e.key === 'Escape') setTextPromptPos(null);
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
                  onClick={() => setTextPromptPos(null)}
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

            {/* Interactive Geometry Ruler Widget */}
            {showRuler && (
              <div
                style={{
                  left: rulerPos.x,
                  top: rulerPos.y,
                  transform: `rotate(${rulerPos.angle}deg)`
                }}
                className="absolute z-30 w-[440px] h-16 bg-amber-100/95 border-2 border-amber-500 rounded-xl shadow-xl flex flex-col justify-between px-3 py-1.5 select-none"
              >
                <div className="flex items-center justify-between border-b border-amber-300 pb-1">
                  <span className="text-[10px] font-black text-amber-900">
                    مسطرة القياس الهندسية ({rulerPos.angle}°)
                  </span>
                  <div className="flex items-center gap-1.5">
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

            {/* Quick Floating Calculator Widget */}
            {showCalculator && (
              <div className="absolute top-16 left-8 z-30 w-64 bg-slate-900 text-white border-2 border-slate-700 rounded-2xl p-4 shadow-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-400">
                    <CalculatorIcon className="w-4 h-4" />
                    <span>آلة حاسبة سريعة</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCalculator(false)}
                    className="text-slate-400 hover:text-white text-xs cursor-pointer"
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
      {/* 3. FLOATING POP-UP BOTTOM DOCK TOOLBAR (الأدوات الثابتة منبثقة من تحت)*/}
      {/* ===================================================================== */}
      <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-40 transition-all duration-300 pointer-events-auto">
        {isBottomToolbarCollapsed ? (
          /* Minimized floating pill */
          <button
            type="button"
            onClick={() => setIsBottomToolbarCollapsed(false)}
            className="bg-slate-900/95 backdrop-blur-md text-amber-400 border-2 border-amber-400/80 px-4 py-2 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-black hover:bg-slate-800 cursor-pointer transition animate-bounce"
            title="إظهار شريط أدوات الرسم والشرح الثابتة"
          >
            <PenTool className="w-4 h-4 text-amber-400" />
            <span>إظهار أدوات السبورة والشرح</span>
            <ChevronUp className="w-4 h-4" />
          </button>
        ) : (
          /* Full Popped-up Floating Toolbar */
          <div className="bg-slate-900/95 backdrop-blur-md border-2 border-slate-700/80 rounded-2xl sm:rounded-3xl shadow-2xl p-1.5 sm:p-2 flex items-center gap-1.5 sm:gap-2 max-w-[98vw] flex-wrap justify-center">
            {/* Collapse toggle button */}
            <button
              type="button"
              onClick={() => setIsBottomToolbarCollapsed(true)}
              className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer transition"
              title="طي شريط الأدوات مؤقتاً"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {/* 1. Primary Drawing Tools */}
            <div className="flex items-center gap-1 bg-slate-800/90 p-1 rounded-2xl border border-slate-700">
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
                    className={`px-2 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      isActive
                        ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                        : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                    title={item.label}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden xl:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 2. Color Swatches & Stroke Sizes */}
            <div className="flex items-center gap-2.5 bg-slate-800/90 px-2.5 py-1 rounded-2xl border border-slate-700">
              <div className="flex items-center gap-1">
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

              <div className="h-4 w-px bg-slate-700" />

              <div className="flex items-center gap-1">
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
            <div className="flex items-center gap-1 bg-slate-800/90 p-1 rounded-2xl border border-slate-700">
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
                className="px-2 py-1.5 rounded-xl text-rose-400 hover:bg-rose-500/20 disabled:opacity-30 text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="مسح جميع الرسومات على هذه الشريحة"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">مسح</span>
              </button>

              <div className="h-4 w-px bg-slate-700 mx-0.5" />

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

              <div className="h-4 w-px bg-slate-700 mx-0.5 hidden md:block" />

              {/* Zoom Controls */}
              <div className="hidden md:flex items-center gap-0.5">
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
    </div>
  );
};
