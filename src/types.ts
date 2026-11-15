export type QuestionType = 
  | 'verbal_analogy' // تناظر لفظي
  | 'sentence_completion' // إكمال الجمل
  | 'contextual_error' // الخطأ السياقي
  | 'reading_comprehension' // استيعاب المقروء
  | 'quantitative' // كمي
  | 'general'; // عام

export interface Question {
  id: string;
  question_type: string;
  title: string;
  content: string;
  options: string[];
  explanation?: string;
  passage?: string;
  passage_title?: string;
  passage_category?: string;
  course_id?: string;
  created_by?: string;
  correct_answer: string;
  created_at?: string;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  password?: string; // empty means no password required
  maxAttempts: number; // 0 for unlimited, 1, 2, etc.
  showResultsImmediately: boolean; // true = show on submit, false = teacher must release
  resultsReleased: boolean; // teacher manual unlock switch
  showAnswerImmediatelyOnSelect?: boolean; // true = reveal right/wrong & explanation immediately upon choosing an option
  timeLimitMinutes: number; // 0 for no time limit
  questionIds: string[];
  randomizeOrder: boolean;
  createdAt: string;
}

export interface StudentSubmission {
  id: string;
  quizId: string;
  studentName: string;
  studentIdentifier: string; // unique browser/student ID
  attemptNumber: number;
  answers: Record<string, string>; // questionId -> selected answer string
  score: number;
  totalQuestions: number;
  percentage: number;
  durationSeconds: number;
  submittedAt: string;
  releasedToStudent: boolean;
}

export interface TeacherUser {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'teacher';
}

export interface PPTXTextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  fontSizePt?: number;
  color?: string;
  highlightColor?: string;
  fontFamily?: string;
}

export interface PPTXTextParagraph {
  runs: PPTXTextRun[];
  align?: 'left' | 'center' | 'right' | 'justify';
  rtl?: boolean;
  isBullet?: boolean;
  bulletChar?: string;
  bulletAutoNum?: boolean;
  bulletColor?: string;
  bulletSizePct?: number;
  level?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  lineHeight?: number;
  marginLeftPx?: number;
  indentPx?: number;
  isEmptySpacer?: boolean;
  spacerHeightPt?: number;
}

export interface PPTXTableCell {
  paragraphs: PPTXTextParagraph[];
  fillColor?: string;
  borderColor?: string;
  borderTop?: string;
  borderRight?: string;
  borderBottom?: string;
  borderLeft?: string;
  verticalAlign?: 'top' | 'middle' | 'bottom';
  colSpan?: number;
  rowSpan?: number;
  paddingPx?: { top: number; right: number; bottom: number; left: number };
}

export interface PPTXChartSeries {
  name: string;
  color: string;
  values: number[];
}

export interface PPTXChartData {
  chartType: 'bar' | 'column' | 'line' | 'pie' | 'doughnut';
  title?: string;
  categories: string[];
  series: PPTXChartSeries[];
}

export interface PPTXVisualElement {
  id: string;
  kind: 'shape' | 'image' | 'table' | 'connector' | 'chart';
  // Coordinates in percentage (0..100) of the slide width & height
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  flipH?: boolean;
  flipV?: boolean;
  // Shape styling
  shapeType?: string; // 'rect', 'roundRect', 'ellipse', 'triangle', 'rightArrow', 'line', 'custom', etc.
  customPathD?: string;
  customPathViewBox?: string;
  cornerRadiusPx?: number;
  cornerRadiusPct?: number;
  fillColor?: string;
  fillGradient?: string;
  fillGradientStops?: { color: string; offsetPct: number }[];
  fillGradientAngle?: number;
  fillGradientType?: 'linear' | 'radial';
  strokeColor?: string;
  strokeWidthPx?: number;
  strokeDash?: string;
  shadow?: boolean;
  // Text body inside shape
  paragraphs?: PPTXTextParagraph[];
  verticalAlign?: 'top' | 'middle' | 'bottom';
  paddingPx?: { top: number; right: number; bottom: number; left: number };
  wordWrap?: boolean;
  // Image properties
  imageSrc?: string;
  imageCrop?: { l: number; t: number; r: number; b: number };
  imageOpacity?: number;
  // Table properties
  tableRows?: PPTXTableCell[][];
  tableColWidthsPct?: number[];
  tableRowHeightsPct?: number[];
  tableRtl?: boolean;
  // Connector arrows & orientation
  headEnd?: boolean;
  tailEnd?: boolean;
  connectorPath?: 'h' | 'v' | 'diag_tl_br' | 'diag_bl_tr';
  // Chart properties
  chartData?: PPTXChartData;
}

export interface PPTXSlideBackground {
  color?: string;
  gradient?: string;
  imageSrc?: string;
}

export interface PPTXSlide {
  id: string;
  slideNumber: number;
  title: string;
  subTitle?: string;
  contentParagraphs: string[];
  bulletPoints?: string[];
  images?: string[]; // data URLs
  tables?: string[][][]; // array of tables, each table is rows x cells
  notes?: string;
  accentColor?: string;
  layout?: 'title' | 'content' | 'split' | 'hero' | 'table';
  // True PowerPoint visual representation
  background?: PPTXSlideBackground;
  elements?: PPTXVisualElement[];
}

export interface PPTXPresentation {
  id: string;
  title: string;
  fileName: string;
  slideCount: number;
  slides: PPTXSlide[];
  uploadedAt: string;
  // Logical slide canvas dimensions (derived from ppt/presentation.xml sldSz or PDF page viewport, default 960x540 for 16:9)
  slideWidth?: number;
  slideHeight?: number;
  // Source format for smart native rendering ('pdf' renders 1:1 via pdfjs-dist, 'images' via full-bleed slides, 'pptx' via OOXML engine)
  sourceType?: 'builtin' | 'pptx' | 'pdf' | 'images';
  // True when the original binary ArrayBuffer (.pdf / .pptx) is stored in memory / IndexedDB
  hasRawBinary?: boolean;
}

