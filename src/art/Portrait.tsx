/**
 * Drawn portraits for fictional people. If a real photo is set, it is used instead.
 * Light comes from the left, so every form has one shaded side.
 */
import { memo, useId } from 'react';
import type { PortraitSpec } from '../domain/types';
import { cx } from '../ui/basics';

const SKIN: Record<number, [base: string, shade: string, line: string]> = {
  1: ['#f4d2b8', '#e3b494', '#a8714f'],
  2: ['#e9bb97', '#d49d75', '#935a38'],
  3: ['#d39b70', '#b97e54', '#7a4527'],
  4: ['#b27650', '#965d3a', '#5b3019'],
  5: ['#86512f', '#6c3d21', '#3b1d0e'],
};
const HAIR = { black: ['#241c1a', '#3b2f2b'], brown: ['#4f3021', '#6b4330'], grey: ['#83807d', '#a4a19d'] };

const HEAD = 'M38 48c0-16 9-25 22-25s22 9 22 25c0 8-2 15-6 20-4 6-10 10-16 10s-12-4-16-10c-4-5-6-12-6-20z';

/** Hair drawn behind the head. */
const BACK: Partial<Record<PortraitSpec['hair'], string>> = {
  long: 'M33 50c-2-23 10-35 27-35s29 12 27 35c0 15 2 27 5 39-10 5-17 3-21-1V58H49v30c-4 4-11 6-21 1 3-12 5-24 5-39z',
  wavy: 'M32 49c-2-22 10-34 28-34s30 12 28 34c0 6 4 9 3 16 0 5-4 6-3 11-5 6-12 5-16 1V56H48v21c-4 4-11 5-16-1 1-5-3-6-3-11-1-7 3-10 3-16z',
  bob: 'M32 48c-1-21 10-33 28-33s29 12 28 33c0 9 2 16-1 23-4 4-10 4-14 1V54H47v18c-4 3-10 3-14-1-3-7-1-14-1-23z',
  ponytail: 'M76 27c16 1 22 18 17 41-2 7-8 9-11 6 4-15 3-27-7-35z',
};
/** Hair drawn over the forehead. */
const FRONT: Record<PortraitSpec['hair'], string> = {
  crop: 'M36.500 49c-3-19 7-31 23.500-31s26.500 12 23.500 31c-2-5-3-9-6-13-5 2-11 3-17.500 3s-12.500-1-17.500-3c-3 4-4 8-6 13z',
  side: 'M36 50c-4-21 8-33 25-33 16 0 26 12 23 32-2-5-3-9-6-12-9 1-20-1-28-9-3 6-8 9-11 12-1 3-2 6-3 10z',
  buzz: 'M38 46c-1-16 9-25 22-25s23 9 22 25c-3-8-9-12-22-12s-19 4-22 12z',
  curly: 'M36 50c-6-4-5-12 0-15 0-8 7-13 13-12 5-6 15-6 20-1 7-1 13 4 13 11 6 3 7 12 1 17-1-6-4-11-9-13-5 3-10 1-13-1-4 3-9 4-14 1-6 2-9 7-11 13z',
  bun: 'M36.500 51c-3-22 8-33 23.500-33s26.500 11 23.500 33c-3-10-9-18-23.500-23-14.500 5-20.500 13-23.500 23z',
  long: 'M36.500 52c-3-23 8-34 23.500-34s26.500 11 23.500 34c-3-11-9-19-23.500-24-14.500 5-20.500 13-23.500 24z',
  wavy: 'M36 52c-3-22 8-35 25-35 16 0 26 12 23 34-3-8-7-14-14-18-8 4-17 4-24 1-5 4-8 10-10 18z',
  bob: 'M36 52c-3-22 8-35 25-35 16 0 26 12 23 35-2-7-4-12-7-15-11 2-22 0-31-3-5 4-8 10-10 18z',
  ponytail: 'M36.500 49c-2-20 8-31 23.500-31s25.500 11 23.500 31c-3-11-10-18-23.500-18s-20.500 7-23.500 18z',
  turban: 'M32 45c-4-22 10-35 28-35s32 13 28 35c-5-6-11-9-16-10-8 5-27 4-40 10z',
};
const BEARD = 'M38.500 53c0 16 8 27 21.500 27s21.500-11 21.500-27c-2 6-5 9-9 9.500-4-2-8-2.500-12.500-2.500s-8.500.5-12.500 2.500c-4-.5-7-3.500-9-9.500z';

