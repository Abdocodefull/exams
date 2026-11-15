import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PPTXSlide, PPTXVisualElement, PPTXTextParagraph, PPTXChartData } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PowerPointSlideRendererProps {
  slide: PPTXSlide;
  slideWidth?: number;
  slideHeight?: number;
  zoomLevel?: number;
  rawBuffer?: ArrayBuffer | null;
  slideIndex?: number;
  sourceType?: 'builtin' | 'pptx' | 'pdf' | 'images';
}

const SPECIAL_SVG_SHAPES = new Set([
  'triangle',
  'rtTriangle',
  'diamond',
  'parallelogram',
  'trapezoid',
  'pentagon',
  'homePlate',
  'chevron',
  'hexagon',
  'octagon',
  'rightArrow',
  'leftArrow',
  'upArrow',
  'downArrow',
  'leftRightArrow',
  'notchedRightArrow',
  'star4',
  'star5',
  'star6',
  'plus',
  'mathPlus',
  'mathMinus',
  'mathEqual',
  'cloud',
  'donut',
  'snip1Rect',
  'snip2SameRect'
]);

/**
 * Renders SVG geometry for PowerPoint preset shapes with real multi-stop gradients
 */
const ShapeGeometrySVG: React.FC<{
  el: PPTXVisualElement;
}> = ({ el }) => {
  const shape = el.shapeType || 'rect';
  const fill = el.fillGradientStops?.length ? undefined : el.fillColor || 'transparent';
  const stroke = el.strokeColor || 'none';
  const strokeW = el.strokeWidthPx || 1;
  const gradId = `grad_${el.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  let pathD = el.customPathD || '';
  const viewBox = el.customPathViewBox || '0 0 100 100';
  let fillRule: 'evenodd' | 'nonzero' = 'nonzero';

  if (!pathD) {
    if (shape === 'triangle') {
      pathD = 'M 50 0 L 100 100 L 0 100 Z';
    } else if (shape === 'rtTriangle') {
      pathD = 'M 0 0 L 100 100 L 0 100 Z';
    } else if (shape === 'diamond') {
      pathD = 'M 50 0 L 100 50 L 50 100 L 0 50 Z';
    } else if (shape === 'parallelogram') {
      pathD = 'M 15 0 L 100 0 L 85 100 L 0 100 Z';
    } else if (shape === 'trapezoid') {
      pathD = 'M 15 0 L 85 0 L 100 100 L 0 100 Z';
    } else if (shape === 'pentagon' || shape === 'homePlate') {
      pathD = 'M 0 0 L 82 0 L 100 50 L 82 100 L 0 100 Z';
    } else if (shape === 'chevron') {
      pathD = 'M 0 0 L 82 0 L 100 50 L 82 100 L 0 100 L 18 50 Z';
    } else if (shape === 'hexagon') {
      pathD = 'M 18 0 L 82 0 L 100 50 L 82 100 L 18 100 L 0 50 Z';
    } else if (shape === 'octagon') {
      pathD = 'M 29 0 L 71 0 L 100 29 L 100 71 L 71 100 L 29 100 L 0 71 L 0 29 Z';
    } else if (shape === 'rightArrow') {
      pathD = 'M 0 25 L 65 25 L 65 0 L 100 50 L 65 100 L 65 75 L 0 75 Z';
    } else if (shape === 'notchedRightArrow') {
      pathD = 'M 0 25 L 65 25 L 65 0 L 100 50 L 65 100 L 65 75 L 0 75 L 15 50 Z';
    } else if (shape === 'leftArrow') {
      pathD = 'M 100 25 L 35 25 L 35 0 L 0 50 L 35 100 L 35 75 L 100 75 Z';
    } else if (shape === 'upArrow') {
      pathD = 'M 25 100 L 25 35 L 0 35 L 50 0 L 100 35 L 75 35 L 75 100 Z';
    } else if (shape === 'downArrow') {
      pathD = 'M 25 0 L 25 65 L 0 65 L 50 100 L 100 65 L 75 65 L 75 0 Z';
    } else if (shape === 'leftRightArrow') {
      pathD = 'M 0 50 L 25 0 L 25 25 L 75 25 L 75 0 L 100 50 L 75 100 L 75 75 L 25 75 L 25 100 Z';
    } else if (shape === 'plus' || shape === 'mathPlus') {
      pathD = 'M 33 0 L 67 0 L 67 33 L 100 33 L 100 67 L 67 67 L 67 100 L 33 100 L 33 67 L 0 67 L 0 33 L 33 33 Z';
    } else if (shape === 'mathMinus') {
      pathD = 'M 0 35 L 100 35 L 100 65 L 0 65 Z';
    } else if (shape === 'mathEqual') {
      pathD = 'M 0 20 L 100 20 L 100 42 L 0 42 Z M 0 58 L 100 58 L 100 80 L 0 80 Z';
    } else if (shape === 'star4') {
      pathD = 'M 50 0 L 63 37 L 100 50 L 63 63 L 50 100 L 37 63 L 0 50 L 37 37 Z';
    } else if (shape === 'star5') {
      pathD = 'M 50 0 L 61 35 L 98 35 L 68 57 L 79 91 L 50 70 L 21 91 L 32 57 L 2 35 L 39 35 Z';
    } else if (shape === 'star6') {
      pathD = 'M 50 0 L 64 25 L 93 25 L 78 50 L 93 75 L 64 75 L 50 100 L 36 75 L 7 75 L 22 50 L 7 25 L 36 25 Z';
    } else if (shape === 'snip1Rect') {
      pathD = 'M 0 0 L 82 0 L 100 18 L 100 100 L 0 100 Z';
    } else if (shape === 'snip2SameRect') {
      pathD = 'M 15 0 L 85 0 L 100 18 L 100 100 L 0 100 L 0 18 Z';
    } else if (shape === 'cloud') {
      pathD =
        'M 25 82 C 11 82 2 72 2 59 C 2 48 9 39 19 36 C 21 20 34 8 50 8 C 65 8 78 18 81 33 C 91 36 98 46 98 58 C 98 72 88 82 74 82 Z';
    } else if (shape === 'donut') {
      pathD =
        'M 50 0 A 50 50 0 1 0 50 100 A 50 50 0 1 0 50 0 Z M 50 25 A 25 25 0 1 1 50 75 A 25 25 0 1 1 50 25 Z';
      fillRule = 'evenodd';
    }
  }

  if (!pathD) return null;

  const stops = el.fillGradientStops;
  const angleRad = (((el.fillGradientAngle ?? 180) - 90) * Math.PI) / 180;
  const x1 = `${Math.round(50 - Math.cos(angleRad) * 50)}%`;
  const y1 = `${Math.round(50 - Math.sin(angleRad) * 50)}%`;
  const x2 = `${Math.round(50 + Math.cos(angleRad) * 50)}%`;
  const y2 = `${Math.round(50 + Math.sin(angleRad) * 50)}%`;

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none"
    >
      {stops && stops.length > 0 && (
        <defs>
          {el.fillGradientType === 'radial' ? (
            <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
              {stops.map((st, idx) => (
                <stop key={idx} offset={`${st.offsetPct}%`} stopColor={st.color} />
              ))}
            </radialGradient>
          ) : (
            <linearGradient id={gradId} x1={x1} y1={y1} x2={x2} y2={y2}>
              {stops.map((st, idx) => (
                <stop key={idx} offset={`${st.offsetPct}%`} stopColor={st.color} />
              ))}
            </linearGradient>
          )}
        </defs>
      )}
      <path
        d={pathD}
        fill={stops && stops.length > 0 ? `url(#${gradId})` : fill}
        fillRule={fillRule}
        stroke={stroke}
        strokeWidth={strokeW}
        strokeDasharray={
          el.strokeDash === 'dashed' ? '6,4' : el.strokeDash === 'dotted' ? '2,3' : undefined
        }
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};

/**
 * Renders PowerPoint embedded charts (Bar, Column, Line, Pie, Doughnut) as crisp SVG
 */
const ChartElementSVG: React.FC<{ chart: PPTXChartData }> = ({ chart }) => {
  const { chartType, title, categories, series } = chart;
  const allVals = series.flatMap(s => s.values);
  const maxVal = Math.max(1, ...allVals);

  if (chartType === 'pie' || chartType === 'doughnut') {
    const vals = series[0]?.values || [];
    const total = vals.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    const colors = ['#4472c4', '#ed7d31', '#a5a5a5', '#ffc000', '#5b9bd5', '#70ad47'];
    let accAngle = -Math.PI / 2;
    const cx = 140;
    const cy = 115;
    const r = 82;

    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-white/80 rounded p-2">
        {title && <div className="text-xs font-bold text-slate-800 mb-1 truncate max-w-full">{title}</div>}
        <svg viewBox="0 0 380 230" className="w-full h-full">
          {vals.map((v, idx) => {
            const sliceAngle = (Math.max(0, v) / total) * Math.PI * 2;
            const x1 = cx + r * Math.cos(accAngle);
            const y1 = cy + r * Math.sin(accAngle);
            accAngle += sliceAngle;
            const x2 = cx + r * Math.cos(accAngle);
            const y2 = cy + r * Math.sin(accAngle);
            const largeArc = sliceAngle > Math.PI ? 1 : 0;
            const d =
              sliceAngle >= Math.PI * 1.999
                ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
                : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
            return <path key={idx} d={d} fill={colors[idx % colors.length]} stroke="#ffffff" strokeWidth="1.5" />;
          })}
          {chartType === 'doughnut' && <circle cx={cx} cy={cy} r={r * 0.48} fill="#ffffff" />}
          {categories.slice(0, 7).map((cat, idx) => (
            <g key={idx} transform={`translate(245, ${30 + idx * 24})`}>
              <rect width="12" height="12" rx="2" fill={colors[idx % colors.length]} />
              <text x="18" y="10" fontSize="11" fill="#334155">
                {cat.slice(0, 14)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    );
  }

  // Column / Bar / Line SVG chart
  const w = 400;
  const h = 230;
  const padL = chartType === 'bar' ? 76 : 42;
  const padR = 16;
  const padT = title ? 32 : 16;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const catCount = Math.max(1, categories.length);
  const serCount = Math.max(1, series.length);

  if (chartType === 'bar') {
    return (
      <div className="w-full h-full flex flex-col bg-white/85 rounded p-1.5">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full">
          {title && (
            <text x={w / 2} y="18" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#1e293b">
              {title}
            </text>
          )}
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
            const x = padL + plotW * t;
            return (
              <g key={i}>
                <line x1={x} y1={padT} x2={x} y2={h - padB} stroke="#e2e8f0" strokeWidth="1" />
                <text x={x} y={h - padB + 14} textAnchor="middle" fontSize="9" fill="#64748b">
                  {Math.round(maxVal * t)}
                </text>
              </g>
            );
          })}
          {categories.map((cat, cIdx) => {
            const groupH = plotH / catCount;
            const barH = Math.max(4, (groupH * 0.72) / serCount);
            const groupStartY = padT + cIdx * groupH + groupH * 0.14;
            return (
              <g key={cIdx}>
                <text
                  x={padL - 6}
                  y={padT + (cIdx + 0.5) * groupH + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#475569"
                >
                  {cat.slice(0, 14)}
                </text>
                {series.map((ser, sIdx) => {
                  const val = ser.values[cIdx] ?? 0;
                  const barW = (Math.max(0, val) / maxVal) * plotW;
                  const y = groupStartY + sIdx * barH;
                  return <rect key={sIdx} x={padL} y={y} width={barW} height={barH - 1} fill={ser.color} rx="1" />;
                })}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-white/85 rounded p-1.5">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full">
        {title && (
          <text x={w / 2} y="18" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#1e293b">
            {title}
          </text>
        )}
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#e2e8f0" strokeWidth="1" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="9" fill="#64748b">
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}

        {chartType === 'line' ? (
          series.map((ser, sIdx) => {
            const pts = categories.map((_, cIdx) => {
              const x = padL + ((cIdx + 0.5) / catCount) * plotW;
              const val = ser.values[cIdx] ?? 0;
              const y = padT + plotH * (1 - Math.max(0, val) / maxVal);
              return `${x},${y}`;
            });
            return (
              <g key={sIdx}>
                <polyline fill="none" stroke={ser.color} strokeWidth="2.5" points={pts.join(' ')} />
                {categories.map((_, cIdx) => {
                  const x = padL + ((cIdx + 0.5) / catCount) * plotW;
                  const val = ser.values[cIdx] ?? 0;
                  const y = padT + plotH * (1 - Math.max(0, val) / maxVal);
                  return <circle key={cIdx} cx={x} cy={y} r="3.5" fill={ser.color} />;
                })}
              </g>
            );
          })
        ) : (
          categories.map((_, cIdx) => {
            const groupW = plotW / catCount;
            const barW = Math.max(4, (groupW * 0.72) / serCount);
            const groupStartX = padL + cIdx * groupW + groupW * 0.14;
            return series.map((ser, sIdx) => {
              const val = ser.values[cIdx] ?? 0;
              const barH = (Math.max(0, val) / maxVal) * plotH;
              const x = groupStartX + sIdx * barW;
              const y = padT + plotH - barH;
              return <rect key={`${cIdx}_${sIdx}`} x={x} y={y} width={barW - 1} height={barH} fill={ser.color} rx="1" />;
            });
          })
        )}

        {/* X Axis Labels */}
        {categories.map((cat, cIdx) => {
          const x = padL + ((cIdx + 0.5) / catCount) * plotW;
          return (
            <text key={cIdx} x={x} y={h - 14} textAnchor="middle" fontSize="9.5" fill="#475569">
              {cat.slice(0, 12)}
            </text>
          );
        })}
      </svg>
    </div>
  );
};

const renderParagraphs = (paragraphs: PPTXTextParagraph[]) => {
  let autoNumCounter = 0;

  return paragraphs.map((p, pIdx) => {
    if (p.isEmptySpacer) {
      return (
        <div
          key={pIdx}
          style={{
            height: `${p.spacerHeightPt || 12}px`,
            marginTop: p.spaceBeforePt ? `${p.spaceBeforePt}px` : undefined,
            marginBottom: p.spaceAfterPt ? `${p.spaceAfterPt}px` : undefined
          }}
        />
      );
    }

    if (p.bulletAutoNum) {
      autoNumCounter += 1;
    } else {
      autoNumCounter = 0;
    }

    const dir = p.rtl ? 'rtl' : 'ltr';
    const textAlign = p.align || (p.rtl ? 'right' : 'left');
    const spaceBef = p.spaceBeforePt ? `${p.spaceBeforePt}px` : undefined;
    const spaceAft = p.spaceAfterPt !== undefined ? `${p.spaceAfterPt}px` : undefined;
    const indentPad =
      p.marginLeftPx !== undefined && p.marginLeftPx > 0
        ? `${p.marginLeftPx}px`
        : p.level
        ? `${p.level * 16}px`
        : undefined;
    const textIndent = p.indentPx && p.indentPx < 0 ? `${p.indentPx}px` : undefined;
    const firstRunSz = p.runs.find(r => r.fontSizePt)?.fontSizePt || 16;
    const bulletSz = p.bulletSizePct ? Math.round((firstRunSz * p.bulletSizePct) / 100) : firstRunSz;

    return (
      <div
        key={pIdx}
        dir={dir}
        style={{
          textAlign,
          marginTop: spaceBef,
          marginBottom: spaceAft,
          paddingInlineStart: indentPad,
          textIndent,
          lineHeight: p.lineHeight ?? 1.18,
          unicodeBidi: 'embed'
        }}
        className="break-words"
      >
        {p.isBullet && (
          <span
            style={{
              color: p.bulletColor || p.runs[0]?.color || 'inherit',
              fontSize: `${bulletSz}px`
            }}
            className="inline-block me-2 font-bold select-none"
          >
            {p.bulletAutoNum ? `${autoNumCounter}.` : p.bulletChar || '•'}
          </span>
        )}
        {p.runs.map((run, rIdx) => {
          if (run.text === '\n') {
            return <br key={rIdx} />;
          }
          const fontSizePx = run.fontSizePt ? Number(run.fontSizePt.toFixed(1)) : 16;
          return (
            <span
              key={rIdx}
              style={{
                fontSize: `${fontSizePx}px`,
                fontWeight: run.bold ? 700 : 400,
                fontStyle: run.italic ? 'italic' : 'normal',
                textDecoration:
                  [run.underline ? 'underline' : '', run.strike ? 'line-through' : '']
                    .filter(Boolean)
                    .join(' ') || 'none',
                color: run.color || 'inherit',
                backgroundColor: run.highlightColor || undefined,
                paddingInline: run.highlightColor ? '2px' : undefined,
                borderRadius: run.highlightColor ? '2px' : undefined,
                fontFamily: run.fontFamily
                  ? `"${run.fontFamily}", "IBM Plex Sans Arabic", "Tajawal", sans-serif`
                  : undefined
              }}
            >
              {run.text}
            </span>
          );
        })}
      </div>
    );
  });
};

export const PowerPointSlideRenderer: React.FC<PowerPointSlideRendererProps> = ({
  slide,
  slideWidth = 960,
  slideHeight = 540,
  zoomLevel = 100,
  rawBuffer = null,
  slideIndex = 0,
  sourceType = 'pptx'
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const [fitScale, setFitScale] = useState<number>(1);
  const [nativeSize, setNativeSize] = useState<{ w: number; h: number }>({
    w: slideWidth,
    h: slideHeight
  });
  const [pdfReady, setPdfReady] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<boolean>(false);

  const isPdfMode = Boolean(sourceType === 'pdf' && rawBuffer && !pdfError);
  const effectiveW = isPdfMode ? nativeSize.w : slideWidth;
  const effectiveH = isPdfMode ? nativeSize.h : slideHeight;

  useEffect(() => {
    setNativeSize({ w: slideWidth, h: slideHeight });
  }, [slideWidth, slideHeight]);

  // Load PDF document once per rawBuffer when sourceType === 'pdf'
  useEffect(() => {
    if (sourceType !== 'pdf' || !rawBuffer) {
      setPdfReady(false);
      setPdfError(false);
      return;
    }

    let cancelled = false;
    setPdfReady(false);
    setPdfError(false);

    const loadingTask = pdfjsLib.getDocument({ data: rawBuffer.slice(0) });
    loadingTask.promise
      .then(doc => {
        if (cancelled) {
          doc.cleanup().catch(() => {});
          loadingTask.destroy().catch(() => {});
          return;
        }
        pdfDocRef.current = doc;
        setPdfReady(true);
      })
      .catch(err => {
        if (cancelled) return;
        console.warn('PDF.js failed to load presentation:', err);
        setPdfError(true);
      });

    return () => {
      cancelled = true;
      try {
        renderTaskRef.current?.cancel();
      } catch {}
      renderTaskRef.current = null;
      const doc = pdfDocRef.current;
      pdfDocRef.current = null;
      if (doc) {
        doc.cleanup().catch(() => {});
      }
      loadingTask.destroy().catch(() => {});
    };
  }, [sourceType, rawBuffer]);

  // Render crisp HiDPI PDF page onto canvas whenever slideIndex changes
  useEffect(() => {
    if (!isPdfMode || !pdfReady || !pdfDocRef.current || !canvasRef.current) {
      return;
    }

    let cancelled = false;
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    const pageNum = Math.max(1, Math.min(pdf.numPages, slideIndex + 1));

    const renderPage = async () => {
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {}
          renderTaskRef.current = null;
        }

        const page = await pdf.getPage(pageNum);
        if (cancelled) return;

        const baseVp = page.getViewport({ scale: 1 });
        const logicalW = Math.max(320, Math.round(baseVp.width));
        const logicalH = Math.max(240, Math.round(baseVp.height));
        setNativeSize({ w: logicalW, h: logicalH });

        // Render at high resolution (2x-2.5x) so slides stay crystal clear in Fullscreen
        const renderScale = Math.min(2.5, Math.max(2, window.devicePixelRatio || 2));
        const hiResVp = page.getViewport({ scale: renderScale });

        canvas.width = Math.floor(hiResVp.width);
        canvas.height = Math.floor(hiResVp.height);
        canvas.style.width = `${logicalW}px`;
        canvas.style.height = `${logicalH}px`;

        const task = page.render({
          canvas,
          viewport: hiResVp
        });
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled && renderTaskRef.current === task) {
          renderTaskRef.current = null;
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.name : '';
        if (!cancelled && msg !== 'RenderingCancelledException') {
          console.warn('PDF.js page render error:', err);
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
    };
  }, [isPdfMode, pdfReady, slideIndex]);

  useEffect(() => {
    const updateScale = () => {
      const container = wrapperRef.current;
      if (!container) return;
      // Use clientWidth / clientHeight so parent CSS transform (zoomLevel) doesn't double-scale!
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      const scaleX = w / effectiveW;
      const scaleY = h / effectiveH;
      setFitScale(Math.min(scaleX, scaleY));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    if (wrapperRef.current) observer.observe(wrapperRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [effectiveW, effectiveH]);

  const bgStyle: React.CSSProperties = {
    backgroundColor: slide.background?.color || '#ffffff',
    backgroundImage: slide.background?.imageSrc
      ? `url(${slide.background.imageSrc})`
      : slide.background?.gradient || undefined,
    backgroundSize: '100% 100%',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat'
  };

  const finalScale = fitScale * (zoomLevel / 100);

  const renderImageInner = (el: PPTXVisualElement) => {
    if (!el.imageSrc) return null;
    if (el.imageCrop) {
      const { l, t, r, b } = el.imageCrop;
      const visW = Math.max(2, 100 - l - r);
      const visH = Math.max(2, 100 - t - b);
      return (
        <img
          src={el.imageSrc}
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            maxWidth: 'none',
            width: `${(100 / visW) * 100}%`,
            height: `${(100 / visH) * 100}%`,
            left: `${-(l / visW) * 100}%`,
            top: `${-(t / visH) * 100}%`,
            opacity: el.imageOpacity
          }}
        />
      );
    }
    return (
      <img
        src={el.imageSrc}
        alt=""
        draggable={false}
        style={{ opacity: el.imageOpacity }}
        className="w-full h-full object-fill"
      />
    );
  };

  return (
    <div
      ref={wrapperRef}
      className="w-full h-full flex items-center justify-center overflow-hidden relative"
    >
      {/* Scaled exact-proportion PowerPoint Slide Stage */}
      <div
        dir="ltr"
        style={{
          width: `${effectiveW}px`,
          height: `${effectiveH}px`,
          transform: `scale(${finalScale})`,
          transformOrigin: 'center center',
          ...(isPdfMode ? { backgroundColor: '#ffffff' } : bgStyle)
        }}
        className={`relative shrink-0 shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden rounded-lg border border-black/15 font-['IBM_Plex_Sans_Arabic','Tajawal',sans-serif] ${
          isPdfMode || sourceType === 'images' ? 'select-none pointer-events-none' : 'select-text'
        }`}
      >
        {isPdfMode ? (
          <div className="relative w-full h-full overflow-hidden bg-white">
            <canvas
              ref={canvasRef}
              style={{
                width: `${effectiveW}px`,
                height: `${effectiveH}px`,
                display: 'block'
              }}
            />
            {!pdfReady && (
              <div
                dir="rtl"
                className="absolute inset-0 flex items-center justify-center bg-white/85 backdrop-blur-xs text-slate-700 text-sm font-semibold"
              >
                جارٍ تجهيز عرض الشريحة بدقة عالية...
              </div>
            )}
          </div>
        ) : slide.elements && slide.elements.length > 0 ? (
          slide.elements.map(el => {
            const transforms: string[] = [];
            if (el.rotation) transforms.push(`rotate(${el.rotation}deg)`);
            if (el.flipH) transforms.push('scaleX(-1)');
            if (el.flipV) transforms.push('scaleY(-1)');

            const baseBoxStyle: React.CSSProperties = {
              position: 'absolute',
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.w}%`,
              height: `${el.h}%`,
              transform: transforms.length ? transforms.join(' ') : undefined,
              transformOrigin: 'center center'
            };

            // 1. IMAGE ELEMENT
            if (el.kind === 'image' && el.imageSrc) {
              const isOval = el.shapeType === 'ellipse';
              return (
                <div
                  key={el.id}
                  style={{
                    ...baseBoxStyle,
                    borderRadius: isOval ? '50%' : el.shapeType === 'roundRect' ? '12px' : undefined,
                    border: el.strokeColor
                      ? `${el.strokeWidthPx || 1}px solid ${el.strokeColor}`
                      : undefined,
                    overflow: 'hidden'
                  }}
                >
                  {renderImageInner(el)}
                </div>
              );
            }

            // 2. CONNECTOR / LINE ELEMENT (Non-stretched proportional SVG viewBox)
            if (el.kind === 'connector') {
              const strokeColor = el.strokeColor || '#334155';
              const strokeW = el.strokeWidthPx || 1.5;
              const markerId = `arrow_${el.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
              const pxW = Math.max(8, (el.w / 100) * slideWidth);
              const pxH = Math.max(8, (el.h / 100) * slideHeight);

              let x1 = 0,
                y1 = 0,
                x2 = pxW,
                y2 = pxH;
              if (el.connectorPath === 'h') {
                x1 = 0;
                y1 = pxH / 2;
                x2 = pxW;
                y2 = pxH / 2;
              } else if (el.connectorPath === 'v') {
                x1 = pxW / 2;
                y1 = 0;
                x2 = pxW / 2;
                y2 = pxH;
              } else if (el.connectorPath === 'diag_bl_tr') {
                x1 = 0;
                y1 = pxH;
                x2 = pxW;
                y2 = 0;
              }

              return (
                <svg
                  key={el.id}
                  viewBox={`0 0 ${pxW} ${pxH}`}
                  style={baseBoxStyle}
                  className="overflow-visible pointer-events-none"
                >
                  <defs>
                    <marker
                      id={markerId}
                      markerWidth="8"
                      markerHeight="8"
                      refX="6"
                      refY="3"
                      orient="auto"
                    >
                      <path d="M0,0 L0,6 L7,3 z" fill={strokeColor} />
                    </marker>
                  </defs>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={strokeColor}
                    strokeWidth={strokeW}
                    strokeDasharray={
                      el.strokeDash === 'dashed'
                        ? '6,4'
                        : el.strokeDash === 'dotted'
                        ? '2,3'
                        : undefined
                    }
                    markerEnd={el.tailEnd ? `url(#${markerId})` : undefined}
                    markerStart={el.headEnd ? `url(#${markerId})` : undefined}
                  />
                </svg>
              );
            }

            // 3. CHART ELEMENT
            if (el.kind === 'chart' && el.chartData) {
              return (
                <div key={el.id} style={baseBoxStyle} className="overflow-hidden">
                  <ChartElementSVG chart={el.chartData} />
                </div>
              );
            }

            // 4. TABLE ELEMENT
            if (el.kind === 'table' && el.tableRows) {
              return (
                <div key={el.id} style={baseBoxStyle} className="overflow-hidden">
                  <table
                    dir={el.tableRtl ? 'rtl' : 'ltr'}
                    className="w-full h-full border-collapse table-fixed"
                  >
                    {el.tableColWidthsPct && el.tableColWidthsPct.length > 0 && (
                      <colgroup>
                        {el.tableColWidthsPct.map((wPct, idx) => (
                          <col key={idx} style={{ width: `${wPct}%` }} />
                        ))}
                      </colgroup>
                    )}
                    <tbody>
                      {el.tableRows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          style={{
                            height: el.tableRowHeightsPct?.[rIdx]
                              ? `${el.tableRowHeightsPct[rIdx]}%`
                              : undefined
                          }}
                        >
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              colSpan={cell.colSpan}
                              rowSpan={cell.rowSpan}
                              style={{
                                backgroundColor:
                                  cell.fillColor || (rIdx % 2 === 0 ? '#ffffff' : '#f8fafc'),
                                verticalAlign: cell.verticalAlign || 'middle',
                                borderTop: cell.borderTop || `1px solid ${cell.borderColor || '#cbd5e1'}`,
                                borderRight: cell.borderRight || `1px solid ${cell.borderColor || '#cbd5e1'}`,
                                borderBottom: cell.borderBottom || `1px solid ${cell.borderColor || '#cbd5e1'}`,
                                borderLeft: cell.borderLeft || `1px solid ${cell.borderColor || '#cbd5e1'}`,
                                paddingTop: cell.paddingPx?.top ?? 4,
                                paddingRight: cell.paddingPx?.right ?? 6,
                                paddingBottom: cell.paddingPx?.bottom ?? 4,
                                paddingLeft: cell.paddingPx?.left ?? 6
                              }}
                            >
                              {renderParagraphs(cell.paragraphs)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }

            // 5. SHAPE / TEXTBOX ELEMENT
            const isSpecialSvg = Boolean(
              el.customPathD || (el.shapeType && SPECIAL_SVG_SHAPES.has(el.shapeType))
            );
            const isEllipse = el.shapeType === 'ellipse';
            const isRoundRect =
              el.shapeType === 'roundRect' ||
              el.shapeType === 'round1Rect' ||
              el.shapeType === 'round2SameRect';
            const isLineShape = el.shapeType === 'line' || el.shapeType === 'straightConnector1';

            if (isLineShape) {
              return (
                <div
                  key={el.id}
                  style={{
                    ...baseBoxStyle,
                    borderTop: `${el.strokeWidthPx || 1.5}px ${el.strokeDash || 'solid'} ${
                      el.strokeColor || '#334155'
                    }`
                  }}
                />
              );
            }

            const justifyContent =
              el.verticalAlign === 'middle'
                ? 'center'
                : el.verticalAlign === 'bottom'
                ? 'flex-end'
                : 'flex-start';

            const borderRadius = isEllipse
              ? '50%'
              : isRoundRect
              ? `${el.cornerRadiusPx ?? Math.max(6, el.cornerRadiusPct || 10)}px`
              : undefined;

            return (
              <div
                key={el.id}
                style={{
                  ...baseBoxStyle,
                  backgroundColor: !isSpecialSvg ? el.fillColor : undefined,
                  backgroundImage: !isSpecialSvg ? el.fillGradient : undefined,
                  border:
                    !isSpecialSvg && el.strokeColor
                      ? `${el.strokeWidthPx || 1}px ${el.strokeDash || 'solid'} ${el.strokeColor}`
                      : undefined,
                  borderRadius,
                  boxShadow:
                    !isSpecialSvg && el.shadow
                      ? '0 4px 12px rgba(15, 23, 42, 0.14)'
                      : undefined,
                  paddingTop: el.paddingPx?.top ?? 4,
                  paddingRight: el.paddingPx?.right ?? 7,
                  paddingBottom: el.paddingPx?.bottom ?? 4,
                  paddingLeft: el.paddingPx?.left ?? 7,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent,
                  overflow: el.imageSrc ? 'hidden' : undefined
                }}
              >
                {el.imageSrc && (
                  <div className="absolute inset-0 pointer-events-none" style={{ borderRadius }}>
                    {renderImageInner(el)}
                  </div>
                )}
                {isSpecialSvg && <ShapeGeometrySVG el={el} />}
                {el.paragraphs && el.paragraphs.length > 0 && (
                  <div
                    className={`relative z-10 w-full ${
                      el.wordWrap === false ? 'whitespace-nowrap' : ''
                    }`}
                  >
                    {renderParagraphs(el.paragraphs)}
                  </div>
                )}
              </div>
            );
          })
        ) : slide.background?.imageSrc ? (
          <div className="w-full h-full" />
        ) : (
          <div dir="rtl" className="w-full h-full p-12 flex flex-col justify-between bg-white text-slate-900">
            <div>
              <h1 className="text-3xl font-bold mb-2">{slide.title}</h1>
              {slide.subTitle && <p className="text-base text-slate-500 mb-6">{slide.subTitle}</p>}
              <div className="space-y-3">
                {slide.contentParagraphs?.map((p, i) => (
                  <p key={i} className="text-lg">
                    {p}
                  </p>
                ))}
                {slide.bulletPoints && slide.bulletPoints.length > 0 && (
                  <ul className="space-y-2 list-disc list-inside text-lg">
                    {slide.bulletPoints.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
