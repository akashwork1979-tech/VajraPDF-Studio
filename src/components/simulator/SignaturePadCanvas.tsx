import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trash2, Check } from 'lucide-react';

interface StrokePath {
  points: { x: number; y: number }[];
  color: string;
  width: number;
}

interface SignaturePadCanvasProps {
  dark?: boolean;
  onSaveSignature: (dataUrl: string, label: string) => void;
}

const INK_COLORS = [
  { name: 'Black', hex: '#0F172A' },
  { name: 'Blue', hex: '#1D4ED8' },
  { name: 'Red', hex: '#B91C1C' },
];

export const SignaturePadCanvas: React.FC<SignaturePadCanvasProps> = ({
  dark = false,
  onSaveSignature,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<StrokePath[]>([]);
  const [activeStroke, setActiveStroke] = useState<StrokePath | null>(null);
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex);
  const [strokeWidth, setStrokeWidth] = useState<number>(3.5);
  const isDrawingRef = useRef(false);

  const redraw = (allStrokes: StrokePath[], current: StrokePath | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const drawList = current ? [...allStrokes, current] : allStrokes;
    for (const stroke of drawList) {
      if (stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width * 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        const prev = stroke.points[i - 1];
        const curr = stroke.points[i];
        const midX = (prev.x + curr.x) / 2;
        const midY = (prev.y + curr.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    redraw(strokes, activeStroke);
  }, [strokes, activeStroke]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getPoint(e);
    setActiveStroke({ points: [pt], color: inkColor, width: strokeWidth });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pt = getPoint(e);
    setActiveStroke((prev) =>
      prev ? { ...prev, points: [...prev.points, pt] } : null
    );
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    setActiveStroke((current) => {
      if (current && current.points.length > 1) {
        setStrokes((prev) => [...prev, current]);
      }
      return null;
    });
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || strokes.length === 0) return;
    const dataUrl = canvas.toDataURL('image/png');
    onSaveSignature(dataUrl, 'Handwritten Ink Signature');
  };

  return (
    <div className="space-y-3">
      {/* Ink Color & Thickness Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {INK_COLORS.map((c) => {
            const active = inkColor === c.hex;
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => setInkColor(c.hex)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? dark
                      ? 'bg-teal-900/60 text-teal-200 ring-1 ring-teal-400'
                      : 'bg-teal-50 text-teal-900 ring-1 ring-teal-700'
                    : dark
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: c.hex }}
                />
                {c.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className={`text-[11px] tabular-nums ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
            {strokeWidth.toFixed(1)}pt
          </span>
          <input
            type="range"
            min={1.5}
            max={7}
            step={0.5}
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(parseFloat(e.target.value))}
            aria-label="Pen stroke thickness"
            className="w-16 accent-teal-700 cursor-pointer"
          />
        </div>
      </div>

      {/* Drawing Surface */}
      <div
        className={`relative rounded-xl border overflow-hidden ${
          dark ? 'border-slate-700 bg-white' : 'border-slate-300 bg-white'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={640}
          height={260}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full h-36 touch-none cursor-crosshair block"
        />
        {strokes.length === 0 && !activeStroke && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400">
            <span className="text-xs font-medium">Sign smoothly with mouse or touch</span>
            <span className="mt-4 w-4/5 border-b border-dashed border-slate-300" />
          </div>
        )}
      </div>

      {/* Pad Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setStrokes((prev) => prev.slice(0, -1))}
          disabled={strokes.length === 0}
          className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
            dark
              ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Undo
        </button>
        <button
          type="button"
          onClick={() => setStrokes([])}
          disabled={strokes.length === 0}
          className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
            dark
              ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={strokes.length === 0}
          className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F4C5C] text-white hover:bg-[#0B3B48] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40"
        >
          <Check className="w-3.5 h-3.5" />
          Place on PDF
        </button>
      </div>
    </div>
  );
};
