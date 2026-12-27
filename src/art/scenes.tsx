/** Flat illustrated scenes: the logo, profile covers and the landing skyline. */
import { memo, type ReactNode } from 'react';
import { brand } from '../config/brand';
import type { CoverScene } from '../domain/types';
import { cx } from '../ui/basics';

/** A D made of a day half and a night half, split by the horizon. */
export function Logo({ size = 28, className, nameClass }: { size?: number; className?: string; nameClass?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <path d="M6 4h8a12.500 12.500 0 0 1 12.400 11H6z" fill="var(--logo-top, var(--brand))" />
        <path d="M6 17.500h20.400A12.500 12.500 0 0 1 14 28H6z" fill="currentColor" />
      </svg>
      <span className={cx('display text-[22px] leading-none tracking-tight', nameClass)}>{brand.name}</span>
    </span>
  );
}

const Scene = ({ children, sky }: { children: ReactNode; sky: string }) => (
  <svg viewBox="0 0 640 240" preserveAspectRatio="xMidYMid slice" className="size-full" aria-hidden>
    <rect width="640" height="240" fill={sky} />
    {children}
  </svg>
);

const SCENES: Record<CoverScene, () => ReactNode> = {
  gym: () => (
    <Scene sky="#f3b79c">
      <path d="M0 0h230L110 176H0z" fill="#f8cbb5" />
      <rect y="176" width="640" height="64" fill="#a9492b" />
      <rect y="176" width="640" height="8" fill="#8d3a20" />
      {/* rack */}
      <path d="M372 28h12v156h-12zM520 28h12v156h-12z" fill="#2a2320" />
      <path d="M379 28h5v156h-5zM527 28h5v156h-5z" fill="#463b36" />
      <rect x="366" y="28" width="172" height="8" fill="#2a2320" />
      {/* bar and plates */}
      <rect x="296" y="92" width="312" height="6" rx="3" fill="#d9d3cc" />
      <rect x="326" y="52" width="14" height="86" rx="5" fill="#1f4fd1" />
      <rect x="342" y="62" width="11" height="66" rx="5" fill="#f0501e" />
      <rect x="551" y="62" width="11" height="66" rx="5" fill="#c83c10" />
      <rect x="564" y="52" width="14" height="86" rx="5" fill="#173ea8" />
      {/* kettlebells and bench */}
      <ellipse cx="96" cy="206" rx="40" ry="7" fill="#8d3a20" />
      <path d="M78 160c0-24 32-24 32 0" fill="none" stroke="#2a2320" strokeWidth="8" />
      <circle cx="94" cy="180" r="24" fill="#2a2320" />
      <path d="M100 157a24 24 0 0 1 0 46c10-12 10-34 0-46z" fill="#463b36" />
      <path d="M150 172c0-17 23-17 23 0" fill="none" stroke="#6b4fc9" strokeWidth="6" />
      <circle cx="161" cy="187" r="17" fill="#6b4fc9" />
      <rect x="208" y="150" width="112" height="14" rx="6" fill="#2a2320" />
      <path d="M224 164h9v40h-9zM296 164h9v40h-9z" fill="#5c4d46" />
    </Scene>
  ),
  yoga: () => (
    <Scene sky="#e9dcf4">
      <path d="M356 180V92a92 92 0 0 1 184 0v88z" fill="#fff4e8" />
      <path d="M366 180V94a82 82 0 0 1 164 0v86z" fill="#fbc7a2" />
      <circle cx="448" cy="106" r="34" fill="#f0501e" />
      <path d="M366 138c40-26 66 6 92-6s44-20 72-2v50H366z" fill="#7fb08a" />
      <path d="M366 156c50-14 96 14 164-8v32H366z" fill="#4c8a63" />
      <path d="M445 14h6v166h-6z" fill="#fff4e8" />
      <rect y="180" width="640" height="60" fill="#c89a72" />
      <path d="M0 200h640M0 222h640" stroke="#b28460" strokeWidth="2" />
      <path d="M150 226l44-34h230l-26 34z" fill="#6b4fc9" />
      <path d="M150 226l5-4h246l-3 4z" fill="#4b3597" />
      <ellipse cx="428" cy="205" rx="13" ry="15" fill="#4b3597" />
      <ellipse cx="428" cy="205" rx="6" ry="7" fill="#e9dcf4" />
      <path d="M76 214h44l-6 0-5-42H87l-5 42z" fill="#d9693f" />
      <path d="M98 172c-6-30-34-34-44-54 26 2 42 18 45 38-2-30 4-50 24-66 6 28-6 46-19 58 10-12 26-18 40-14-10 20-28 26-40 38z" fill="#3f7d56" />
      <path d="M99 156c2-26 8-46 24-66 6 28-6 46-19 58z" fill="#5d9c72" />
    </Scene>
  ),
  trail: () => (
    <Scene sky="#cfe6f1">
      <circle cx="486" cy="78" r="46" fill="#ffd9a8" />
      <circle cx="486" cy="78" r="32" fill="#f0501e" />
      <path d="M0 130l86-62 62 44 78-72 104 84 70-40 92 60 148-46v142H0z" fill="#9cc0cf" />
      <path d="M226 40l22 18-14 8-12-6-20 6z" fill="#fff" />
      <path d="M0 166c80-44 150-34 222-12s170-46 260-22 118 6 158-6v114H0z" fill="#5f9a85" />
      <path d="M0 196c110-34 190 10 292-6s200-40 348-8v58H0z" fill="#2f6b57" />
      <path d="M300 240c-8-22 46-26 34-42-10-13-44-10-34-24 6-9 22-9 20-18" stroke="#f3dcb8" strokeWidth="12" fill="none" strokeLinecap="round" />
      {[[84, 190, 1], [118, 200, 0.8], [556, 188, 1.100], [596, 198, 0.8], [520, 200, 0.7]].map(([x, y, s]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M-3 0h6v16h-6z" fill="#5b3a26" />
          <path d="M0-64l20 34H10l16 32h-52l16-32h-10z" fill="#1c4a3b" />
          <path d="M0-64l20 34H10l16 32H0z" fill="#143a2e" />
        </g>
      ))}
    </Scene>
  ),
  kitchen: () => (
    <Scene sky="#e9a83a">
      <path d="M0 0h640v240H0z" fill="#e9a83a" />
      <path d="M0 40h640M0 100h640M0 160h640M0 220h640" stroke="#dd9826" strokeWidth="14" />
      <ellipse cx="424" cy="132" rx="136" ry="132" fill="#000" opacity=".14" />
      <circle cx="412" cy="122" r="130" fill="#cfcac4" />
      <circle cx="412" cy="122" r="120" fill="#efece8" />
      <path d="M412 2a120 120 0 0 1 0 240c44-30 60-76 60-120S456 32 412 2z" fill="#dfdbd5" />
      {/* bowls */}
      {[[352, 66, '#f2b233', '#d9951a'], [416, 42, '#3f8f57', '#2c7443'], [478, 72, '#fbf8f2', '#e8e2d6'], [492, 138, '#b8432a', '#97331d']].map(([x, y, fill, dot]) => (
        <g key={x as number}>
          <circle cx={x} cy={y} r="32" fill="#b9b3ab" />
          <circle cx={x} cy={y} r="26" fill={fill as string} />
          <circle cx={(x as number) - 8} cy={(y as number) - 6} r="4" fill={dot as string} />
          <circle cx={(x as number) + 9} cy={(y as number) + 4} r="5" fill={dot as string} />
        </g>
      ))}
      <path d="M348 190c-22-22-8-62 24-62s54 28 38 62c-14 22-44 20-62 0z" fill="#fffdf8" />
      <path d="M380 130c26 6 42 32 30 60-8 14-24 20-40 14 18-18 20-50 10-74z" fill="#ece7dd" />
      <circle cx="440" cy="176" r="34" fill="#e6bd84" />
      <circle cx="432" cy="168" r="4" fill="#c4915a" />
      <circle cx="450" cy="182" r="5" fill="#c4915a" />
      <circle cx="446" cy="162" r="3" fill="#c4915a" />
      {/* tumbler and coriander */}
      <circle cx="196" cy="92" r="40" fill="#bdb7b0" />
      <circle cx="196" cy="92" r="32" fill="#fff" />
      <circle cx="188" cy="84" r="9" fill="#eef3ee" />
      <path d="M96 196c14-40 44-40 58-18 20-6 34 10 26 28-26 16-62 14-84-10z" fill="#3f8f57" />
      <path d="M96 196c26-8 52-10 84 10" stroke="#2c7443" strokeWidth="5" fill="none" />
    </Scene>
  ),
  market: () => (
    <Scene sky="#d8ecd9">
      {Array.from({ length: 11 }, (_, i) => (
        <path key={i} d={`M${i * 64 - 32} 0h64v36a32 26 0 0 1-64 0z`} fill={i % 2 ? '#fff' : '#f0501e'} />
      ))}
      <rect y="186" width="640" height="54" fill="#9a6a43" />
      <path d="M0 186h640v8H0z" fill="#7d5433" />
      {[[30, '#d8392b', '#b32a1e', 15], [240, '#f2b233', '#d9951a', 14], [450, '#6b3f8c', '#532d70', 16]].map(([x, fill, shade, r]) => (
        <g key={x as number}>
          {[[26, 144], [58, 140], [92, 142], [126, 144], [42, 118], [76, 114], [110, 118], [60, 94], [92, 94]].map(([dx, dy]) => (
            <g key={`${dx}-${dy}`}>
              <circle cx={(x as number) + dx} cy={dy} r={(r as number) + 3} fill={fill as string} />
              <path d={`M${(x as number) + dx + 4} ${dy - (r as number)}a${(r as number) + 3} ${(r as number) + 3} 0 0 1 0 ${(r as number) * 2 + 2}c8-10 8-24 0-${(r as number) * 2 + 2}z`} fill={shade as string} />
            </g>
          ))}
          <path d={`M${(x as number) + 2} 148h150l-10 62h-130z`} fill="#c98f5c" />
          <path d={`M${(x as number) + 6} 168h142M${(x as number) + 9} 188h136`} stroke="#a97345" strokeWidth="5" />
        </g>
      ))}
      {[[196, 150], [410, 150]].map(([x, y]) => (
        <path key={x} d={`M${x} ${y + 40}c-26-24-30-64-14-88 8 14 10 24 12 36 2-20 10-36 22-46 10 26 0 66-20 98z`} fill="#2f8f4e" />
      ))}
    </Scene>
  ),
  court: () => (
    <Scene sky="#bcd6ee">
      <path d="M0 96h640v20H0z" fill="#7d9db8" />
      <path d="M40 96V62h70v34zM130 96V48h54v48zM470 96V54h64v42zM556 96V70h58v26z" fill="#93b1ca" />
      <path d="M0 112h640v128H0z" fill="#2c7a5e" />
      <path d="M0 112h640v16H0z" fill="#25684f" />
      <path d="M186 128h268l150 112H36z" fill="#358c6d" />
      <path d="M186 128h268l150 112M36 240l150-112M320 128v112M118 180h404" stroke="#fff" strokeWidth="4" fill="none" />
      <ellipse cx="320" cy="180" rx="70" ry="24" fill="none" stroke="#fff" strokeWidth="4" />
      <path d="M566 14v100M556 14h22" stroke="#4a5a68" strokeWidth="5" />
      <path d="M544 6h46v16h-46z" fill="#fff4d6" />
      <ellipse cx="486" cy="216" rx="34" ry="8" fill="#1c5541" />
      <circle cx="478" cy="188" r="30" fill="#fff" />
      <path d="M486 159a30 30 0 0 1 0 58c14-14 14-44 0-58z" fill="#d9dde0" />
      <path d="M478 176l11 8-4 13h-14l-4-13zM478 158v18M467 184l-17-6M471 197l-10 15M485 197l9 15M489 184l18-5" stroke="#22303a" strokeWidth="2.500" fill="#22303a" />
    </Scene>
  ),
};

