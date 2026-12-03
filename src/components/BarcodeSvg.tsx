import React from 'react';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  className?: string;
}

// Menghasilkan pola batang deterministik menyerupai barcode 1D untuk kartu anggota dan label eksemplar
export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({ value, height = 42, className = '' }) => {
  const clean = value || '0000';
  const bars: { x: number; w: number }[] = [];
  let cursor = 4;

  // Guard start
  bars.push({ x: cursor, w: 2 });
  cursor += 4;
  bars.push({ x: cursor, w: 2 });
  cursor += 5;

  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    for (let b = 0; b < 4; b++) {
      const bit = (code >> b) & 1;
      const barW = bit ? 3 : 1.5;
      bars.push({ x: cursor, w: barW });
      cursor += barW + (((code + b) % 2) === 0 ? 1.5 : 2.5);
    }
  }

  // Guard end
  bars.push({ x: cursor, w: 2 });
  cursor += 4;
  bars.push({ x: cursor, w: 2 });
  cursor += 6;

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox={`0 0 ${cursor} ${height}`}
        className="w-full max-w-[220px]"
        style={{ height: `${height}px` }}
        role="img"
        aria-label={`Barcode ${clean}`}
      >
        <rect x="0" y="0" width={cursor} height={height} fill="#ffffff" />
        {bars.map((bar, idx) => (
          <rect key={idx} x={bar.x} y={2} width={bar.w} height={height - 4} fill="#0f172a" />
        ))}
      </svg>
      <span className="font-mono text-[11px] tracking-widest text-slate-800 mt-1 tabular-nums">
        {clean}
      </span>
    </div>
  );
};