function Outfit({ spec, line }: { spec: PortraitSpec; line: string }) {
  switch (spec.outfit) {
    case 'tee':
      return <path d="M46 86c3 8 25 8 28 0" fill="none" stroke={line} strokeWidth="2.500" />;
    case 'shirt':
      return (
        <>
          <path d="M47 83l13 14-9 8-9-17zM73 83L60 97l9 8 9-17z" fill="#fff" opacity=".92" />
          <path d="M60 98v22" stroke={line} strokeWidth="1.500" />
        </>
      );
    case 'polo':
      return (
        <>
          <path d="M47 84l13 13-7 6-10-15zM73 84L60 97l7 6 10-15z" fill={line} />
          <path d="M60 98v12" stroke="#fff" strokeWidth="1.500" opacity=".6" />
        </>
      );
    case 'zip':
      return (
        <>
          <path d="M45 84c2 10 8 12 15 12s13-2 15-12l4 3c-2 12-9 16-19 16s-17-4-19-16z" fill={line} />
          <path d="M60 102v18" stroke="#fff" strokeWidth="1.800" opacity=".75" />
        </>
      );
    case 'kurta':
      return (
        <>
          <path d="M46 85c4 8 24 8 28 0l1 4c-4 9-26 9-30 0z" fill="#fff" opacity=".85" />
          <path d="M60 95v25" stroke="#fff" strokeWidth="1.500" opacity=".7" />
          <circle cx="60" cy="102" r="1.300" fill="#fff" />
          <circle cx="60" cy="110" r="1.300" fill="#fff" />
        </>
      );
  }
}