export const Cover = memo(function Cover({ scene, className }: { scene: CoverScene; className?: string }) {
  const Draw = SCENES[scene];
  return <div className={cx('overflow-hidden', className)}><Draw /></div>;
});

/** Dawn over a city with its metro line. Colours follow the theme through --sky-* variables. */
export const Skyline = memo(function Skyline({ className }: { className?: string }) {
  const windows: [number, number][] = [[118, 262], [118, 290], [142, 276], [262, 236], [262, 264], [286, 250], [1128, 246], [1152, 262], [1128, 278], [1316, 256], [1340, 240], [1340, 272], [968, 300], [992, 286]];
  return (
    <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <circle cx="1010" cy="330" r="310" fill="var(--sky-2)" />
      <circle cx="1010" cy="330" r="212" fill="var(--sky-3)" />
      <circle cx="1010" cy="330" r="128" fill="var(--sky-4)" />
      {/* One cloud, clear of the words on the left. */}
      <path d="M1224 40h92a15 15 0 0 1 0 30h-116a15 15 0 0 1 24-30z" fill="var(--sky-2)" />
      <path d="M0 420V282h66v-34h28v-44h72v60h38v-88h34v-22h42v22h24v104h70v-40h54v78h110v-46h62v30h120v-54h40v62h96v-36h58v52h96v-92h30v-24h50v116h72v-66h58v40h66v-70h38v-28h50v98h66v138z" fill="var(--sky-5)" />
      {windows.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="10" height="13" rx="2" fill="var(--sky-4)" />)}
      {/* metro */}
      <path d="M0 330h1440v14H0z" fill="var(--sky-6)" />
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${i * 120 + 30} 344h22v76h-22z`} fill="var(--sky-6)" />)}
      <path d="M396 300h312c16 0 30 14 34 30H396z" fill="var(--sky-7)" />
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={412 + i * 32} y="307" width="20" height="11" rx="3" fill="var(--sky-4)" />)}
      {/* trees */}
      {[[40, 392, 44], [196, 402, 52], [330, 396, 40], [520, 406, 50], [742, 400, 46], [900, 404, 54], [1090, 398, 46], [1240, 406, 56], [1392, 396, 48]].map(([x, y, r]) => (
        <g key={x} fill="var(--sky-7)">
          <circle cx={x} cy={y} r={r} />
          <circle cx={x - r * 0.7} cy={y + 18} r={r * 0.7} />
          <circle cx={x + r * 0.75} cy={y + 16} r={r * 0.72} />
        </g>
      ))}
    </svg>
  );
});
