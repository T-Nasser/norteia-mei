import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, PenTool, Sparkles } from 'lucide-react';
import { sanitizeSvgSignaturePath } from '@/lib/security';

const VIEWBOX_W = 320;
const VIEWBOX_H = 96;
const LS_RUBRICA_KEY = 'norteia:rubrica-vetor';

function round1(n) {
  return Math.round(n * 10) / 10;
}

function strokesToPath(strokes) {
  const parts = [];
  for (const stroke of strokes) {
    if (!stroke.length) continue;
    parts.push(`M ${round1(stroke[0].x)} ${round1(stroke[0].y)}`);
    for (let i = 1; i < stroke.length; i++) {
      parts.push(`L ${round1(stroke[i].x)} ${round1(stroke[i].y)}`);
    }
  }
  return parts.join(' ');
}

function readSavedSignature() {
  try {
    return sanitizeSvgSignaturePath(window.localStorage.getItem(LS_RUBRICA_KEY) || '');
  } catch {
    return '';
  }
}

function saveSignatureLocally(pathStr) {
  try {
    if (pathStr) {
      window.localStorage.setItem(LS_RUBRICA_KEY, pathStr);
    }
  } catch {
    // Ignora falha em navegação privada
  }
}

export function SignatureCanvas({ value, onChange }) {
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const strokesRef = useRef([]);
  const [hasStroke, setHasStroke] = useState(() => Boolean(sanitizeSvgSignaturePath(value)));
  const [savedRubrica, setSavedRubrica] = useState(() => readSavedSignature());

  const drawPathOnCanvas = useCallback((pathStr) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(rect.width || VIEWBOX_W, 1);
    const height = Math.max(rect.height || VIEWBOX_H, 1);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#0f172a';

    const clean = sanitizeSvgSignaturePath(pathStr);
    if (!clean) {
      setHasStroke(false);
      return;
    }

    if (typeof Path2D !== 'undefined') {
      ctx.save();
      ctx.scale(width / VIEWBOX_W, height / VIEWBOX_H);
      ctx.lineWidth = 2.2 * (VIEWBOX_W / width);
      ctx.stroke(new Path2D(clean));
      ctx.restore();
    } else {
      const cmds = clean.matchAll(/([ML])\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/gi);
      ctx.beginPath();
      for (const m of cmds) {
        const px = (Number(m[2]) / VIEWBOX_W) * width;
        const py = (Number(m[3]) / VIEWBOX_H) * height;
        if (m[1].toUpperCase() === 'M') ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    setHasStroke(true);
  }, []);

  useEffect(() => {
    drawPathOnCanvas(value);
  }, [value, drawPathOnCanvas]);

  const getLogicalPos = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { cx: 0, cy: 0, vx: 0, vy: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const cx = Math.min(Math.max(clientX - rect.left, 0), rect.width || VIEWBOX_W);
    const cy = Math.min(Math.max(clientY - rect.top, 0), rect.height || VIEWBOX_H);
    return {
      cx,
      cy,
      vx: (cx / Math.max(rect.width, 1)) * VIEWBOX_W,
      vy: (cy / Math.max(rect.height, 1)) * VIEWBOX_H,
    };
  };

  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { cx, cy, vx, vy } = getLogicalPos(e);
    isDrawing.current = true;
    strokesRef.current.push([{ x: vx, y: vy }]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
  };

  const draw = (e) => {
    if (!isDrawing.current) return;
    if (e.cancelable && e.type.startsWith('touch')) {
      e.preventDefault();
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { cx, cy, vx, vy } = getLogicalPos(e);
    const currentStroke = strokesRef.current[strokesRef.current.length - 1];
    const lastPt = currentStroke?.[currentStroke.length - 1];

    if (!lastPt || Math.hypot(vx - lastPt.x, vy - lastPt.y) >= 1.2) {
      currentStroke?.push({ x: vx, y: vy });
    }

    ctx.lineTo(cx, cy);
    ctx.stroke();
    setHasStroke(true);
  };

  const stopDrawing = () => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    const nextPath = sanitizeSvgSignaturePath(strokesToPath(strokesRef.current));
    if (nextPath) {
      saveSignatureLocally(nextPath);
      setSavedRubrica(nextPath);
    }
    if (onChange) {
      onChange(nextPath);
    }
  };

  const limpar = () => {
    strokesRef.current = [];
    drawPathOnCanvas('');
    if (onChange) onChange('');
  };

  const usarUltimaAssinatura = () => {
    if (!savedRubrica) return;
    strokesRef.current = [];
    drawPathOnCanvas(savedRubrica);
    if (onChange) onChange(savedRubrica);
  };

  return (
    <div className="space-y-2">
      <div className="relative rounded-card border border-line bg-white shadow-inner overflow-hidden">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full h-32 cursor-crosshair touch-none block"
          style={{ touchAction: 'none' }}
        />
        {!hasStroke && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center gap-2 text-aux text-slate-400 select-none px-4 text-center">
            <PenTool className="w-4 h-4 opacity-60 shrink-0" />
            <span>Assine ou faça sua rubrica aqui com o dedo ou mouse</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-aux text-ink3">
        <span>Rubrica vetorial leve salva no recibo (sem arquivo de imagem).</span>
        <div className="flex items-center gap-2">
          {!hasStroke && savedRubrica && (
            <button
              type="button"
              onClick={usarUltimaAssinatura}
              className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" /> Usar última assinatura
            </button>
          )}
          {hasStroke && (
            <button
              type="button"
              onClick={limpar}
              className="btn btn-ghost btn-sm text-ink2 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Limpar assinatura
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
