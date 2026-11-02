import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import rough from 'roughjs';
import { Question, Quiz } from '../types';
import { 
  api, 
  cleanOptionText, 
  isAnswerCorrect, 
  resolveCorrectAnswerDisplay 
} from '../services/api';
import { QudratLogoEmblem } from './BrandLogo';
import {
  PptxDeck,
  PptxSlide,
  BUILTIN_PPTX_DECKS,
  parsePptxFile,
  createDeckFromImages
} from '../utils/pptxEngine';
import {
  Hand,
  MousePointer,
  Square,
  Circle as CircleIcon,
  Diamond,
  MoveUpRight,
  Minus,
  PenTool,
  Highlighter,
  Type,
  StickyNote as StickyIcon,
  Eraser,
  Sparkles,
  Undo2,
  Redo2,
  Trash2,
  Download,
  BookOpen,
  Presentation,
  Sliders,
  Maximize2,
  Minimize2,
  ChevronRight,
  ChevronLeft,
  Plus,
  X,
  Check,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Eye,
  EyeOff,
  Upload,
  Image as ImageIcon,
  Sun,
  Moon,
  Lock,
  Unlock,
  Palette,
  FileText,
  HelpCircle,
  Copy,
  GripVertical
} from 'lucide-react';

interface OpenBoardStudioProps {
  quizzes: Quiz[];
  allQuestions: Question[];
  initialQuizId?: string | null;
  onClose: () => void;
}

export type ExcaliTool =
  | 'selection'
  | 'hand'
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'pen'
  | 'highlighter'
  | 'text'
  | 'sticky'
  | 'eraser'
  | 'laser';

export type RoughSloppiness = 'architect' | 'artist' | 'cartoonist';
export type FillStyle = 'none' | 'hachure' | 'cross-hatch' | 'solid';

export interface ExcaliPoint {
  x: number;
  y: number;
}

export interface ExcaliElement {
  id: string;
  type: ExcaliTool;
  x: number;
  y: number;
  width?: number;
  height?: number;
  points?: ExcaliPoint[];
  strokeColor: string;
  fillColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  roughness: number; // 0 for architect, 1.3 for artist, 2.6 for cartoonist
  opacity: number;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  seed: number;
  text?: string;
  fontSize?: number;
  noteColor?: string; // For sticky notes
  rotation?: number;
}

// Iconic Excalidraw Color Palette
const EXCALI_STROKE_COLORS = [
  { color: '#1e1e1e', label: 'أسود' },
  { color: '#e03131', label: 'أحمر' },
  { color: '#2f9e44', label: 'أخضر' },
  { color: '#1971c2', label: 'أزرق' },
  { color: '#f08c00', label: 'برتقالي' },
  { color: '#9c36b5', label: 'بنفسجي' },
  { color: '#099268', label: 'تركواز' },
  { color: '#868e96', label: 'رمادي' },
  { color: '#ffffff', label: 'أبيض' }
];

const EXCALI_FILL_COLORS = [
  { color: 'transparent', label: 'شفاف' },
  { color: '#ffe3e3', label: 'وردي فاتح' },
  { color: '#d3f9d8', label: 'أخضر فاتح' },
  { color: '#d0ebff', label: 'أزرق فاتح' },
  { color: '#fff3bf', label: 'أصفر فاتح' },
  { color: '#f3d9fa', label: 'بنفسجي فاتح' },
  { color: '#ffe8cc', label: 'برتقالي فاتح' }
];

const STICKY_NOTE_COLORS = [
  { bg: '#fef08a', border: '#facc15', label: 'أصفر كلاسيكي' },
  { bg: '#fbcfe8', border: '#f472b6', label: 'وردي' },
  { bg: '#bae6fd', border: '#38bdf8', label: 'أزرق سماوي' },
  { bg: '#bbf7d0', border: '#4ade80', label: 'أخضر نعناعي' },
  { bg: '#e9d5ff', border: '#c084fc', label: 'لافندر' }
];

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