const Drawing = memo(function Drawing({ spec }: { spec: PortraitSpec }) {
  const clip = useId();
  const [skin, shade, line] = SKIN[spec.skin];
  const [hair, shine] = HAIR[spec.hairColor ?? 'black'];
  const cloth = spec.hair === 'turban' ? '#d8642a' : hair;
  const back = BACK[spec.hair];
  return (
    <svg viewBox="0 0 120 120" className="size-full" aria-hidden>
      <rect width="120" height="120" fill={spec.ground} />
      {spec.hair === 'bun' && <circle cx="60" cy="14" r="9.500" fill={hair} />}
      {back && <path d={back} fill={hair} />}
      <path d="M12 122c1-23 15-33 36-37h24c21 4 35 14 36 37z" fill={spec.color} />
      <path d="M72 85c21 4 35 14 36 37H78c4-13 2-26-6-37z" fill="#000" opacity=".13" />
      <path d="M49 68h22v17c0 7-5 11-11 11s-11-4-11-11z" fill={shade} />
      <Outfit spec={spec} line={darker(spec.color)} />
      <ellipse cx="38" cy="54" rx="4" ry="5.500" fill={skin} />
      <ellipse cx="82" cy="54" rx="4" ry="5.500" fill={shade} />
      <clipPath id={clip}><path d={HEAD} /></clipPath>
      <path d={HEAD} fill={skin} />
      <g clipPath={`url(#${clip})`}>
        <path d="M70 20c9 7 8 40-6 60h22V20z" fill={shade} opacity=".55" />
        <ellipse cx="47" cy="61" rx="4.500" ry="3" fill="#d9583a" opacity=".16" />
        <ellipse cx="73" cy="61" rx="4.500" ry="3" fill="#d9583a" opacity=".16" />
      </g>
      {spec.beard === 'full' && <path d={BEARD} fill={hair} />}
      {spec.beard === 'stubble' && <path d={BEARD} fill={hair} opacity=".3" />}
      {spec.beard === 'moustache' && <path d="M50.500 64.500c3-3.500 6.500-3.500 9.500-1.700 3-1.800 6.500-1.800 9.500 1.700-3 1.500-6.500 1.300-9.500.2-3 1.100-6.500 1.300-9.500-.2z" fill={hair} />}
      <path d="M46.500 45.500q4-2.500 8-.7M65.500 44.800q4-1.800 8 .7" stroke={spec.hairColor === 'grey' ? '#5f5b58' : hair} strokeWidth="2" strokeLinecap="round" fill="none" />
      <ellipse cx="51" cy="52" rx="2.100" ry="2.500" fill="#201815" />
      <ellipse cx="69" cy="52" rx="2.100" ry="2.500" fill="#201815" />
      <circle cx="50.300" cy="51.200" r=".7" fill="#fff" />
      <circle cx="68.300" cy="51.200" r=".7" fill="#fff" />
      <path d="M60 53.500l-2 6q2 1.300 4 0" stroke={line} strokeWidth="1.400" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity=".75" />
      <path d="M53 67q7 5.500 14 0" stroke={spec.beard === 'full' ? '#f0c9b4' : line} strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d={FRONT[spec.hair]} fill={cloth} opacity={spec.hair === 'buzz' ? 0.86 : 1} />
      {spec.hair === 'turban' ? (
        <path d="M36 40c10-12 28-16 46-14M40 28c10-8 24-10 38-6M60 35c4-8 6-16 5-24" stroke="#a9451a" strokeWidth="1.800" fill="none" strokeLinecap="round" />
      ) : (
        spec.hair !== 'buzz' && spec.hair !== 'curly' && <path d="M45 29c4-5 9-7 15-7" stroke={shine} strokeWidth="2.200" strokeLinecap="round" fill="none" />
      )}
      {spec.glasses && (
        <g stroke="#2b2522" strokeWidth="1.700" fill="#fff" fillOpacity=".16">
          <rect x="43.500" y="46.500" width="14" height="11.500" rx="5" />
          <rect x="62.500" y="46.500" width="14" height="11.500" rx="5" />
          <path d="M57.500 51q2.500-1.500 5 0M43.500 51l-5-1M76.500 51l5-1" fill="none" />
        </g>
      )}
    </svg>
  );
});

function darker(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const part = (shift: number) => Math.round(((n >> shift) & 255) * 0.72);
  return `rgb(${part(16)} ${part(8)} ${part(0)})`;
}

export function Avatar({ person, size = 44, className, square }: { person: { name: string; portrait: PortraitSpec; photoUrl?: string }; size?: number; className?: string; square?: boolean }) {
  return (
    <span role="img" aria-label={person.name} className={cx('inline-block shrink-0 overflow-hidden', square ? 'rounded-2xl' : 'rounded-full', className)} style={{ width: size, height: size }}>
      {person.photoUrl ? <img src={person.photoUrl} alt="" className="size-full object-cover" /> : <Drawing spec={person.portrait} />}
    </span>
  );
}

/** Choices offered when someone registers. */
export const STARTER_PORTRAITS: PortraitSpec[] = [
  { skin: 3, hair: 'wavy', outfit: 'tee', color: '#2b5be3', ground: '#ffe2d4' },
  { skin: 3, hair: 'crop', beard: 'stubble', outfit: 'tee', color: '#23864a', ground: '#dbe7ff' },
  { skin: 4, hair: 'curly', outfit: 'zip', color: '#6b4fc9', ground: '#fff0c9' },
  { skin: 2, hair: 'long', outfit: 'shirt', color: '#c0562f', ground: '#dff2e5' },
  { skin: 4, hair: 'side', glasses: true, outfit: 'polo', color: '#1f1c19', ground: '#ffd9c9' },
  { skin: 5, hair: 'bun', outfit: 'kurta', color: '#b3203f', ground: '#e2e8f5' },
  { skin: 3, hair: 'turban', beard: 'full', outfit: 'shirt', color: '#23396b', ground: '#f3e6d2' },
  { skin: 2, hair: 'bob', glasses: true, outfit: 'tee', color: '#e0a526', ground: '#e6e0f8' },
];
