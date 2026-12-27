/** Choose one of the drawn portraits that stand in for photos. */
import { Avatar, STARTER_PORTRAITS } from '../art/Portrait';
import type { PortraitSpec } from '../domain/types';
import { cx } from './basics';
import { Group } from './forms';

const same = (a: PortraitSpec, b: PortraitSpec) => a.hair === b.hair && a.color === b.color;

export function PortraitPicker({ value, onChange, className }: { value: PortraitSpec; onChange: (p: PortraitSpec) => void; className?: string }) {
  const list = STARTER_PORTRAITS.some((p) => same(p, value)) ? STARTER_PORTRAITS : [value, ...STARTER_PORTRAITS];
  return (
    <Group className={className} label="Profile picture" hint="Drawn portraits stand in for photos in this demo.">
      <div className="flex flex-wrap gap-2.5">
        {list.map((p, i) => (
          <button key={p.hair + p.color} type="button" aria-pressed={same(p, value)} aria-label={`Portrait ${i + 1}`} onClick={() => onChange(p)} className={cx('grid rounded-full border-[3px] p-0.5 transition', same(p, value) ? 'border-brand' : 'border-transparent hover:border-line-2')}>
            <Avatar person={{ name: `Portrait ${i + 1}`, portrait: p }} size={56} />
          </button>
        ))}
      </div>
    </Group>
  );
}