export const OpenBoardStudio: React.FC<OpenBoardStudioProps> = ({
  quizzes,
  allQuestions,
  initialQuizId,
  onClose
}) => {
  // =========================================================================
  // WINDOW & VIEWPORT STATE
  // =========================================================================
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isCardFullscreen, setIsCardFullscreen] = useState<boolean>(false); // Fullscreen for question/slide card
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [showProperties, setShowProperties] = useState<boolean>(false); // Collapsed by default ("السبورة تظهر مقفولة بس الأدوات ظاهرة")
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const boardWindowRef = useRef<HTMLDivElement>(null);

  // =========================================================================
  // BOARD MODES & CONTENT (Default to 'quiz' so tests open instantly!)
  // =========================================================================
  const [boardMode, setBoardMode] = useState<'quiz' | 'pptx' | 'whiteboard'>('quiz');
  const [selectedQuizId, setSelectedQuizId] = useState<string>(() => {
    if (initialQuizId && quizzes.some(q => q.id === initialQuizId)) return initialQuizId;
    return quizzes[0]?.id || '__ALL__';
  });

  // Automatically switch to Quiz mode and load the target quiz whenever initialQuizId is passed
  useEffect(() => {
    if (initialQuizId) {
      setBoardMode('quiz');
      setSelectedQuizId(initialQuizId);
      setCurrentSlideIndex(0);
      setPan({ x: 0, y: 0 });
      setZoom(1);
    }
  }, [initialQuizId]);

  const [pptxDecks, setPptxDecks] = useState<PptxDeck[]>(BUILTIN_PPTX_DECKS);
  const [selectedDeckId, setSelectedDeckId] = useState<string>(BUILTIN_PPTX_DECKS[0]?.id || '');
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [passageSplitRatio, setPassageSplitRatio] = useState<'50-50' | '60-40'>('50-50');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Derive Quiz Questions
  const currentQuizQuestions = useMemo(() => {
    if (selectedQuizId === '__ALL__') return allQuestions;
    const qz = quizzes.find(q => q.id === selectedQuizId);
    if (!qz) return allQuestions;
    const inlineQ = (qz as any).inlineQuestions;
    if (Array.isArray(inlineQ) && inlineQ.length > 0) return inlineQ;
    return allQuestions.filter(q => qz.questionIds?.includes(q.id));
  }, [selectedQuizId, quizzes, allQuestions]);

  const currentQuestion = currentQuizQuestions[currentSlideIndex] || null;

  // Derive PPTX Deck & Slide
  const currentDeck = useMemo(() => {
    return pptxDecks.find(d => d.id === selectedDeckId) || pptxDecks[0];
  }, [pptxDecks, selectedDeckId]);

  const currentPptxSlide = currentDeck?.slides[currentSlideIndex] || null;

  // Total items in current mode
  const totalSlides = useMemo(() => {
    if (boardMode === 'pptx') return currentDeck?.slides.length || 1;
    if (boardMode === 'quiz') return currentQuizQuestions.length || 1;
    return 1;
  }, [boardMode, currentDeck, currentQuizQuestions]);

  // Unique key for slide-specific drawing isolation
  const currentSlideKey = useMemo(() => {
    if (boardMode === 'pptx') return `pptx-${selectedDeckId}-${currentPptxSlide?.id || currentSlideIndex}`;
    if (boardMode === 'quiz') return `quiz-${selectedQuizId}-${currentQuestion?.id || currentSlideIndex}`;
    return 'whiteboard-freeform';
  }, [boardMode, selectedDeckId, currentPptxSlide, selectedQuizId, currentQuestion, currentSlideIndex]);

  // =========================================================================
  // EXCALIDRAW CANVAS STATE & NAVIGATION (Pan & Zoom)
  // =========================================================================
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [activeTool, setActiveTool] = useState<ExcaliTool>('pen');
  const [isToolLocked, setIsToolLocked] = useState<boolean>(false);

  // Excalidraw styling properties
  const [strokeColor, setStrokeColor] = useState<string>('#1e1e1e');
  const [fillColor, setFillColor] = useState<string>('transparent');
  const [fillStyle, setFillStyle] = useState<FillStyle>('hachure');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [sloppiness, setSloppiness] = useState<RoughSloppiness>('artist');
  const [opacity, setOpacity] = useState<number>(1);
  const [strokeStyle, setStrokeStyle] = useState<'solid' | 'dashed' | 'dotted'>('solid');

  // Drawing elements per slide key
  const [elementsBySlide, setElementsBySlide] = useState<Record<string, ExcaliElement[]>>({});
  const [undoBySlide, setUndoBySlide] = useState<Record<string, ExcaliElement[][]>>({});
  const [redoBySlide, setRedoBySlide] = useState<Record<string, ExcaliElement[][]>>({});
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Pan & Zoom
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isSpacePressedRef = useRef<boolean>(false);

  // Current drawing interaction
  const [currentDrawingElement, setCurrentDrawingElement] = useState<ExcaliElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const drawingStartRef = useRef<ExcaliPoint>({ x: 0, y: 0 });

  // Continuous sweep eraser tracking
  const prevEraserPtRef = useRef<ExcaliPoint | null>(null);
  const erasedInCurrentGestureRef = useRef<ExcaliElement[]>([]);
  const erasedIdsInCurrentGestureRef = useRef<Set<string>>(new Set());
  const preEraseSnapshotRef = useRef<ExcaliElement[]>([]);
  const [eraserCursorPos, setEraserCursorPos] = useState<ExcaliPoint | null>(null);

  // Laser Pointer Trail
  const [laserTrail, setLaserTrail] = useState<ExcaliPoint[]>([]);

  // Text inline input editor
  const [textInputState, setTextInputState] = useState<{
    id?: string;
    x: number;
    y: number;
    text: string;
    isSticky?: boolean;
    noteColor?: string;
  } | null>(null);

  // Map sloppiness to roughjs roughness number
  const roughnessValue = useMemo(() => {
    switch (sloppiness) {
      case 'architect':
        return 0;
      case 'cartoonist':
        return 2.6;
      case 'artist':
      default:
        return 1.3;
    }
  }, [sloppiness]);

  // Current elements for this slide
  const currentElements = elementsBySlide[currentSlideKey] || [];

  // =========================================================================
  // FULLSCREEN TOGGLE
  // =========================================================================
  const toggleFullscreen = useCallback(() => {
    if (!boardWindowRef.current) return;
    if (!document.fullscreenElement) {
      boardWindowRef.current
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => setIsFullscreen(prev => !prev));
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => setIsFullscreen(false));
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Fullscreen toggle for Question/Slide Card
  // In question fullscreen mode, default base position is at the bottom
  const toggleCardFullscreen = useCallback(() => {
    setIsCardFullscreen(prev => {
      const next = !prev;
      if (next) {
        setPan({ x: 0, y: 0 });
        setZoom(1);
      }
      // Revert floating toolbar to the current mode's base position (bottom for fullscreen, top for normal)
      setToolbarPos(null);
      return next;
    });
  }, []);

  // =========================================================================
  // DRAGGABLE FLOATING TOOLBAR (Movable across screen with base position)
  // =========================================================================
  const [toolbarPos, setToolbarPos] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingToolbar, setIsDraggingToolbar] = useState<boolean>(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const toolbarDragStartRef = useRef<{
    startX: number;
    startY: number;
    initialLeft: number;
    initialTop: number;
  }>({
    startX: 0,
    startY: 0,
    initialLeft: 0,
    initialTop: 0
  });

  const handleToolbarPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (!containerRef.current || !toolbarRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();
    const toolbarRect = toolbarRef.current.getBoundingClientRect();

    toolbarDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialLeft: toolbarRect.left - containerRect.left,
      initialTop: toolbarRect.top - containerRect.top
    };

    setIsDraggingToolbar(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleToolbarPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingToolbar) return;
    if (!containerRef.current || !toolbarRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    const toolbarRect = toolbarRef.current.getBoundingClientRect();

    const dx = e.clientX - toolbarDragStartRef.current.startX;
    const dy = e.clientY - toolbarDragStartRef.current.startY;

    let newLeft = toolbarDragStartRef.current.initialLeft + dx;
    let newTop = toolbarDragStartRef.current.initialTop + dy;

    // Bounds clamping within container with 8px margin
    const maxLeft = Math.max(8, containerRect.width - toolbarRect.width - 8);
    const maxTop = Math.max(8, containerRect.height - toolbarRect.height - 8);

    newLeft = Math.max(8, Math.min(newLeft, maxLeft));
    newTop = Math.max(8, Math.min(newTop, maxTop));

    setToolbarPos({ x: newLeft, y: newTop });
  };

  const handleToolbarPointerUp = (e: React.PointerEvent) => {
    if (!isDraggingToolbar) return;
    setIsDraggingToolbar(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // Whether floating toolbar is positioned in bottom half of viewport (defaults to bottom in fullscreen)
  const isToolbarNearBottom = toolbarPos !== null
    ? toolbarPos.y > (containerRef.current ? containerRef.current.clientHeight / 2 : 350)
    : isCardFullscreen;

  // Keyboard Shortcuts (Excalidraw standard: 1..9, Space+drag, Del, Ctrl+Z)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressedRef.current = true;
      }
      if (textInputState) return; // Don't intercept while typing
      const key = e.key.toLowerCase();

      // Tool selection shortcuts
      if (e.code === 'Digit1') setActiveTool('hand');
      else if (e.code === 'Digit2') setActiveTool('selection');
      else if (e.code === 'Digit3') setActiveTool('rectangle');
      else if (e.code === 'Digit4') setActiveTool('diamond');
      else if (e.code === 'Digit5') setActiveTool('ellipse');
      else if (e.code === 'Digit6') setActiveTool('arrow');
      else if (e.code === 'Digit7') setActiveTool('line');
      else if (e.code === 'Digit8') setActiveTool('pen');
      else if (e.code === 'Digit9') setActiveTool('highlighter');
      else if (e.code === 'Digit0') setActiveTool('text');
      else if (key === 's') setActiveTool('sticky');
      else if (key === 'e') setActiveTool('eraser');
      else if (key === 'l') setActiveTool('laser');
      else if (key === 'f' && !e.ctrlKey && !e.metaKey) {
        toggleCardFullscreen();
      }
      else if (key === 'p' && !e.ctrlKey && !e.metaKey) {
        setShowProperties(prev => !prev);
      }
      else if (key === 'delete' || key === 'backspace') {
        if (selectedElementId) {
          handleDeleteSelected();
        }
      } else if (e.ctrlKey || e.metaKey) {
        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
        } else if (key === 'y') {
          e.preventDefault();
          handleRedo();
        } else if (key === '0') {
          e.preventDefault();
          resetView();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressedRef.current = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [textInputState, selectedElementId, currentSlideKey]);

  // =========================================================================
  // CANVAS RENDERING VIA ROUGHJS
  // =========================================================================
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high DPI
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Apply Pan & Zoom transformations
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    const rc = rough.canvas(canvas);

    // Draw elements
    const elementsToRender = currentDrawingElement
      ? [...currentElements, currentDrawingElement]
      : currentElements;

    elementsToRender.forEach(el => {
      ctx.save();
      ctx.globalAlpha = el.opacity ?? 1;

      const roughOpts: any = {
        stroke: el.strokeColor,
        strokeWidth: el.strokeWidth,
        fill: el.fillColor === 'transparent' ? undefined : el.fillColor,
        fillStyle: el.fillStyle === 'none' ? undefined : el.fillStyle,
        roughness: el.roughness,
        seed: el.seed,
        strokeLineDash:
          el.strokeStyle === 'dashed' ? [8, 6] : el.strokeStyle === 'dotted' ? [3, 4] : undefined
      };

      if (el.type === 'pen' && el.points && el.points.length > 1) {
        // Linear path curve for natural hand-drawn stroke
        const pts: [number, number][] = el.points.map(p => [p.x, p.y]);
        rc.curve(pts, {
          ...roughOpts,
          strokeWidth: el.strokeWidth,
          roughness: el.roughness * 0.5
        });
      } else if (el.type === 'highlighter' && el.points && el.points.length > 1) {
        // Translucent broad marker stroke
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = el.strokeColor;
        ctx.lineWidth = el.strokeWidth * 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(el.points[0].x, el.points[0].y);
        for (let i = 1; i < el.points.length; i++) {
          ctx.lineTo(el.points[i].x, el.points[i].y);
        }
        ctx.stroke();
      } else if (el.type === 'rectangle' && el.width && el.height) {
        rc.rectangle(el.x, el.y, el.width, el.height, roughOpts);
      } else if (el.type === 'diamond' && el.width && el.height) {
        const top: [number, number] = [el.x + el.width / 2, el.y];
        const right: [number, number] = [el.x + el.width, el.y + el.height / 2];
        const bottom: [number, number] = [el.x + el.width / 2, el.y + el.height];
        const left: [number, number] = [el.x, el.y + el.height / 2];
        rc.polygon([top, right, bottom, left], roughOpts);
      } else if (el.type === 'ellipse' && el.width && el.height) {
        rc.ellipse(
          el.x + el.width / 2,
          el.y + el.height / 2,
          Math.abs(el.width),
          Math.abs(el.height),
          roughOpts
        );
      } else if (el.type === 'line' && el.points && el.points.length >= 2) {
        rc.line(el.points[0].x, el.points[0].y, el.points[1].x, el.points[1].y, roughOpts);
      } else if (el.type === 'arrow' && el.points && el.points.length >= 2) {
        const p1 = el.points[0];
        const p2 = el.points[1];
        // Main arrow shaft
        rc.line(p1.x, p1.y, p2.x, p2.y, roughOpts);
        // Arrow head
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const headLen = Math.max(14, el.strokeWidth * 4);
        const a1 = [
          p2.x - headLen * Math.cos(angle - 0.45),
          p2.y - headLen * Math.sin(angle - 0.45)
        ];
        const a2 = [
          p2.x - headLen * Math.cos(angle + 0.45),
          p2.y - headLen * Math.sin(angle + 0.45)
        ];
        rc.line(p2.x, p2.y, a1[0], a1[1], roughOpts);
        rc.line(p2.x, p2.y, a2[0], a2[1], roughOpts);
      } else if (el.type === 'text' && el.text) {
        // Draw text
        ctx.fillStyle = el.strokeColor;
        ctx.font = `bold ${el.fontSize || 22}px 'Cairo', 'Tajawal', sans-serif`;
        ctx.textBaseline = 'top';
        const lines = el.text.split('\n');
        const lineHeight = (el.fontSize || 22) * 1.35;
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, el.x, el.y + lIdx * lineHeight);
        });
      }

      // If this element is selected, draw Excalidraw-style bounding box
      if (el.id === selectedElementId && el.type !== 'sticky') {
        const b = getElementBounds(el);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.5 / zoom;
        ctx.setLineDash([4 / zoom, 4 / zoom]);
        ctx.strokeRect(b.x - 4, b.y - 4, b.width + 8, b.height + 8);
        ctx.setLineDash([]);

        // Corner handles
        const handles = [
          [b.x - 4, b.y - 4],
          [b.x + b.width + 4, b.y - 4],
          [b.x - 4, b.y + b.height + 4],
          [b.x + b.width + 4, b.y + b.height + 4]
        ];
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.5 / zoom;
        handles.forEach(([hx, hy]) => {
          ctx.fillRect(hx - 3, hy - 3, 6, 6);
          ctx.strokeRect(hx - 3, hy - 3, 6, 6);
        });
      }

      ctx.restore();
    });

    // Render Laser Pointer Trail
    if (laserTrail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < laserTrail.length; i++) {
        const alpha = i / laserTrail.length;
        ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
        ctx.lineWidth = 6 * alpha;
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 12 * alpha;
        ctx.beginPath();
        ctx.moveTo(laserTrail[i - 1].x, laserTrail[i - 1].y);
        ctx.lineTo(laserTrail[i].x, laserTrail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Render Eraser Cursor Circle indicator if eraser is active
    if (activeTool === 'eraser' && eraserCursorPos) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(eraserCursorPos.x, eraserCursorPos.y, 20, 0, Math.PI * 2);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5 / zoom;
      ctx.setLineDash([4 / zoom, 4 / zoom]);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.15)';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }, [
    currentElements,
    currentDrawingElement,
    pan,
    zoom,
    selectedElementId,
    laserTrail,
    activeTool,
    eraserCursorPos
  ]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Window resize handler
  useEffect(() => {
    const handleResize = () => {
      renderCanvas();
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [renderCanvas]);

  // Helper: Get bounding box of an element in world coordinates
  const getElementBounds = (el: ExcaliElement): { x: number; y: number; width: number; height: number } => {
    if (el.width !== undefined && el.height !== undefined) {
      const minX = Math.min(el.x, el.x + el.width);
      const minY = Math.min(el.y, el.y + el.height);
      return { x: minX, y: minY, width: Math.abs(el.width), height: Math.abs(el.height) };
    }
    if (el.points && el.points.length > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      el.points.forEach(p => {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      });
      return { x: minX, y: minY, width: maxX - minX || 10, height: maxY - minY || 10 };
    }
    return { x: el.x, y: el.y, width: 60, height: 30 };
  };

  // Distance helpers for precise hit testing
  const distToSegmentSquared = (p: ExcaliPoint, v: ExcaliPoint, w: ExcaliPoint): number => {
    const l2 = (v.x - w.x) * (v.x - w.x) + (v.y - w.y) * (v.y - w.y);
    if (l2 === 0) return (p.x - v.x) * (p.x - v.x) + (p.y - v.y) * (p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    const projX = v.x + t * (w.x - v.x);
    const projY = v.y + t * (w.y - v.y);
    return (p.x - projX) * (p.x - projX) + (p.y - projY) * (p.y - projY);
  };

  const distToSegment = (p: ExcaliPoint, v: ExcaliPoint, w: ExcaliPoint): number => {
    return Math.sqrt(distToSegmentSquared(p, v, w));
  };

  // Precise geometric hit testing for eraser and selection
  const isElementHitByEraser = (el: ExcaliElement, pt: ExcaliPoint, eraserRadius: number = 20): boolean => {
    const b = getElementBounds(el);
    const aabbPadding = eraserRadius + (el.strokeWidth || 2) + 12;
    if (
      pt.x < b.x - aabbPadding ||
      pt.x > b.x + b.width + aabbPadding ||
      pt.y < b.y - aabbPadding ||
      pt.y > b.y + b.height + aabbPadding
    ) {
      return false;
    }

    const effectiveRadius = eraserRadius + (el.strokeWidth || 2) / 2;

    // 1. Freehand Pen or Highlighter (Check segments between points)
    if (el.type === 'pen' || el.type === 'highlighter') {
      const pts = el.points || [];
      if (pts.length === 0) return false;
      if (pts.length === 1) {
        return Math.hypot(pt.x - pts[0].x, pt.y - pts[0].y) <= effectiveRadius + 8;
      }
      const bonus = el.type === 'highlighter' ? 12 : 3;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(pt, pts[i], pts[i + 1]) <= effectiveRadius + bonus) {
          return true;
        }
      }
      return false;
    }

    const elW = el.width ?? 0;
    const elH = el.height ?? 0;

    // 2. Straight Line or Arrow
    if (el.type === 'line' || el.type === 'arrow') {
      const startPt = { x: el.x, y: el.y };
      const endPt = { x: el.x + elW, y: el.y + elH };
      return distToSegment(pt, startPt, endPt) <= effectiveRadius + 4;
    }

    // 3. Rectangle
    if (el.type === 'rectangle') {
      const x1 = Math.min(el.x, el.x + elW);
      const x2 = Math.max(el.x, el.x + elW);
      const y1 = Math.min(el.y, el.y + elH);
      const y2 = Math.max(el.y, el.y + elH);

      if (el.fillColor && el.fillColor !== 'transparent' && el.fillStyle !== 'none') {
        if (
          pt.x >= x1 - effectiveRadius &&
          pt.x <= x2 + effectiveRadius &&
          pt.y >= y1 - effectiveRadius &&
          pt.y <= y2 + effectiveRadius
        ) {
          return true;
        }
      }

      return (
        distToSegment(pt, { x: x1, y: y1 }, { x: x2, y: y1 }) <= effectiveRadius ||
        distToSegment(pt, { x: x1, y: y2 }, { x: x2, y: y2 }) <= effectiveRadius ||
        distToSegment(pt, { x: x1, y: y1 }, { x: x1, y: y2 }) <= effectiveRadius ||
        distToSegment(pt, { x: x2, y: y1 }, { x: x2, y: y2 }) <= effectiveRadius
      );
    }

    // 4. Diamond
    if (el.type === 'diamond') {
      const cx = el.x + elW / 2;
      const cy = el.y + elH / 2;
      const pTop = { x: cx, y: el.y };
      const pRight = { x: el.x + elW, y: cy };
      const pBottom = { x: cx, y: el.y + elH };
      const pLeft = { x: el.x, y: cy };

      if (
        distToSegment(pt, pTop, pRight) <= effectiveRadius ||
        distToSegment(pt, pRight, pBottom) <= effectiveRadius ||
        distToSegment(pt, pBottom, pLeft) <= effectiveRadius ||
        distToSegment(pt, pLeft, pTop) <= effectiveRadius
      ) {
        return true;
      }

      if (el.fillColor && el.fillColor !== 'transparent' && el.fillStyle !== 'none') {
        const dx = Math.abs(pt.x - cx) / (Math.abs(elW) / 2 || 1);
        const dy = Math.abs(pt.y - cy) / (Math.abs(elH) / 2 || 1);
        if (dx + dy <= 1.15) return true;
      }
      return false;
    }

    // 5. Ellipse / Circle
    if (el.type === 'ellipse') {
      const rx = Math.abs(elW) / 2 || 1;
      const ry = Math.abs(elH) / 2 || 1;
      const cx = el.x + elW / 2;
      const cy = el.y + elH / 2;

      const normDist = Math.hypot((pt.x - cx) / rx, (pt.y - cy) / ry);
      if (el.fillColor && el.fillColor !== 'transparent' && el.fillStyle !== 'none') {
        if (normDist <= 1.15) return true;
      }
      const avgRadius = (rx + ry) / 2;
      const distFromPerimeter = Math.abs(normDist - 1) * avgRadius;
      return distFromPerimeter <= effectiveRadius;
    }

    // 6. Text, Sticky Notes, or any other element
    return (
      pt.x >= b.x - effectiveRadius &&
      pt.x <= b.x + b.width + effectiveRadius &&
      pt.y >= b.y - effectiveRadius &&
      pt.y <= b.y + b.height + effectiveRadius
    );
  };

  // Convert screen client coordinates to World (Canvas) Coordinates
  const screenToWorld = useCallback(
    (clientX: number, clientY: number): ExcaliPoint => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const screenX = clientX - rect.left;
      const screenY = clientY - rect.top;
      return {
        x: (screenX - pan.x) / zoom,
        y: (screenY - pan.y) / zoom
      };
    },
    [pan, zoom]
  );

  // =========================================================================
  // MOUSE & TOUCH EVENT HANDLERS
  // =========================================================================
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Check if middle click or space key held -> Pan
    if (e.button === 1 || activeTool === 'hand' || isSpacePressedRef.current) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      return;
    }

    if (e.button !== 0) return; // Only primary button for drawing
    const worldPt = screenToWorld(e.clientX, e.clientY);
    drawingStartRef.current = worldPt;

    // Laser pointer
    if (activeTool === 'laser') {
      setLaserTrail([worldPt]);
      return;
    }

    // Eraser Tool: Delete clicked elements immediately and start continuous gesture
    if (activeTool === 'eraser') {
      isDrawingRef.current = true;
      prevEraserPtRef.current = worldPt;
      erasedInCurrentGestureRef.current = [];
      erasedIdsInCurrentGestureRef.current = new Set();
      preEraseSnapshotRef.current = currentElements;
      setEraserCursorPos(worldPt);
      executeErase([worldPt]);
      return;
    }

    // Selection Tool: Hit test to pick an element
    if (activeTool === 'selection') {
      const hit = findElementAtPoint(worldPt);
      setSelectedElementId(hit ? hit.id : null);
      if (hit) {
        isDrawingRef.current = true; // Dragging the selected element
      } else {
        // If no canvas element hit, allow click to reach buttons/options under the canvas
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.style.pointerEvents = 'none';
          const elemBelow = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
          canvas.style.pointerEvents = 'auto';
          if (elemBelow && elemBelow !== canvas) {
            const clickable = elemBelow.closest('button, [role="button"], .cursor-pointer, input, textarea') as HTMLElement | null;
            if (clickable) {
              clickable.click();
              return;
            }
          }
        }
      }
      return;
    }

    // Text Tool: Open inline text prompt
    if (activeTool === 'text') {
      setTextInputState({
        x: worldPt.x,
        y: worldPt.y,
        text: ''
      });
      return;
    }

    // Sticky Note Tool: Add sticky note directly
    if (activeTool === 'sticky') {
      const newSticky: ExcaliElement = {
        id: `sticky-${Date.now()}`,
        type: 'sticky',
        x: worldPt.x - 100,
        y: worldPt.y - 70,
        width: 220,
        height: 150,
        strokeColor: '#ca8a04',
        fillColor: '#fef08a',
        fillStyle: 'solid',
        strokeWidth: 2,
        roughness: 0,
        opacity: 1,
        strokeStyle: 'solid',
        seed: Math.floor(Math.random() * 10000),
        text: 'ملاحظة وتكتيك حل...',
        noteColor: '#fef08a'
      };
      saveNewElement(newSticky);
      if (!isToolLocked) setActiveTool('selection');
      return;
    }

    // Shapes & Drawing: Start new element
    isDrawingRef.current = true;
    const newEl: ExcaliElement = {
      id: `el-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: activeTool,
      x: worldPt.x,
      y: worldPt.y,
      width: 0,
      height: 0,
      points: activeTool === 'pen' || activeTool === 'highlighter' ? [worldPt] : [worldPt, worldPt],
      strokeColor,
      fillColor,
      fillStyle,
      strokeWidth,
      roughness: roughnessValue,
      opacity,
      strokeStyle,
      seed: Math.floor(Math.random() * 20000)
    };
    setCurrentDrawingElement(newEl);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Handle Canvas Panning
    if (isPanning) {
      setPan({
        x: e.clientX - panStartRef.current.x,
        y: e.clientY - panStartRef.current.y
      });
      return;
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);

    // Laser Pointer Trail
    if (activeTool === 'laser') {
      setLaserTrail(prev => [...prev.slice(-14), worldPt]);
      return;
    }

    // Track eraser cursor for preview circle
    if (activeTool === 'eraser') {
      setEraserCursorPos(worldPt);
    }

    if (!isDrawingRef.current) return;

    // Eraser while dragging: interpolate sweep from prevEraserPt to worldPt
    if (activeTool === 'eraser') {
      const prev = prevEraserPtRef.current || worldPt;
      prevEraserPtRef.current = worldPt;

      const dist = Math.hypot(worldPt.x - prev.x, worldPt.y - prev.y);
      // Sample points along the sweep path every 6-8px to guarantee 100% hit coverage
      const steps = Math.max(1, Math.min(16, Math.ceil(dist / 8)));
      const sweepPts: ExcaliPoint[] = [];
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        sweepPts.push({
          x: prev.x + t * (worldPt.x - prev.x),
          y: prev.y + t * (worldPt.y - prev.y)
        });
      }
      executeErase(sweepPts);
      return;
    }

    // Dragging selected element with selection tool
    if (activeTool === 'selection' && selectedElementId) {
      const dx = worldPt.x - drawingStartRef.current.x;
      const dy = worldPt.y - drawingStartRef.current.y;
      drawingStartRef.current = worldPt;

      setElementsBySlide(prev => {
        const list = prev[currentSlideKey] || [];
        return {
          ...prev,
          [currentSlideKey]: list.map(item => {
            if (item.id === selectedElementId) {
              if (item.points) {
                return {
                  ...item,
                  x: item.x + dx,
                  y: item.y + dy,
                  points: item.points.map(p => ({ x: p.x + dx, y: p.y + dy }))
                };
              }
              return { ...item, x: item.x + dx, y: item.y + dy };
            }
            return item;
          })
        };
      });
      return;
    }

    // Updating drawing element
    if (currentDrawingElement) {
      if (activeTool === 'pen' || activeTool === 'highlighter') {
        setCurrentDrawingElement(prev =>
          prev ? { ...prev, points: [...(prev.points || []), worldPt] } : null
        );
      } else {
        const w = worldPt.x - currentDrawingElement.x;
        const h = worldPt.y - currentDrawingElement.y;
        setCurrentDrawingElement(prev =>
          prev
            ? {
                ...prev,
                width: w,
                height: h,
                points: [drawingStartRef.current, worldPt]
              }
            : null
        );
      }
    }
  };

  const handlePointerUp = () => {
    if (isPanning) {
      setIsPanning(false);
      return;
    }

    if (activeTool === 'laser') {
      setTimeout(() => setLaserTrail([]), 350);
      return;
    }

    if (activeTool === 'eraser') {
      isDrawingRef.current = false;
      prevEraserPtRef.current = null;
      if (erasedInCurrentGestureRef.current.length > 0) {
        const snapshot = preEraseSnapshotRef.current;
        setUndoBySlide(prev => ({
          ...prev,
          [currentSlideKey]: [...(prev[currentSlideKey] || []), snapshot]
        }));
        setRedoBySlide(prev => ({
          ...prev,
          [currentSlideKey]: []
        }));
      }
      erasedInCurrentGestureRef.current = [];
      erasedIdsInCurrentGestureRef.current.clear();
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (currentDrawingElement) {
      // Validate that element has some size
      const bounds = getElementBounds(currentDrawingElement);
      if (
        bounds.width > 2 ||
        bounds.height > 2 ||
        (currentDrawingElement.points && currentDrawingElement.points.length > 2)
      ) {
        saveNewElement(currentDrawingElement);
      }
      setCurrentDrawingElement(null);
      if (!isToolLocked && activeTool !== 'pen' && activeTool !== 'highlighter') {
        setActiveTool('selection');
      }
    }
  };

  // Canvas Mouse Wheel for Zoom & Pan
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      // Zoom
      const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
      const newZoom = Math.min(3.0, Math.max(0.3, zoom * zoomFactor));

      // Zoom towards mouse position
      const rect = e.currentTarget.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      setPan({
        x: mouseX - (mouseX - pan.x) * (newZoom / zoom),
        y: mouseY - (mouseY - pan.y) * (newZoom / zoom)
      });
      setZoom(newZoom);
    } else {
      // Pan
      setPan(prev => ({
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY
      }));
    }
  };

  // Helper: Find element hit by point (used by selection tool)
  const findElementAtPoint = (pt: ExcaliPoint): ExcaliElement | null => {
    const list = [...currentElements].reverse();
    for (const el of list) {
      if (isElementHitByEraser(el, pt, 12)) {
        return el;
      }
    }
    return null;
  };

  // Helper: High-precision continuous sweep eraser
  const executeErase = (pts: ExcaliPoint[]) => {
    setElementsBySlide(prev => {
      const list = prev[currentSlideKey] || [];
      if (list.length === 0) return prev;

      const toRemoveIds = new Set<string>();
      const newlyRemoved: ExcaliElement[] = [];

      for (const el of list) {
        if (erasedIdsInCurrentGestureRef.current.has(el.id)) continue;

        let hit = false;
        for (const pt of pts) {
          if (isElementHitByEraser(el, pt, 20)) {
            hit = true;
            break;
          }
        }

        if (hit) {
          toRemoveIds.add(el.id);
          erasedIdsInCurrentGestureRef.current.add(el.id);
          newlyRemoved.push(el);
        }
      }

      if (toRemoveIds.size === 0) return prev;

      erasedInCurrentGestureRef.current.push(...newlyRemoved);
      return {
        ...prev,
        [currentSlideKey]: list.filter(item => !toRemoveIds.has(item.id))
      };
    });
  };

  // Save element with undo/redo stack
  const saveNewElement = (el: ExcaliElement) => {
    setUndoBySlide(prev => ({
      ...prev,
      [currentSlideKey]: [...(prev[currentSlideKey] || []), currentElements]
    }));
    setElementsBySlide(prev => {
      const list = prev[currentSlideKey] || [];
      return {
        ...prev,
        [currentSlideKey]: [...list, el]
      };
    });
    setRedoBySlide(prev => ({ ...prev, [currentSlideKey]: [] }));
  };

  // Undo / Redo
  const handleUndo = () => {
    const undoStack = undoBySlide[currentSlideKey] || [];
    if (undoStack.length > 0) {
      const prevSnapshot = undoStack[undoStack.length - 1];
      setUndoBySlide(prev => ({
        ...prev,
        [currentSlideKey]: undoStack.slice(0, -1)
      }));
      setRedoBySlide(prev => ({
        ...prev,
        [currentSlideKey]: [...(prev[currentSlideKey] || []), currentElements]
      }));
      setElementsBySlide(prev => ({
        ...prev,
        [currentSlideKey]: prevSnapshot
      }));
      setSelectedElementId(null);
    } else if (currentElements.length > 0) {
      const last = currentElements[currentElements.length - 1];
      setElementsBySlide(prev => ({
        ...prev,
        [currentSlideKey]: currentElements.slice(0, -1)
      }));
      setRedoBySlide(prev => ({
        ...prev,
        [currentSlideKey]: [...(prev[currentSlideKey] || []), [last]]
      }));
      setSelectedElementId(null);
    }
  };

  const handleRedo = () => {
    const redoStack = redoBySlide[currentSlideKey] || [];
    if (redoStack.length === 0) return;
    const toRestore = redoStack[redoStack.length - 1];
    setUndoBySlide(prev => ({
      ...prev,
      [currentSlideKey]: [...(prev[currentSlideKey] || []), currentElements]
    }));
    setRedoBySlide(prev => ({
      ...prev,
      [currentSlideKey]: redoStack.slice(0, -1)
    }));
    setElementsBySlide(prev => ({
      ...prev,
      [currentSlideKey]: Array.isArray(toRestore) ? toRestore : [...(prev[currentSlideKey] || []), toRestore]
    }));
  };

  // Delete Selected Element
  const handleDeleteSelected = () => {
    if (!selectedElementId) return;
    setUndoBySlide(prev => ({
      ...prev,
      [currentSlideKey]: [...(prev[currentSlideKey] || []), currentElements]
    }));
    setElementsBySlide(prev => ({
      ...prev,
      [currentSlideKey]: (prev[currentSlideKey] || []).filter(el => el.id !== selectedElementId)
    }));
    setSelectedElementId(null);
  };

  // Clear Canvas
  const handleClearSlide = () => {
    if (currentElements.length === 0) return;
    setUndoBySlide(prev => ({
      ...prev,
      [currentSlideKey]: [...(prev[currentSlideKey] || []), currentElements]
    }));
    setRedoBySlide(prev => ({
      ...prev,
      [currentSlideKey]: [...(prev[currentSlideKey] || []), currentElements]
    }));
    setElementsBySlide(prev => ({
      ...prev,
      [currentSlideKey]: []
    }));
    setSelectedElementId(null);
  };

  // Reset Zoom & Pan
  const resetView = () => {
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  // =========================================================================
  // POWERPOINT FILE UPLOAD HANDLER
  // =========================================================================
  const handlePptxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      if (file.name.endsWith('.pptx')) {
        const deck = await parsePptxFile(file);
        setPptxDecks(prev => [deck, ...prev]);
        setSelectedDeckId(deck.id);
        setCurrentSlideIndex(0);
        setBoardMode('pptx');
      } else if (file.type.startsWith('image/')) {
        const deck = await createDeckFromImages([file]);
        setPptxDecks(prev => [deck, ...prev]);
        setSelectedDeckId(deck.id);
        setCurrentSlideIndex(0);
        setBoardMode('pptx');
      }
    } catch (err: any) {
      alert(`حدث خطأ أثناء قراءة العرض: ${err?.message || 'تأكد من صيغة الملف'}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // =========================================================================
  // EXPORT CANVAS TO PNG IMAGE
  // =========================================================================
  const handleExportImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Create a temporary canvas with white background
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const expCtx = exportCanvas.getContext('2d');
    if (!expCtx) return;

    // Draw background
    expCtx.fillStyle = isDarkMode ? '#121212' : '#ffffff';
    expCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    // Draw current canvas
    expCtx.drawImage(canvas, 0, 0);

    const link = document.createElement('a');
    link.download = `excalidraw-qudratak-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md overflow-hidden select-none font-['Cairo',sans-serif]">
      {/* Hidden File Input for PPTX upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pptx,image/*"
        onChange={handlePptxUpload}
        className="hidden"
      />

      {/* ===================================================================== */}
      {/* MAIN CONTAINER WINDOW (زي مربع وممكن يتعمل له Fullscreen)               */}
      {/* ===================================================================== */}
      <div
        ref={boardWindowRef}
        className={
          isFullscreen
            ? 'w-full h-full bg-[#f8f9fa] dark:bg-[#121212] flex flex-col overflow-hidden text-slate-800 dark:text-slate-100 transition-colors'
            : 'relative w-full max-w-[1580px] h-[93vh] bg-[#f8f9fa] dark:bg-[#121212] rounded-3xl shadow-[0_25px_65px_rgba(0,0,0,0.85)] border-2 border-slate-700/80 flex flex-col overflow-hidden text-slate-800 dark:text-slate-100 transition-all duration-300'
        }
      >
        {/* ===================================================================== */}
        {/* WINDOW HEADER: Title, Fullscreen toggle & Close Button                */}
        {/* ===================================================================== */}
        <div className="bg-slate-900 text-white px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs shrink-0 z-40">
          <div className="flex items-center gap-3">
            {/* Mac/Win Window Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onClose}
                className="w-3.5 h-3.5 rounded-full bg-rose-500 hover:bg-rose-600 transition cursor-pointer"
                title="إغلاق السبورة"
              />
              <button
                type="button"
                onClick={toggleFullscreen}
                className="w-3.5 h-3.5 rounded-full bg-amber-500 hover:bg-amber-600 transition cursor-pointer"
                title={isFullscreen ? 'تصغير للنافذة' : 'تكبير لملء الشاشة'}
              />
              <button
                type="button"
                onClick={toggleFullscreen}
                className="w-3.5 h-3.5 rounded-full bg-emerald-500 hover:bg-emerald-600 transition cursor-pointer"
                title="تبديل ملء الشاشة"
              />
            </div>

            <div className="h-4 w-px bg-slate-800 mx-1" />

            <div className="flex items-center gap-2">
              <span className="font-black text-amber-400 tracking-tight flex items-center gap-1.5 text-sm">
                <span>🎨 سبورة إكسكاليدرو التفاعلية</span>
                <span className="text-slate-400 font-normal text-xs">• Excalidraw Whiteboard</span>
              </span>
              <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md text-[10px] font-bold">
                {boardMode === 'pptx'
                  ? 'عرض شرائح PowerPoint'
                  : boardMode === 'quiz'
                  ? 'عرض الاختبار التفاعلي'
                  : 'لوحة بيضاء حرة'}
              </span>
            </div>
          </div>

          {/* Right window actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDarkMode(prev => !prev)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
              title={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-300" />}
            </button>

            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
              title="اختصارات لوحة المفاتيح"
            >
              <HelpCircle className="w-4 h-4 text-slate-300" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition flex items-center gap-1.5 font-bold text-[11px] cursor-pointer border border-slate-700"
              title={isFullscreen ? 'تصغير لنافذة مخصصة' : 'تكبير ملء الشاشة'}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>نافذة مؤطرة</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>ملء الشاشة</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded-lg transition cursor-pointer"
              title="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* TOP BAR: PRESENTATION CONTROLS (أدوات العرض من فوق)                    */}
        {/* ===================================================================== */}
        <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap shrink-0 z-30 shadow-2xs">
          {/* Section 1: Presentation Mode Tabs */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-black">
              <button
                type="button"
                onClick={() => {
                  setBoardMode('pptx');
                  setCurrentSlideIndex(0);
                }}
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                  boardMode === 'pptx'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                <span>عروض PowerPoint</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBoardMode('quiz');
                  setCurrentSlideIndex(0);
                }}
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                  boardMode === 'quiz'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>عرض الاختبارات</span>
              </button>

              <button
                type="button"
                onClick={() => setBoardMode('whiteboard')}
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                  boardMode === 'whiteboard'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>سبورة حرة</span>
              </button>
            </div>

            {/* Context Selector (Decks / Quizzes) */}
            {boardMode === 'pptx' && (
              <select
                value={selectedDeckId}
                onChange={e => {
                  setSelectedDeckId(e.target.value);
                  setCurrentSlideIndex(0);
                }}
                className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-amber-400 font-bold focus:outline-none max-w-[220px] truncate"
              >
                {pptxDecks.map(deck => (
                  <option key={deck.id} value={deck.id}>
                    عرض: {deck.title} ({deck.slides.length} شريحة)
                  </option>
                ))}
              </select>
            )}

            {boardMode === 'quiz' && (
              <select
                value={selectedQuizId}
                onChange={e => {
                  setSelectedQuizId(e.target.value);
                  setCurrentSlideIndex(0);
                }}
                className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-amber-400 font-bold focus:outline-none max-w-[220px] truncate"
              >
                <option value="__ALL__">كل بنك الأسئلة ({allQuestions.length} سؤال)</option>
                {quizzes.map(q => (
                  <option key={q.id} value={q.id}>
                    اختبار: {q.title} ({q.questionIds?.length || (q as any).inlineQuestions?.length || 0} سؤال)
                  </option>
                ))}
              </select>
            )}

            {/* Upload PPTX / Images */}
            {boardMode === 'pptx' && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-slate-200 dark:border-slate-700"
                title="رفع عرض بوربوينت من جهازك (.pptx أو صور)"
              >
                <Upload className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">رفع PPTX</span>
              </button>
            )}
          </div>

          {/* Section 2: Slide Navigation & Stepper */}
          {boardMode !== 'whiteboard' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentSlideIndex(prev => Math.max(0, prev - 1))}
                disabled={currentSlideIndex === 0}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
                <span className="hidden sm:inline">السابق</span>
              </button>

              <div className="text-xs font-bold px-3 py-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                <span>{boardMode === 'pptx' ? 'الشريحة' : 'السؤال'} </span>
                <span className="text-amber-500 font-black">{currentSlideIndex + 1}</span>
                <span> من {totalSlides}</span>
              </div>

              <button
                type="button"
                onClick={() => setCurrentSlideIndex(prev => Math.min(totalSlides - 1, prev + 1))}
                disabled={currentSlideIndex >= totalSlides - 1}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <span className="hidden sm:inline">التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Reveal Answer Button for Quizzes */}
              {boardMode === 'quiz' && currentQuestion && (
                <button
                  type="button"
                  onClick={() =>
                    setRevealedAnswers(prev => ({
                      ...prev,
                      [currentQuestion.id]: !prev[currentQuestion.id]
                    }))
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                    revealedAnswers[currentQuestion.id]
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  }`}
                >
                  {revealedAnswers[currentQuestion.id] ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>إخفاء الإجابة</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>كشف الإجابة النموذجية</span>
                    </>
                  )}
                </button>
              )}

              {/* Card Fullscreen Toggle in Header */}
              <button
                type="button"
                onClick={toggleCardFullscreen}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  isCardFullscreen
                    ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
                title={isCardFullscreen ? 'تصغير مربع الأسئلة' : 'ملء الشاشة لمربع الأسئلة (Fullscreen)'}
              >
                {isCardFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden md:inline">{isCardFullscreen ? 'تصغير' : 'ملء الشاشة'}</span>
              </button>
            </div>
          )}
        </header>

        {/* ===================================================================== */}
        {/* MAIN WORKSPACE: CANVAS + PRESENTATION CARD + FLOATING TOOLBARS       */}
        {/* ===================================================================== */}
        <div ref={containerRef} className="relative flex-1 overflow-hidden">
          {/* =================================================================== */}
          {/* MOVABLE FLOATING TOOLBAR (Excalidraw Dock - Defaults to Bottom in FS)*/}
          {/* =================================================================== */}
          <div
            ref={toolbarRef}
                  style={
                    toolbarPos
                      ? {
                          left: `${toolbarPos.x}px`,
                          top: `${toolbarPos.y}px`,
                          transform: 'none'
                        }
                      : undefined
                  }
                  className={`absolute ${
                    toolbarPos
                      ? 'z-30'
                      : isCardFullscreen
                      ? 'bottom-5 left-1/2 -translate-x-1/2 z-30'
                      : 'top-4 left-1/2 -translate-x-1/2 z-30'
                  } flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl shadow-2xl transition-all select-none`}
                >
                  {/* Drag Handle: Move toolbar freely anywhere */}
                  <div
                    onPointerDown={handleToolbarPointerDown}
                    onPointerMove={handleToolbarPointerMove}
                    onPointerUp={handleToolbarPointerUp}
                    onDoubleClick={() => setToolbarPos(null)}
                    className={`p-1.5 rounded-xl cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center justify-center touch-none select-none ${
                      isDraggingToolbar ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 cursor-grabbing ring-2 ring-amber-400' : ''
                    }`}
                    title="اسحب لتغيير مكان شريط الأدوات لأي مكان (انقر مرتين لإعادته للموضع الافتراضي)"
                  >
                    <GripVertical className="w-4 h-4" />
                  </div>

                  {/* Reset Position Button (visible when toolbar has been manually dragged) */}
                  {toolbarPos !== null && (
                    <button
                      type="button"
                      onClick={() => setToolbarPos(null)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                      title="إعادة شريط الأدوات للموضع الافتراضي"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

                  {/* Lock Tool */}
                  <button
                    type="button"
                    onClick={() => setIsToolLocked(prev => !prev)}
                    className={`p-2 rounded-xl text-xs transition cursor-pointer ${
                      isToolLocked
                        ? 'bg-amber-400 text-slate-950 font-black'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title={isToolLocked ? 'الأداة مقفولة (تبقى مفعلة)' : 'قفل الأداة للبقاء عليها'}
                  >
                    {isToolLocked ? <Lock className="w-4 h-4 stroke-[2.5]" /> : <Unlock className="w-4 h-4" />}
                  </button>

                  <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

                  {/* Standard Excalidraw Tools */}
                  {[
                    { id: 'hand', label: 'تحريك اللوحة (Pan)', icon: Hand, key: '1' },
                    { id: 'selection', label: 'تحديد ونقل (Select)', icon: MousePointer, key: '2' },
                    { id: 'rectangle', label: 'مستطيل يدوي', icon: Square, key: '3' },
                    { id: 'diamond', label: 'معين قرارات', icon: Diamond, key: '4' },
                    { id: 'ellipse', label: 'دائرة وبيضاوي', icon: CircleIcon, key: '5' },
                    { id: 'arrow', label: 'سهم توجيه', icon: MoveUpRight, key: '6' },
                    { id: 'line', label: 'خط مستقيم', icon: Minus, key: '7' },
                    { id: 'pen', label: 'قلم رسم يدوي', icon: PenTool, key: '8' },
                    { id: 'highlighter', label: 'تظليل فسفوري', icon: Highlighter, key: '9' },
                    { id: 'text', label: 'كتابة نص', icon: Type, key: '0' },
                    { id: 'sticky', label: 'ملاحظة لاصقة (Post-it)', icon: StickyIcon, key: 'S' },
                    { id: 'eraser', label: 'ممحاة ذكية', icon: Eraser, key: 'E' },
                    { id: 'laser', label: 'مؤشر ليزر للعرض', icon: Sparkles, key: 'L' }
                  ].map(toolItem => {
                    const Icon = toolItem.icon;
                    const isActive = activeTool === toolItem.id;
                    return (
                      <button
                        key={toolItem.id}
                        type="button"
                        onClick={() => {
                          setActiveTool(toolItem.id as ExcaliTool);
                          if (toolItem.id !== 'selection') setSelectedElementId(null);
                          if (toolItem.id !== 'eraser') setEraserCursorPos(null);
                        }}
                        className={`relative p-2 rounded-xl text-xs transition cursor-pointer ${
                          isActive
                            ? 'bg-amber-400 text-slate-950 font-black shadow-md scale-105'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        title={`${toolItem.label} [${toolItem.key}]`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="absolute -bottom-1 -right-1 text-[8px] font-mono opacity-50 px-0.5 rounded">
                          {toolItem.key}
                        </span>
                      </button>
                    );
                  })}

                  <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

                  {/* Customization Palette Toggle (تخصيص الأدوات والألوان) */}
                  <button
                    type="button"
                    onClick={() => setShowProperties(prev => !prev)}
                    className={`relative p-2 rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 ${
                      showProperties
                        ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title={showProperties ? 'إخفاء تخصيص الأدوات' : 'تخصيص أدوات الرسم والألوان (فتح التخصيص)'}
                  >
                    <Palette className="w-4 h-4" />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/30 shrink-0"
                      style={{ backgroundColor: strokeColor }}
                      title={`اللون النشط: ${strokeColor}`}
                    />
                  </button>

                  <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

                  {/* Fullscreen Question Card Toggle (ملء الشاشة لمربع الأسئلة) */}
                  <button
                    type="button"
                    onClick={toggleCardFullscreen}
                    className={`relative p-2 rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 ${
                      isCardFullscreen
                        ? 'bg-blue-600 text-white font-black shadow-md'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title={isCardFullscreen ? 'تصغير مربع الأسئلة للوضع العادي' : 'ملء الشاشة لمربع الأسئلة (Fullscreen)'}
                  >
                    {isCardFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                    <span className="text-[10px] font-black hidden md:inline">
                      {isCardFullscreen ? 'شاشة عادية' : 'شاشة كاملة'}
                    </span>
                  </button>
                </div>

                {/* =================================================================== */}
                {/* FLOATING PROPERTIES POPUP (تخصيص أدوات الرسم والكتابة)              */}
                {/* =================================================================== */}
                {showProperties && (
                  <div
                    style={
                      toolbarPos
                        ? {
                            left: `${Math.max(12, Math.min(toolbarPos.x, (containerRef.current?.clientWidth || 800) - 340))}px`,
                            ...(isToolbarNearBottom
                              ? { bottom: `${Math.max(16, (containerRef.current?.clientHeight || 600) - toolbarPos.y + 12)}px` }
                              : { top: `${toolbarPos.y + 56}px` }),
                            transform: 'none'
                          }
                        : undefined
                    }
                    className={`absolute ${
                      toolbarPos
                        ? 'z-40'
                        : isToolbarNearBottom
                        ? 'bottom-20 left-1/2 -translate-x-1/2 z-40'
                        : 'top-18 left-1/2 -translate-x-1/2 z-40'
                    } w-80 max-w-[92vw] bg-white/98 dark:bg-slate-900/98 backdrop-blur-xl border-2 border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-2xl space-y-3.5 text-xs animate-in fade-in zoom-in-95 duration-150 max-h-[75vh] overflow-y-auto`}
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                      <span className="font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <Palette className="w-4 h-4 text-amber-500" />
                        <span>تخصيص أدوات الرسم والكتابة</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowProperties(false)}
                        className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center font-bold cursor-pointer"
                        title="إغلاق التخصيص"
                      >
                        ✕
                      </button>
                    </div>

              {/* Stroke Colors */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  لون الخط (Stroke)
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {EXCALI_STROKE_COLORS.map(c => (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => setStrokeColor(c.color)}
                      style={{ backgroundColor: c.color }}
                      className={`w-6 h-6 rounded-lg border-2 transition-transform cursor-pointer ${
                        strokeColor === c.color
                          ? 'scale-110 border-blue-500 ring-2 ring-blue-400/40'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>

              {/* Background Fill Colors */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  لون التعبئة (Fill)
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {EXCALI_FILL_COLORS.map(c => (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => setFillColor(c.color)}
                      style={{ backgroundColor: c.color === 'transparent' ? '#ffffff' : c.color }}
                      className={`w-6 h-6 rounded-lg border-2 transition-transform cursor-pointer relative ${
                        fillColor === c.color
                          ? 'scale-110 border-blue-500 ring-2 ring-blue-400/40'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                      title={c.label}
                    >
                      {c.color === 'transparent' && (
                        <span className="text-[10px] text-rose-500 font-bold block text-center">✕</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fill Style */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  نمط التعبئة (Hachure)
                </label>
                <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
                  {(['none', 'hachure', 'cross-hatch', 'solid'] as FillStyle[]).map(style => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setFillStyle(style)}
                      className={`py-1 text-[10px] font-bold rounded-lg transition cursor-pointer ${
                        fillStyle === style
                          ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      {style === 'none'
                        ? 'مفرغ'
                        : style === 'hachure'
                        ? 'تخطيط مائل'
                        : style === 'cross-hatch'
                        ? 'شبكة متقاطعة'
                        : 'مصمت'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stroke Width */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  سُمك الخط
                </label>
                <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
                  {[1.5, 2.5, 4, 6].map(w => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setStrokeWidth(w)}
                      className={`py-1 flex items-center justify-center rounded-lg transition cursor-pointer ${
                        strokeWidth === w
                          ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                          : 'hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                      title={`${w}px`}
                    >
                      <div
                        style={{ height: `${w}px`, width: '18px' }}
                        className="bg-current rounded-full"
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Sloppiness (Roughness) - Architect / Artist / Cartoonist */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  عفوية الرسم (Sloppiness)
                </label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
                  {[
                    { id: 'architect', label: 'معماري' },
                    { id: 'artist', label: 'رسام يدوي' },
                    { id: 'cartoonist', label: 'عفوي' }
                  ].map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSloppiness(s.id as RoughSloppiness)}
                      className={`py-1 text-[10px] font-bold rounded-lg transition cursor-pointer ${
                        sloppiness === s.id
                          ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stroke Style */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  شكل الخط
                </label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl">
                  {[
                    { id: 'solid', label: 'متصل' },
                    { id: 'dashed', label: 'متقطع' },
                    { id: 'dotted', label: 'منقّط' }
                  ].map(st => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStrokeStyle(st.id as any)}
                      className={`py-1 text-[10px] font-bold rounded-lg transition cursor-pointer ${
                        strokeStyle === st.id
                          ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Opacity */}
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  <span>الشفافية</span>
                  <span>{Math.round(opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="1"
                  step="0.05"
                  value={opacity}
                  onChange={e => setOpacity(parseFloat(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              {/* Delete element button if selected */}
              {selectedElementId && (
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="w-full py-2 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer mt-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف العنصر المحدد</span>
                </button>
              )}
            </div>
          )}

          {/* =================================================================== */}
          {/* EXCALIDRAW CANVAS WORKSPACE                                        */}
          {/* =================================================================== */}
          <div
            className={`w-full h-full relative overflow-hidden ${
              isDarkMode
                ? 'bg-[#121212] [background-image:radial-gradient(#334155_1.2px,transparent_1.2px)]'
                : 'bg-[#f8f9fa] [background-image:radial-gradient(#cbd5e1_1.2px,transparent_1.2px)]'
            } [background-size:24px_24px]`}
          >
            {/* PRESENTATION CARD STAGE (Embedded on the canvas or Fullscreen) */}
            {boardMode !== 'whiteboard' && (
              <div
                style={
                  isCardFullscreen
                    ? undefined
                    : {
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                        transformOrigin: '0 0'
                      }
                }
                className={
                  isCardFullscreen
                    ? "absolute inset-0 z-10 w-full h-full bg-slate-100/95 dark:bg-slate-950/95 overflow-y-auto p-4 sm:p-8 pt-16 pb-32 pointer-events-auto"
                    : "absolute left-1/2 top-14 -translate-x-1/2 z-10 w-[960px] max-w-[95%] pointer-events-auto"
                }
              >
                {/* 1. POWERPOINT SLIDE CARD */}
                {boardMode === 'pptx' && currentPptxSlide && (
                  <div className={`bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl space-y-6 text-slate-900 dark:text-slate-100 select-text ${isCardFullscreen ? 'max-w-6xl mx-auto' : ''}`}>
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-amber-500" />
                        <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                          {currentDeck?.title}
                        </span>
                        <span className="text-xs font-bold text-slate-400">
                          · شريحة {currentSlideIndex + 1} من {currentDeck?.slides.length}
                        </span>
                      </div>

                      {/* Fullscreen Card Toggle for PPT */}
                      <button
                        type="button"
                        onClick={toggleCardFullscreen}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                          isCardFullscreen
                            ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                        }`}
                        title={isCardFullscreen ? 'تصغير مربع الشريحة' : 'ملء الشاشة لمربع الشريحة'}
                      >
                        {isCardFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        <span>{isCardFullscreen ? 'تصغير الشاشة' : 'ملء الشاشة'}</span>
                      </button>
                    </div>

                    {/* Slide Title */}
                    <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white leading-snug">
                      {currentPptxSlide.title}
                    </h1>

                    {/* Slide Subtitle */}
                    {currentPptxSlide.subtitle && (
                      <p className="text-base sm:text-lg font-bold text-amber-600 dark:text-amber-400">
                        {currentPptxSlide.subtitle}
                      </p>
                    )}

                    {/* Slide Custom Image (if extracted from PPTX) */}
                    {currentPptxSlide.imageUrl && (
                      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-center max-h-[380px]">
                        <img
                          src={currentPptxSlide.imageUrl}
                          alt={currentPptxSlide.title}
                          className="max-h-[380px] w-auto object-contain"
                        />
                      </div>
                    )}

                    {/* Bullet Points */}
                    {currentPptxSlide.bullets && currentPptxSlide.bullets.length > 0 && (
                      <div className="space-y-3 pt-2">
                        {currentPptxSlide.bullets.map((b, bIdx) => (
                          <div
                            key={bIdx}
                            className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60"
                          >
                            <span className="w-7 h-7 rounded-xl bg-amber-400 text-slate-950 font-black flex items-center justify-center shrink-0 text-xs">
                              {bIdx + 1}
                            </span>
                            <span className="text-sm sm:text-base font-bold leading-relaxed">{b}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Comparison Columns */}
                    {currentPptxSlide.comparison && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        <div className="bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-300 dark:border-emerald-800 rounded-2xl p-4 space-y-2">
                          <h3 className="font-black text-emerald-700 dark:text-emerald-400 text-sm">
                            {currentPptxSlide.comparison.leftTitle}
                          </h3>
                          <ul className="space-y-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                            {currentPptxSlide.comparison.leftItems.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <span className="text-emerald-500">•</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="bg-rose-50 dark:bg-rose-950/30 border-2 border-rose-300 dark:border-rose-800 rounded-2xl p-4 space-y-2">
                          <h3 className="font-black text-rose-700 dark:text-rose-400 text-sm">
                            {currentPptxSlide.comparison.rightTitle}
                          </h3>
                          <ul className="space-y-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                            {currentPptxSlide.comparison.rightItems.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <span className="text-rose-500">•</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* Formula Box */}
                    {currentPptxSlide.formulaBox && (
                      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700 text-slate-900 dark:text-amber-100 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 font-black flex items-center justify-center shrink-0">
                          ∑
                        </div>
                        <div className="font-bold text-sm sm:text-base leading-relaxed">
                          {currentPptxSlide.formulaBox}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. QUIZ QUESTION CARD */}
                {boardMode === 'quiz' && currentQuestion && (
                  <div className={`select-text ${isCardFullscreen ? 'max-w-7xl mx-auto' : ''}`}>
                    {/* Header Bar on the Question Card */}
                    <div className="bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 rounded-2xl p-4 mb-4 shadow-md flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/60 px-3 py-1 rounded-xl border border-amber-300 dark:border-amber-800">
                          {getCategoryKicker(currentQuestion.question_type)}
                        </span>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                          سؤال {currentSlideIndex + 1} من {totalSlides}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Reveal Answer Button */}
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedAnswers(prev => ({
                              ...prev,
                              [currentQuestion.id]: !prev[currentQuestion.id]
                            }))
                          }
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-xs ${
                            revealedAnswers[currentQuestion.id]
                              ? 'bg-emerald-500 text-white'
                              : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          }`}
                        >
                          {revealedAnswers[currentQuestion.id] ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>إخفاء الحل</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>كشف الإجابة النموذجية</span>
                            </>
                          )}
                        </button>

                        {/* Fullscreen Toggle Button */}
                        <button
                          type="button"
                          onClick={toggleCardFullscreen}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer border ${
                            isCardFullscreen
                              ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-500 shadow-sm'
                              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                          }`}
                          title={isCardFullscreen ? 'تصغير مربع الأسئلة للوضع العادي' : 'تكبير مربع الأسئلة لشاشة كاملة'}
                        >
                          {isCardFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                          <span>{isCardFullscreen ? 'تصغير الشاشة' : 'ملء الشاشة (Fullscreen)'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Question Content Layout: Smart 2-Column Split for Reading Passage, Centered for others */}
                    {currentQuestion.passage ? (
                      /* Reading Passage Available: Split side-by-side in fullscreen, stacked in normal */
                      <div className={isCardFullscreen ? "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" : "space-y-6"}>
                        {/* Right Column: Reading Passage */}
                        <div className={`${isCardFullscreen ? 'lg:col-span-6 xl:col-span-7' : ''} bg-white dark:bg-slate-900 border-2 border-amber-300 dark:border-amber-700 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4`}>
                          <div className="flex items-center justify-between border-b border-amber-200 dark:border-amber-800/60 pb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xl">📖</span>
                              <h3 className="text-base sm:text-lg font-black text-amber-950 dark:text-amber-300">
                                {currentQuestion.passage_title || 'نص القطعة القرائية'}
                              </h3>
                            </div>
                            {currentQuestion.passage_category && (
                              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                {currentQuestion.passage_category}
                              </span>
                            )}
                          </div>
                          <div className="text-sm sm:text-base leading-loose font-medium text-slate-800 dark:text-slate-100 space-y-3 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                            {currentQuestion.passage.split('\n').map((p: string, idx: number) => (
                              <p key={idx}>{p}</p>
                            ))}
                          </div>
                        </div>

                        {/* Left Column: Question Stem & Options */}
                        <div className={`${isCardFullscreen ? 'lg:col-span-6 xl:col-span-5' : ''} bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5`}>
                          <div className="text-xs font-black text-[#1777c5] dark:text-blue-400">
                            سؤال الاستيعاب #{currentSlideIndex + 1}
                          </div>

                          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-snug">
                            {currentQuestion.content}
                          </h2>

                          {/* Options */}
                          <div className="space-y-3 pt-1">
                            {currentQuestion.options.map((opt: string, optIdx: number) => {
                              const letters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                              const letter = letters[optIdx] || `${optIdx + 1}`;
                              const isSelected = selectedOptions[currentQuestion.id] === opt;
                              const isRevealed = Boolean(revealedAnswers[currentQuestion.id]);
                              const isCorrect = isAnswerCorrect(
                                opt,
                                currentQuestion.correct_answer,
                                currentQuestion.options
                              );

                              let cardStyle =
                                'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-amber-400';
                              if (isRevealed && isCorrect) {
                                cardStyle =
                                  'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950 dark:text-emerald-200';
                              } else if (isSelected) {
                                cardStyle =
                                  'bg-amber-50 dark:bg-amber-950/50 border-amber-500 ring-2 ring-amber-400/20';
                              }

                              return (
                                <div
                                  key={optIdx}
                                  onClick={() =>
                                    setSelectedOptions(prev => ({
                                      ...prev,
                                      [currentQuestion.id]: opt
                                    }))
                                  }
                                  className={`p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 transition-all cursor-pointer ${cardStyle}`}
                                >
                                  <div className="flex items-center gap-3">
                                    <span className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-black flex items-center justify-center shrink-0 text-sm">
                                      {letter}
                                    </span>
                                    <span className="text-sm sm:text-base font-bold">
                                      {cleanOptionText(opt)}
                                    </span>
                                  </div>
                                  {isRevealed && isCorrect && (
                                    <span className="bg-emerald-600 text-white px-2 py-0.5 rounded-lg text-xs font-black">
                                      ✓ نموذجية
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {/* Explanation */}
                          {revealedAnswers[currentQuestion.id] && currentQuestion.explanation && (
                            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs sm:text-sm text-slate-800 dark:text-amber-200 font-semibold space-y-1">
                              <span className="text-amber-800 dark:text-amber-400 font-black block">
                                توضيح وحل السؤال:
                              </span>
                              <p>{currentQuestion.explanation}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* Non-passage Questions: Full Width, Centered */
                      <div className="bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-800 rounded-3xl p-8 sm:p-10 shadow-2xl space-y-6 text-slate-900 dark:text-slate-100">
                        {/* Question Content */}
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-relaxed text-right">
                          {currentQuestion.content}
                        </h2>

                        {/* Options Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                          {currentQuestion.options.map((opt: string, optIdx: number) => {
                            const letters = ['أ', 'ب', 'ج', 'د', 'هـ'];
                            const letter = letters[optIdx] || `${optIdx + 1}`;
                            const isSelected = selectedOptions[currentQuestion.id] === opt;
                            const isRevealed = Boolean(revealedAnswers[currentQuestion.id]);
                            const isCorrect = isAnswerCorrect(
                              opt,
                              currentQuestion.correct_answer,
                              currentQuestion.options
                            );

                            let cardStyle =
                              'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-amber-400';
                            if (isRevealed && isCorrect) {
                              cardStyle =
                                'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950 dark:text-emerald-200';
                            } else if (isSelected) {
                              cardStyle =
                                'bg-amber-50 dark:bg-amber-950/50 border-amber-500 ring-2 ring-amber-400/20';
                            }

                            return (
                              <div
                                key={optIdx}
                                onClick={() =>
                                  setSelectedOptions(prev => ({
                                    ...prev,
                                    [currentQuestion.id]: opt
                                  }))
                                }
                                className={`p-4 rounded-2xl border-2 flex items-center justify-between gap-3 transition-all cursor-pointer ${cardStyle}`}
                              >
                                <div className="flex items-center gap-3">
                                  <span className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-black flex items-center justify-center shrink-0 text-base">
                                    {letter}
                                  </span>
                                  <span className="text-base sm:text-lg font-bold">
                                    {cleanOptionText(opt)}
                                  </span>
                                </div>
                                {isRevealed && isCorrect && (
                                  <span className="bg-emerald-600 text-white px-2 py-0.5 rounded-lg text-xs font-black">
                                    ✓ نموذجية
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Explanation */}
                        {revealedAnswers[currentQuestion.id] && currentQuestion.explanation && (
                          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs sm:text-sm text-slate-800 dark:text-amber-200 font-semibold space-y-1">
                            <span className="text-amber-800 dark:text-amber-400 font-black block">
                              توضيح وحل السؤال:
                            </span>
                            <p>{currentQuestion.explanation}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* STICKY NOTES INTERACTIVE OVERLAY */}
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: '0 0'
              }}
              className="absolute inset-0 pointer-events-none z-20"
            >
              {currentElements
                .filter(el => el.type === 'sticky')
                .map(sticky => (
                  <div
                    key={sticky.id}
                    style={{
                      left: `${sticky.x}px`,
                      top: `${sticky.y}px`,
                      width: `${sticky.width || 220}px`,
                      minHeight: `${sticky.height || 150}px`,
                      backgroundColor: sticky.noteColor || '#fef08a'
                    }}
                    className="absolute pointer-events-auto rounded-2xl p-3.5 shadow-xl border border-black/10 flex flex-col justify-between select-text"
                  >
                    <div className="flex items-center justify-between border-b border-black/10 pb-1.5 mb-2">
                      <div className="flex items-center gap-1">
                        {STICKY_NOTE_COLORS.map(c => (
                          <button
                            key={c.bg}
                            type="button"
                            onClick={() => {
                              setElementsBySlide(prev => ({
                                ...prev,
                                [currentSlideKey]: (prev[currentSlideKey] || []).map(item =>
                                  item.id === sticky.id ? { ...item, noteColor: c.bg } : item
                                )
                              }));
                            }}
                            style={{ backgroundColor: c.bg }}
                            className="w-3.5 h-3.5 rounded-full border border-black/20 hover:scale-110 transition cursor-pointer"
                            title={c.label}
                          />
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setElementsBySlide(prev => ({
                            ...prev,
                            [currentSlideKey]: (prev[currentSlideKey] || []).filter(
                              item => item.id !== sticky.id
                            )
                          }));
                        }}
                        className="text-black/40 hover:text-rose-600 transition text-xs font-bold cursor-pointer"
                        title="حذف الملاحظة"
                      >
                        ✕
                      </button>
                    </div>

                    <textarea
                      value={sticky.text || ''}
                      onChange={e => {
                        const val = e.target.value;
                        setElementsBySlide(prev => ({
                          ...prev,
                          [currentSlideKey]: (prev[currentSlideKey] || []).map(item =>
                            item.id === sticky.id ? { ...item, text: val } : item
                          )
                        }));
                      }}
                      placeholder="اكتب ملاحظة استراتيجية..."
                      className="w-full flex-1 bg-transparent border-none resize-none focus:outline-none text-xs sm:text-sm font-bold text-slate-900 leading-relaxed font-['Cairo',sans-serif]"
                      rows={4}
                    />
                  </div>
                ))}
            </div>

            {/* INTERACTIVE DRAWING CANVAS (ROUGHJS) */}
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => {
                setEraserCursorPos(null);
                handlePointerUp();
              }}
              onWheel={handleWheel}
              style={{
                cursor:
                  activeTool === 'hand'
                    ? isPanning
                      ? 'grabbing'
                      : 'grab'
                    : activeTool === 'selection'
                    ? 'default'
                    : activeTool === 'laser'
                    ? 'crosshair'
                    : activeTool === 'eraser'
                    ? 'cell'
                    : activeTool === 'text'
                    ? 'text'
                    : 'crosshair',
                touchAction: 'none'
              }}
              className="absolute inset-0 z-25 w-full h-full"
            />

            {/* INLINE TEXT ENTRY INPUT */}
            {textInputState && (
              <div
                style={{
                  left: `${textInputState.x * zoom + pan.x}px`,
                  top: `${textInputState.y * zoom + pan.y}px`
                }}
                className="absolute z-40 bg-white dark:bg-slate-900 border-2 border-amber-500 rounded-xl p-2 shadow-2xl flex items-center gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={textInputState.text}
                  onChange={e =>
                    setTextInputState(prev => (prev ? { ...prev, text: e.target.value } : null))
                  }
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      if (textInputState.text.trim()) {
                        saveNewElement({
                          id: `txt-${Date.now()}`,
                          type: 'text',
                          x: textInputState.x,
                          y: textInputState.y,
                          strokeColor,
                          fillColor: 'transparent',
                          fillStyle: 'none',
                          strokeWidth,
                          roughness: 0,
                          opacity: 1,
                          strokeStyle: 'solid',
                          seed: Math.floor(Math.random() * 1000),
                          text: textInputState.text,
                          fontSize: 22
                        });
                      }
                      setTextInputState(null);
                      if (!isToolLocked) setActiveTool('selection');
                    } else if (e.key === 'Escape') {
                      setTextInputState(null);
                    }
                  }}
                  placeholder="اكتب ملاحظة واضغط Enter..."
                  className="text-xs sm:text-sm px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 min-w-[200px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (textInputState.text.trim()) {
                      saveNewElement({
                        id: `txt-${Date.now()}`,
                        type: 'text',
                        x: textInputState.x,
                        y: textInputState.y,
                        strokeColor,
                        fillColor: 'transparent',
                        fillStyle: 'none',
                        strokeWidth,
                        roughness: 0,
                        opacity: 1,
                        strokeStyle: 'solid',
                        seed: Math.floor(Math.random() * 1000),
                        text: textInputState.text,
                        fontSize: 22
                      });
                    }
                    setTextInputState(null);
                    if (!isToolLocked) setActiveTool('selection');
                  }}
                  className="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-lg text-xs cursor-pointer"
                >
                  إدراج
                </button>
                <button
                  type="button"
                  onClick={() => setTextInputState(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* =================================================================== */}
          {/* EXCALIDRAW BOTTOM BAR: ZOOM, UNDO/REDO, EXPORT, CLEAR               */}
          {/* =================================================================== */}
          <footer className="absolute bottom-4 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
            {/* Left: Zoom & View Controls */}
            <div className="flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1 rounded-2xl shadow-xl pointer-events-auto text-xs">
              <button
                type="button"
                onClick={() => setZoom(prev => Math.max(0.3, prev - 0.1))}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="تصغير (-)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={resetView}
                className="px-2.5 py-1 font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                title="إعادة تعيين 100%"
              >
                {Math.round(zoom * 100)}%
              </button>

              <button
                type="button"
                onClick={() => setZoom(prev => Math.min(3.0, prev + 0.1))}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="تكبير (+)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

              <button
                type="button"
                onClick={resetView}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="إعادة ضبط العرض للمركز"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Right: Undo, Redo, Clear, Export */}
            <div className="flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-1 rounded-2xl shadow-xl pointer-events-auto text-xs">
              <button
                type="button"
                onClick={handleUndo}
                disabled={currentElements.length === 0}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                title="تراجع (Ctrl+Z)"
              >
                <Undo2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleRedo}
                disabled={!(redoBySlide[currentSlideKey] && redoBySlide[currentSlideKey].length > 0)}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                title="إعادة (Ctrl+Y)"
              >
                <Redo2 className="w-4 h-4" />
              </button>

              <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

              <button
                type="button"
                onClick={handleClearSlide}
                disabled={currentElements.length === 0}
                className="p-2 rounded-xl text-slate-500 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-30 cursor-pointer transition"
                title="مسح رسم هذه الشريحة"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleExportImage}
                className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="تصدير لقطة اللوحة كصورة PNG"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">تصدير صورة</span>
              </button>
            </div>
          </footer>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* KEYBOARD SHORTCUTS HELP MODAL                                         */}
      {/* ===================================================================== */}
      {showShortcutsModal && (
        <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-black text-slate-900 dark:text-white text-base flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-amber-500" />
                <span>اختصارات لوحة المفاتيح في السبورة</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>أداة التحريك (Pan)</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">1 أو مسافة + سحب</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>أداة التحديد والنقل (Selection)</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">2</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>مستطيل يدوي</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">3</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>معين</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">4</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>دائرة وبيضاوي</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">5</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>سهم توجيه</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">6</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>قلم رسم يدوي</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">8</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>ملاحظة لاصقة (Sticky Note)</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">S</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>مؤشر الليزر</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">L</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>تراجع / إعادة</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">Ctrl+Z / Ctrl+Y</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>ملء الشاشة لمربع الأسئلة</span>
                <kbd className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 rounded font-mono font-bold">F</kbd>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
                <span>تخصيص الأدوات والألوان</span>
                <kbd className="px-2 py-0.5 bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 rounded font-mono font-bold">P</kbd>
              </div>
              <div className="flex justify-between items-center py-1">
                <span>حذف العنصر المحدد</span>
                <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono font-bold">Delete أو Backspace</kbd>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowShortcutsModal(false)}
              className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl text-xs cursor-pointer transition"
            >
              فهمت ذلك
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
