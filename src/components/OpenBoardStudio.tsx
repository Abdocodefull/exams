import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Question, Quiz } from '../types';
import { api } from '../services/api';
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
  XCircle,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  Minimize2,
  Download,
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
  ListFilter,
  ArrowRight,
  Play,
  Pause,
  FileText,
  X,
  Check,
  Ban
} from 'lucide-react';

interface OpenBoardStudioProps {
  quizzes: Quiz[];
  allQuestions: Question[];
  initialQuizId?: string | null;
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

function cleanOptionText(option: string): string {
  if (!option) return '';
  return option.replace(/^[أ-يA-Za-z0-9][\.\-\:\)]\s*/, '').trim();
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

// Custom 3D Ribbon Waves matching the exact uploaded reference image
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
  onClose
}) => {
  // Selected source: a quiz ID, or '__ALL_QUESTIONS__' or '__BLANK_BOARD__'
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    initialQuizId || (quizzes[0]?.id ?? '__ALL_QUESTIONS__')
  );
  const [boardQuestions, setBoardQuestions] = useState<Question[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [loadingBoard, setLoadingBoard] = useState<boolean>(false);

  // Current Slide / Question index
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

  // OpenBoard Tool States
  const [activeTool, setActiveTool] = useState<ToolType>('pointer');
  const [strokeColor, setStrokeColor] = useState<string>('#e11d48');
  const [strokeSize, setStrokeSize] = useState<number>(4);
  const [boardBg, setBoardBg] = useState<BoardBackground>('qudrat');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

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

  // Drawing History per slide key (`q.id` or `scratchpad-${q.id}`)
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

  // Load questions whenever selectedSourceId changes
  useEffect(() => {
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
          setTimeout(() => setLoadingBoard(false), 220);
        }
      }
    };
    loadSource();
    return () => {
      isMounted = false;
    };
  }, [selectedSourceId, quizzes, allQuestions]);

  // Timer interval
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const currentQuestion: Question | null = boardQuestions[currentIndex] || null;
  const slideKey = useMemo(() => {
    if (selectedSourceId === '__BLANK_BOARD__') return 'blank_board_main';
    const baseId = currentQuestion?.id || `slide_${currentIndex}`;
    return isScratchpadMode ? `scratch_${baseId}` : baseId;
  }, [selectedSourceId, currentQuestion, currentIndex, isScratchpadMode]);

  const currentElements = useMemo(
    () => drawingsBySlide[slideKey] || [],
    [drawingsBySlide, slideKey]
  );

  // Find sibling questions sharing the exact same passage so the teacher can jump between them
  const siblingPassageQuestions = useMemo(() => {
    if (!currentQuestion?.passage || !currentQuestion.passage.trim()) return [];
    const normalizedPassage = currentQuestion.passage.trim();
    return boardQuestions
      .map((q, idx) => ({ q, idx }))
      .filter(item => item.q.passage && item.q.passage.trim() === normalizedPassage);
  }, [boardQuestions, currentQuestion]);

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
  }, [renderCanvas, currentIndex, isScratchpadMode, passageSplitRatio]);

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
      setCurrentElement(prev =>
        prev ? { ...prev, points: [prev.points[0], pt] } : null
      );
    }
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (activeTool === 'laser') {
      setTimeout(() => setLaserTrail([]), 350);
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

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      boardContainerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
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

  // Board background classes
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
      className="fixed inset-0 z-50 bg-slate-900 flex flex-col select-none overflow-hidden font-['Cairo',sans-serif]"
    >
      {/* ===================================================================== */}
      {/* TOP CONTROL BAR (OpenBoard Header: Quiz Selector, Navigation, Timer) */}
      {/* ===================================================================== */}
      <header className="bg-slate-900 text-white border-b border-slate-800 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3 flex-wrap z-30 shadow-md">
        {/* Right Zone: Exit + Brand + Source Selector */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white px-3 py-2 rounded-xl text-xs font-black transition cursor-pointer border border-slate-700"
            title="العودة إلى لوحة التحكم"
          >
            <ArrowRight className="w-4 h-4" />
            <span>لوحة التحكم</span>
          </button>

          <div className="h-6 w-px bg-slate-700 hidden sm:block" />

          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-xs">
              <Layout className="w-4 h-4" />
            </div>
            <div className="hidden md:block">
              <span className="text-xs font-black text-amber-400 block leading-none">
                OpenBoard Studio
              </span>
              <span className="text-[10px] text-slate-400">
                السبورة التفاعلية الذكية للشرح
              </span>
            </div>
          </div>

          {/* Quiz / Source Selector Dropdown */}
          <select
            value={selectedSourceId}
            onChange={e => setSelectedSourceId(e.target.value)}
            className="bg-slate-800 text-white border border-slate-700 hover:border-amber-400 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-amber-400 transition cursor-pointer max-w-[230px] sm:max-w-[300px] truncate"
          >
            <optgroup label="الاختبارات المتاحة">
              {quizzes.map(qz => (
                <option key={qz.id} value={qz.id}>
                  📘 {qz.title} ({qz.questionIds.length} سؤال)
                </option>
              ))}
            </optgroup>
            <optgroup label="أوضاع إضافية">
              <option value="__ALL_QUESTIONS__">
                📚 جميع أسئلة بنك الأسئلة ({allQuestions.length} سؤال)
              </option>
              <option value="__BLANK_BOARD__">
                🎨 سبورة حرة فارغة للشرح الحر
              </option>
            </optgroup>
          </select>
        </div>

        {/* Center Zone: Question Slide Navigation & Reveal Controls */}
        {selectedSourceId !== '__BLANK_BOARD__' && boardQuestions.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsScratchpadMode(false);
                setCurrentIndex(prev => Math.max(0, prev - 1));
              }}
              disabled={currentIndex === 0}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border border-slate-700 transition"
            >
              <ChevronRight className="w-4 h-4" />
              <span className="hidden sm:inline">السابق</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQuestionDrawer(prev => !prev)}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-400 rounded-xl text-xs font-black border border-slate-700 flex items-center gap-2 cursor-pointer transition tabular-nums"
              title="فتح فهرس جميع أسئلة الاختبار"
            >
              <ListFilter className="w-3.5 h-3.5" />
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
              className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition shadow-xs"
            >
              <span className="hidden sm:inline">التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>

            {currentQuestion && (
              <>
                <div className="h-5 w-px bg-slate-700 mx-1 hidden lg:block" />

                {/* Reveal Correct Answer Button */}
                <button
                  type="button"
                  onClick={() => toggleRevealAnswer(currentQuestion.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition border ${
                    revealedAnswers[currentQuestion.id]
                      ? 'bg-emerald-500 text-white border-emerald-400 shadow-sm'
                      : 'bg-slate-800 hover:bg-slate-700 text-emerald-400 border-slate-700'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {revealedAnswers[currentQuestion.id] ? 'إخفاء الحل' : 'إظهار الحل والشرح'}
                  </span>
                </button>

                {/* Hide/Show Options Curtain */}
                <button
                  type="button"
                  onClick={() => toggleCurtain(currentQuestion.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition border ${
                    curtainHidden[currentQuestion.id]
                      ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                  title="إخفاء الخيارات مؤقتاً ليحاول الطلاب التفكير قبل كشفها"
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

                {/* Extra Blank Scratchpad for Current Question */}
                <button
                  type="button"
                  onClick={() => setIsScratchpadMode(prev => !prev)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition border ${
                    isScratchpadMode
                      ? 'bg-sky-500 text-white border-sky-400 font-black'
                      : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
                  }`}
                  title="فتح مسودة بيضاء إضافية خاصة بهذا السؤال"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">
                    {isScratchpadMode ? 'العودة للسؤال' : 'مسودة حل فارغة'}
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Left Zone: Live Timer, Background Theme, Fullscreen */}
        <div className="flex items-center gap-2">
          {/* Live Timer */}
          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1 text-xs">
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
                boardBg === 'qudrat' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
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

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 cursor-pointer transition"
            title="ملء الشاشة"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* QUESTION INDEX DRAWER (Slide-down quick jumper)                       */}
      {/* ===================================================================== */}
      {showQuestionDrawer && boardQuestions.length > 0 && (
        <div className="bg-slate-800/95 border-b border-slate-700 px-6 py-4 z-30 shadow-xl animate-in fade-in duration-150">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-black text-amber-400">
              فهرس أسئلة الاختبار السريع ({boardQuestions.length} سؤال):
            </span>
            <button
              type="button"
              onClick={() => setShowQuestionDrawer(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              إغلاق ✕
            </button>
          </div>
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
            {boardQuestions.map((q, idx) => {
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
                      : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <span className="tabular-nums">{idx + 1}.</span>
                  <span className="max-w-[140px] truncate">{q.title || q.content}</span>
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

      {/* ===================================================================== */}
      {/* MAIN OPENBOARD STAGE (SLIDE + OVERLAY DRAWING CANVAS)                 */}
      {/* ===================================================================== */}
      <div className="flex-1 relative overflow-hidden flex items-center justify-center p-2 sm:p-4 lg:p-6 bg-slate-950">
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

            {/* =============================================================== */}
            {/* SLIDE HEADER: Exact Brand Lockup on Top-Right ("قدراتك")        */}
            {/* =============================================================== */}
            <div className="relative z-10 px-6 sm:px-10 pt-5 pb-2 flex items-center justify-between">
              {/* Top-Right Brand Mark matching reference image */}
              <div className="flex items-center gap-3">
                <QudratLogoEmblem size={48} />
                <span
                  className={`text-2xl sm:text-4xl font-black tracking-tight font-['Cairo',sans-serif] ${
                    isDarkBg ? 'text-white' : 'text-[#525252]'
                  }`}
                >
                  قدراتك
                </span>
              </div>

              {/* Left side of slide header: Layout Controls & Passage Controls */}
              <div className="flex items-center gap-2 flex-wrap">
                {hasPassage && !isScratchpadMode && (
                  <div className="flex items-center gap-1.5 bg-black/5 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-black/10 text-xs font-bold">
                    <Columns className="w-3.5 h-3.5 text-amber-600" />
                    <span className={isDarkBg ? 'text-slate-300' : 'text-slate-600'}>
                      توزيع القطعة والسؤال:
                    </span>
                    <button
                      type="button"
                      onClick={() => setPassageSplitRatio('50-50')}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        passageSplitRatio === '50-50'
                          ? 'bg-amber-500 text-white'
                          : 'hover:bg-black/10'
                      }`}
                    >
                      50 / 50
                    </button>
                    <button
                      type="button"
                      onClick={() => setPassageSplitRatio('55-45')}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        passageSplitRatio === '55-45'
                          ? 'bg-amber-500 text-white'
                          : 'hover:bg-black/10'
                      }`}
                    >
                      توسيع القطعة
                    </button>
                    <button
                      type="button"
                      onClick={() => setPassageSplitRatio('45-55')}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        passageSplitRatio === '45-55'
                          ? 'bg-amber-500 text-white'
                          : 'hover:bg-black/10'
                      }`}
                    >
                      توسيع السؤال
                    </button>
                  </div>
                )}

                {!isScratchpadMode && currentQuestion && (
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

            {/* =============================================================== */}
            {/* SLIDE BODY CONTENT                                              */}
            {/* =============================================================== */}
            <div className="relative z-10 flex-1 overflow-y-auto px-6 sm:px-12 lg:px-16 py-4 flex flex-col justify-center">
              {selectedSourceId === '__BLANK_BOARD__' || isScratchpadMode ? (
                /* Blank Scratchpad View */
                <div className="w-full h-full flex flex-col justify-between pointer-events-none">
                  <div className="flex items-center justify-between opacity-60">
                    <span className="text-sm font-bold text-amber-600">
                      {currentQuestion
                        ? `مسودة حل إضافية — سؤال ${currentIndex + 1}: ${currentQuestion.content}`
                        : 'سبورة شرح حرة — استخدم أدوات القلم والأشكال في الأسفل للكتابة'}
                    </span>
                  </div>
                </div>
              ) : !currentQuestion ? (
                <div className="text-center py-20">
                  <p className="text-lg font-bold text-slate-500">
                    لا توجد أسئلة في هذا الاختبار لعرضها على السبورة.
                  </p>
                </div>
              ) : hasPassage ? (
                /* ============================================================= */
                /* SPLIT SCREEN FOR READING COMPREHENSION:                       */
                /* RIGHT PANE (اليمين) = PASSAGE | LEFT PANE (الشمال) = QUESTION */
                /* ============================================================= */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch h-full max-h-[calc(100vh-220px)]">
                  {/* RIGHT COLUMN (اليمين): النص القرائي / القطعة + أزرار أسئلة القطعة */}
                  <div
                    className={`${
                      passageSplitRatio === '55-45'
                        ? 'lg:col-span-7'
                        : passageSplitRatio === '45-55'
                        ? 'lg:col-span-5'
                        : 'lg:col-span-6'
                    } flex flex-col rounded-3xl border-2 ${
                      isDarkBg
                        ? 'bg-slate-800/80 border-slate-700'
                        : 'bg-white/90 border-[#e2dcd3] shadow-md'
                    } overflow-hidden`}
                  >
                    {/* Passage Header Bar */}
                    <div
                      className={`px-5 py-3.5 border-b flex items-center justify-between gap-2 flex-wrap ${
                        isDarkBg
                          ? 'bg-slate-800 border-slate-700'
                          : 'bg-[#fdf8f0] border-[#ebe4da]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-[#f59e0b]" />
                        <h3
                          className={`font-black text-base sm:text-lg ${
                            isDarkBg ? 'text-white' : 'text-[#3d3d3d]'
                          }`}
                        >
                          {currentQuestion.passage_title || 'النص القرائي (قطعة الاستيعاب)'}
                        </h3>
                        {currentQuestion.passage_category && (
                          <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-lg">
                            {currentQuestion.passage_category}
                          </span>
                        )}
                      </div>

                      {/* Font size adjusters for Passage */}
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

                    {/* Sibling Questions Tabs for this Passage */}
                    {siblingPassageQuestions.length > 1 && (
                      <div
                        className={`px-5 py-2 border-b flex items-center gap-2 overflow-x-auto ${
                          isDarkBg
                            ? 'bg-slate-900/50 border-slate-700'
                            : 'bg-amber-50/60 border-[#ebe4da]'
                        }`}
                      >
                        <span className="text-[11px] font-bold text-amber-800 shrink-0">
                          أسئلة هذه القطعة ({siblingPassageQuestions.length}):
                        </span>
                        {siblingPassageQuestions.map((item, sIdx) => (
                          <button
                            key={item.q.id}
                            type="button"
                            onClick={() => setCurrentIndex(item.idx)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-black transition cursor-pointer shrink-0 ${
                              item.idx === currentIndex
                                ? 'bg-[#f59e0b] text-white shadow-2xs'
                                : 'bg-white text-slate-700 hover:bg-amber-100 border border-amber-200'
                            }`}
                          >
                            سؤال القطعة {sIdx + 1}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Scrollable Passage Body */}
                    <div
                      style={{ fontSize: `${passageFontSize}px` }}
                      className={`flex-1 p-5 sm:p-6 overflow-y-auto leading-loose font-medium space-y-4 select-text ${
                        isDarkBg ? 'text-slate-200' : 'text-[#3b3b3b]'
                      }`}
                    >
                      {currentQuestion.passage
                        ?.split('\n')
                        .filter(p => p.trim() !== '')
                        .map((para, pIdx) => (
                          <p key={pIdx} className="leading-[2] text-justify">
                            {para}
                          </p>
                        ))}
                    </div>
                  </div>

                  {/* LEFT COLUMN (الشمال): السؤال والخيارات المنظمة والشرح */}
                  <div
                    className={`${
                      passageSplitRatio === '55-45'
                        ? 'lg:col-span-5'
                        : passageSplitRatio === '45-55'
                        ? 'lg:col-span-7'
                        : 'lg:col-span-6'
                    } flex flex-col justify-center space-y-6 overflow-y-auto pr-1`}
                  >
                    {/* Orange Kicker & Question Stem */}
                    <div className="text-right space-y-2">
                      <span className="text-sm sm:text-base font-extrabold text-[#f59e0b] block">
                        {getCategoryKicker(currentQuestion.question_type)}
                      </span>
                      <h2
                        className={`text-2xl sm:text-3xl lg:text-4xl font-black leading-snug ${
                          isDarkBg ? 'text-white' : 'text-[#444444]'
                        }`}
                      >
                        {currentQuestion.content}
                      </h2>
                    </div>

                    {/* Options Grid or Curtain */}
                    {curtainHidden[currentQuestion.id] ? (
                      <div
                        onClick={() => toggleCurtain(currentQuestion.id)}
                        className="p-10 rounded-3xl border-2 border-dashed border-amber-400 bg-amber-50/70 text-center cursor-pointer hover:bg-amber-100/70 transition space-y-2"
                      >
                        <Eye className="w-8 h-8 text-amber-600 mx-auto" />
                        <p className="text-base font-black text-amber-900">
                          الخيارات مخفية حالياً لتنشيط التفكير الذهني للطلاب
                        </p>
                        <span className="text-xs text-amber-700 font-bold">
                          اضغط هنا لكشف الخيارات الأربعة
                        </span>
                      </div>
                    ) : (
                      <div
                        className={`grid ${
                          optionsGridMode === 'grid2x2'
                            ? 'grid-cols-1 sm:grid-cols-2'
                            : 'grid-cols-1'
                        } gap-4`}
                      >
                        {currentQuestion.options.map((rawOption, optIdx) => {
                          const optionLetters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                          const letter = optionLetters[optIdx] || `${optIdx + 1}`;
                          const cleanText = cleanOptionText(rawOption);

                          const isEliminated = (
                            eliminatedOptions[currentQuestion.id] || []
                          ).includes(optIdx);
                          const isSelected = selectedOptions[currentQuestion.id] === rawOption;
                          const isRevealed = Boolean(revealedAnswers[currentQuestion.id]);
                          const isCorrect =
                            rawOption.trim() === (currentQuestion.correct_answer || '').trim() ||
                            cleanText === cleanOptionText(currentQuestion.correct_answer || '');

                          let cardClasses = isDarkBg
                            ? 'bg-slate-800 border-slate-700 text-slate-100 hover:border-amber-400'
                            : 'bg-[#f2f2f2] border-[#dadada] text-[#484848] hover:border-amber-400';
                          let badgeClasses = isDarkBg
                            ? 'bg-slate-700 text-slate-200'
                            : 'bg-[#cccccc] text-[#555555]';

                          if (isRevealed && isCorrect) {
                            cardClasses =
                              'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/30 shadow-md';
                            badgeClasses = 'bg-emerald-600 text-white';
                          } else if (isSelected) {
                            cardClasses =
                              'bg-amber-50 border-amber-500 text-slate-950 ring-2 ring-amber-400/30';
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
                              className={`group relative rounded-2xl border-2 px-4 py-3.5 flex items-center justify-between gap-3 transition-all cursor-pointer ${cardClasses} ${
                                isEliminated ? 'opacity-40 line-through grayscale' : ''
                              }`}
                            >
                              {/* Right Side: Gray Square Letter Badge + Option Text */}
                              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                                <span
                                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center font-black text-lg sm:text-xl shrink-0 transition ${badgeClasses}`}
                                >
                                  {letter}
                                </span>
                                <span className="text-lg sm:text-xl font-black leading-snug break-words">
                                  {cleanText}
                                </span>
                              </div>

                              {/* Eliminate Option Quick Button */}
                              <button
                                type="button"
                                onClick={e => toggleEliminateOption(currentQuestion.id, optIdx, e)}
                                className={`opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                  isEliminated
                                    ? 'opacity-100 bg-rose-100 text-rose-700'
                                    : 'bg-black/5 hover:bg-rose-100 text-slate-500 hover:text-rose-700'
                                }`}
                                title={isEliminated ? 'إلغاء الاستبعاد' : 'استبعاد هذا الخيار ✕'}
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Explanation Box when Revealed */}
                    {revealedAnswers[currentQuestion.id] && (
                      <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/95 border-2 border-emerald-400 text-emerald-950 space-y-1.5 shadow-sm animate-in fade-in duration-150">
                        <div className="flex items-center gap-2 font-black text-sm sm:text-base text-emerald-800">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <span>
                            الإجابة الصحيحة: {cleanOptionText(currentQuestion.correct_answer)}
                          </span>
                        </div>
                        {currentQuestion.explanation && (
                          <p className="text-xs sm:text-sm font-bold text-slate-700 leading-relaxed pr-7">
                            {currentQuestion.explanation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* ============================================================= */
                /* STANDARD QUESTION LAYOUT (Exact match to uploaded image!)     */
                /* ============================================================= */
                <div className="w-full max-w-5xl mx-auto my-auto space-y-10 py-4">
                  {/* Top-Right Orange Kicker & Huge Bold Question Stem */}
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

                  {/* 2x2 Organized Options Grid matching reference image */}
                  {curtainHidden[currentQuestion.id] ? (
                    <div
                      onClick={() => toggleCurtain(currentQuestion.id)}
                      className="p-12 rounded-3xl border-2 border-dashed border-amber-400 bg-amber-50/80 text-center cursor-pointer hover:bg-amber-100/80 transition space-y-2"
                    >
                      <Eye className="w-10 h-10 text-amber-600 mx-auto" />
                      <p className="text-lg font-black text-amber-900">
                        الخيارات مخفية حالياً لإتاحة التفكير للطلاب
                      </p>
                      <span className="text-xs text-amber-700 font-bold">
                        انقر هنا لكشف الخيارات الأربعة
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`grid ${
                        optionsGridMode === 'grid2x2'
                          ? 'grid-cols-1 md:grid-cols-2'
                          : 'grid-cols-1'
                      } gap-5 sm:gap-7`}
                    >
                      {currentQuestion.options.map((rawOption, optIdx) => {
                        const optionLetters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                        const letter = optionLetters[optIdx] || `${optIdx + 1}`;
                        const cleanText = cleanOptionText(rawOption);

                        const isEliminated = (
                          eliminatedOptions[currentQuestion.id] || []
                        ).includes(optIdx);
                        const isSelected = selectedOptions[currentQuestion.id] === rawOption;
                        const isRevealed = Boolean(revealedAnswers[currentQuestion.id]);
                        const isCorrect =
                          rawOption.trim() === (currentQuestion.correct_answer || '').trim() ||
                          cleanText === cleanOptionText(currentQuestion.correct_answer || '');

                        let cardClasses = isDarkBg
                          ? 'bg-slate-800/90 border-slate-700 text-slate-100 hover:border-amber-400'
                          : 'bg-[#f2f2f2] border-[#dcdcdc] text-[#4b4b4b] hover:border-amber-400 shadow-2xs';
                        let badgeClasses = isDarkBg
                          ? 'bg-slate-700 text-slate-200'
                          : 'bg-[#cccccc] text-[#555555]';

                        if (isRevealed && isCorrect) {
                          cardClasses =
                            'bg-emerald-50 border-emerald-500 text-emerald-950 ring-4 ring-emerald-500/20 shadow-lg';
                          badgeClasses = 'bg-emerald-600 text-white';
                        } else if (isSelected) {
                          cardClasses =
                            'bg-amber-50 border-amber-500 text-slate-950 ring-2 ring-amber-400/30 shadow-md';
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
                            className={`group relative rounded-2xl border-2 px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-4 transition-all cursor-pointer ${cardClasses} ${
                              isEliminated ? 'opacity-35 line-through grayscale' : ''
                            }`}
                          >
                            {/* Right side: Gray Square Badge + Bold Option Text */}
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

                            {/* Eliminate Option button on hover */}
                            <button
                              type="button"
                              onClick={e => toggleEliminateOption(currentQuestion.id, optIdx, e)}
                              className={`opacity-0 group-hover:opacity-100 p-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                                isEliminated
                                  ? 'opacity-100 bg-rose-100 text-rose-700'
                                  : 'bg-black/5 hover:bg-rose-100 text-slate-500 hover:text-rose-700'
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
            {/* INTERACTIVE DRAWING CANVAS LAYER                                */}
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

            {/* Floating Text Input Prompt when Text Tool is clicked */}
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
                  background: `radial-gradient(circle 150px at ${mousePos.x}px ${mousePos.y}px, transparent 0%, rgba(2,6,23,0.82) 100%)`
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
                      <div
                        className={`w-0.5 bg-amber-900 ${i % 5 === 0 ? 'h-3' : 'h-1.5'}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Floating Quick Calculator Widget */}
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
      {/* BOTTOM OPENBOARD DOCK TOOLBAR (All Drawing & Presentation Tools)      */}
      {/* ===================================================================== */}
      <footer className="bg-slate-900 border-t border-slate-800 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3 flex-wrap z-30 shadow-2xl">
        {/* 1. Primary Drawing Tools */}
        <div className="flex items-center gap-1 bg-slate-800/90 p-1 rounded-2xl border border-slate-700 flex-wrap">
          {[
            { id: 'pointer', label: 'تفاعل ومؤشر', icon: MousePointer },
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
                className={`px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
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

        {/* 2. Colors & Stroke Widths */}
        <div className="flex items-center gap-3 bg-slate-800/90 px-3 py-1.5 rounded-2xl border border-slate-700">
          {/* Color Swatches */}
          <div className="flex items-center gap-1.5">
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
                className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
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
              className="w-6 h-6 rounded-lg cursor-pointer bg-transparent border-0"
              title="اختيار لون مخصص"
            />
          </div>

          <div className="h-5 w-px bg-slate-700" />

          {/* Stroke Sizes */}
          <div className="flex items-center gap-1">
            {[2, 4, 8, 14].map(sz => (
              <button
                key={sz}
                type="button"
                onClick={() => setStrokeSize(sz)}
                className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition ${
                  strokeSize === sz
                    ? 'bg-amber-400/20 border border-amber-400'
                    : 'hover:bg-slate-700'
                }`}
                title={`سُمك الخط ${sz}px`}
              >
                <span
                  style={{
                    width: Math.min(16, sz + 3),
                    height: Math.min(16, sz + 3),
                    backgroundColor: strokeColor
                  }}
                  className="rounded-full block"
                />
              </button>
            ))}
          </div>
        </div>

        {/* 3. Board Actions: Undo, Redo, Clear, Widgets, Zoom */}
        <div className="flex items-center gap-1.5 bg-slate-800/90 p-1 rounded-2xl border border-slate-700">
          <button
            type="button"
            onClick={handleUndo}
            disabled={currentElements.length === 0}
            className="p-2 rounded-xl text-slate-300 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
            title="تراجع (Undo)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={(redoBySlide[slideKey] || []).length === 0}
            className="p-2 rounded-xl text-slate-300 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
            title="إعادة (Redo)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleClearSlide}
            disabled={currentElements.length === 0}
            className="px-2.5 py-2 rounded-xl text-rose-400 hover:bg-rose-500/20 disabled:opacity-30 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="مسح جميع الرسومات على هذه الشريحة"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">مسح السبورة</span>
          </button>

          <div className="h-5 w-px bg-slate-700 mx-0.5" />

          {/* Smart Widgets: Ruler, Calculator, Spotlight */}
          <button
            type="button"
            onClick={() => setShowRuler(prev => !prev)}
            className={`p-2 rounded-xl cursor-pointer transition ${
              showRuler ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
            }`}
            title="المسطرة الهندسية"
          >
            <RulerIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowCalculator(prev => !prev)}
            className={`p-2 rounded-xl cursor-pointer transition ${
              showCalculator ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
            }`}
            title="الآلة الحاسبة"
          >
            <CalculatorIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSpotlightActive(prev => !prev)}
            className={`p-2 rounded-xl cursor-pointer transition ${
              spotlightActive ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
            }`}
            title="تركيز الإضاءة (Spotlight)"
          >
            <Sun className="w-4 h-4" />
          </button>

          <div className="h-5 w-px bg-slate-700 mx-0.5 hidden md:block" />

          {/* Zoom Controls */}
          <div className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoomLevel(z => Math.max(75, z - 10))}
              className="p-1.5 text-slate-300 hover:bg-slate-700 rounded-lg cursor-pointer"
              title="تصغير"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(100)}
              className="text-[11px] font-mono text-slate-300 px-1.5 cursor-pointer tabular-nums"
              title="إعادة الضبط 100%"
            >
              {zoomLevel}%
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(z => Math.min(135, z + 10))}
              className="p-1.5 text-slate-300 hover:bg-slate-700 rounded-lg cursor-pointer"
              title="تكبير"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
