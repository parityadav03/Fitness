/** A simple figure, front and back, with one muscle group filled in. */
import { memo } from 'react';
import type { Muscle } from '../domain/types';
import { cx } from '../ui/basics';

export const BodyMap = memo(function BodyMap({ muscle, className }: { muscle: Muscle; className?: string }) {
  const on = (m: Muscle) => (muscle === m || muscle === 'full body' ? 'var(--train)' : 'var(--line-2)');
  const limb = { strokeLinecap: 'round' as const, fill: 'none' };
  const figure = (back: boolean) => (
    <g>
      <circle cx="50" cy="15" r="10" fill="var(--line-2)" />
      <path d="M45 24h10v8H45z" fill="var(--line-2)" />
      {/* torso */}
      <path d="M31 33c6-3 32-3 38 0 2 14-1 30-4 45H35c-3-15-6-31-4-45z" fill={back ? on('back') : 'var(--line)'} />
      {!back && (
        <>
          <path d="M33 37c6-3 13-3 16-1v14c-6 3-14 2-16-4zM67 37c-6-3-13-3-16-1v14c6 3 14 2 16-4z" fill={on('chest')} />
          <path d="M40 55h9v7h-9zM51 55h9v7h-9zM40 64h9v7h-9zM51 64h9v7h-9zM41 73h8v7h-8zM51 73h8v7h-8z" fill={on('core')} />
        </>
      )}
      {back && <path d="M50 36v42" stroke="var(--surface)" strokeWidth="1.800" />}
      <path d="M35 78h30c2 6 3 11 3 17H32c0-6 1-11 3-17z" fill={back ? 'none' : 'var(--line)'} />
      {back && <path d="M49 79v17H33c-1-8 1-14 3-17zM51 79v17h16c1-8-1-14-3-17z" fill={on('glutes')} />}
      {/* arms */}
      <g {...limb} stroke={on('arms')} strokeWidth="9.500"><path d="M24 47l-4 22M76 47l4 22" /></g>
      <g {...limb} stroke={on('arms')} strokeWidth="7.500"><path d="M19 76l-3 20M81 76l3 20" /></g>
      <circle cx="27" cy="39" r="7.500" fill={on('shoulders')} />
      <circle cx="73" cy="39" r="7.500" fill={on('shoulders')} />
      {/* legs */}
      <g {...limb} stroke={on('legs')} strokeWidth="13.500"><path d="M41 101l-1 23M59 101l1 23" /></g>
      <g {...limb} stroke={on('legs')} strokeWidth="9.500"><path d="M39.500 136l-1 18M60.500 136l1 18" /></g>
    </g>
  );
  return (
    <svg viewBox="0 0 220 166" className={cx('w-full', className)} role="img" aria-label={`Works the ${muscle}`}>
      <g transform="translate(4 0)">{figure(false)}</g>
      <g transform="translate(116 0)">{figure(true)}</g>
    </svg>
  );
});
