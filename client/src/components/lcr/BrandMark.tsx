import React from "react";

export function BrandMark({ className = "" }: { className?: string }) {
  const N = 12;
  const cx = 18;
  const cy = 18;
  const rOrbit = 13.2;

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="8" fill="#1B365D" />
        <circle
          cx={cx}
          cy={cy}
          r={rOrbit}
          stroke="#6A8EC2"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />
        {Array.from({ length: N }).map((_, i) => {
          const angle = -Math.PI / 2 + (2 * Math.PI * i) / N;
          const x = cx + rOrbit * Math.cos(angle);
          const y = cy + rOrbit * Math.sin(angle);
          const isPeak = i === 10;
          const isTrough = i === 1;
          const fill = isPeak
            ? "#2DD4BF"
            : isTrough
              ? "#E06D53"
              : i >= 7 && i <= 11
                ? "#14B8A6"
                : "#CBD5E1";
          const rad = isPeak || isTrough ? 2.25 : 1.55;
          return <circle key={i} cx={x} cy={y} r={rad} fill={fill} />;
        })}
        <circle cx={cx} cy={cy} r="5.6" fill="#0F2342" stroke="#2DD4BF" strokeWidth="1.2" />
        <circle cx={cx} cy={cy} r="2.2" fill="#F59E0B" />
      </svg>
      <div className="leading-tight">
        <div className="font-display font-bold text-[15px] tracking-tight text-[#1B365D] flex items-center gap-1.5">
          <span>LCR</span>
          <span className="text-[#0E7C7B]">·</span>
          <span>MARKOV LAB</span>
        </div>
        <div className="text-[11px] text-[#526075] font-medium tracking-tight">
          Absorbing Chain Probability Observatory
        </div>
      </div>
    </div>
  );
}
