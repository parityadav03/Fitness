/**
 * Charts used on progress, client and admin pages.
 *
 * Every chart has one axis, a tooltip that lists each series, a named target line
 * and a table view with the same numbers.
 */
import { ChartColumn, Table2 } from 'lucide-react';
import { useState, type Key as ReactKey, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, cx, IconButton } from './basics';

export interface Point {
  key: string;
  /** Short name on the axis. */
  label: string;
  /** Full name in the tooltip and table. */
  title: string;
  /** One value per series, in order. Null leaves a gap. */
  values: (number | null)[];
}

export interface Series {
  label: string;
  color: string;
}

interface ChartProps {
  points: Point[];
  series: Series[];
  format: (n: number) => string;
  /** Shorter form for axis ticks. */
  tick?: (n: number) => string;
  target?: { value: number; label: string };
  type: 'bar' | 'line';
  /** Fade every other bar and keep this one strong. */
  focus?: string;
  height?: number;
  /** Grid lines fall on whole multiples of this: 60 for minutes shown as hours, 1 for things you count. */
  unit?: number;
}

/** Three to five evenly spaced, round numbers that cover the values. */
export function axisTicks(low: number, high: number, unit?: number): number[] {
  const rough = Math.max((high - low) / 3 / (unit ?? 1), unit ? 1 : 1e-6);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 3, 5, 10].find((m) => m * power >= rough - 1e-9)! * power * (unit ?? 1);
  const first = Math.floor(low / step + 1e-9);
  const last = Math.max(first + 1, Math.ceil(high / step - 1e-9));
  return Array.from({ length: last - first + 1 }, (_, i) => Math.round((first + i) * step * 1e6) / 1e6);
}

const AXIS = { fill: 'var(--ink-2)', fontSize: 13 };

function Plot({ points, series, format, tick = format, target, type, focus, height = 220, unit }: ChartProps) {
  const data = points.map((p) => ({ key: p.key, ...Object.fromEntries(p.values.map((v, i) => [`v${i}`, v])) }));
  const byKey = new Map(points.map((p) => [p.key, p]));
  const Chart = type === 'bar' ? BarChart : LineChart;
  const last = [...points].reverse().find((p) => p.values[0] !== null)?.key;
  const all = [...points.flatMap((p) => p.values.filter((v) => v !== null)), ...(target ? [target.value] : [])];
  // Bars start at zero. A line shows change, so it gets room around its own values.
  const ticks = type === 'line' ? axisTicks(Math.min(...all) - 0.5, Math.max(...all) + 0.5, unit ?? 1) : axisTicks(0, Math.max(...all), unit);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Chart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }} barGap={2} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="key" tickFormatter={(k: string) => byKey.get(k)?.label ?? ''} tick={AXIS} tickLine={false} axisLine={{ stroke: 'var(--line-2)' }} interval="preserveStartEnd" minTickGap={14} tickMargin={7} height={34} padding={type === 'line' ? { left: 20, right: 14 } : undefined} />
        <YAxis width={46} tick={AXIS} tickLine={false} axisLine={false} ticks={ticks} domain={[ticks[0], ticks[ticks.length - 1]]} interval={0} tickFormatter={tick} />
        <Tooltip cursor={type === 'bar' ? { fill: 'var(--sunken)' } : { stroke: 'var(--line-2)' }} content={({ active, label }) => {
          const p = active ? byKey.get(String(label)) : undefined;
          return p ? <Readout point={p} series={series} format={format} target={target} /> : null;
        }} />
        {target && <ReferenceLine y={target.value} ifOverflow="extendDomain" stroke="var(--ink-2)" strokeWidth={1.5} strokeDasharray="6 4" />}
        {series.map((s, i) =>
          type === 'bar' ? (
            <Bar key={s.label} dataKey={`v${i}`} name={s.label} fill={s.color} maxBarSize={24} radius={[4, 4, 0, 0]} animationDuration={300}>
              {focus && points.map((p) => <Cell key={p.key} fill={s.color} fillOpacity={p.key === focus ? 1 : 0.35} />)}
            </Bar>
          ) : (
            <Line key={s.label} dataKey={`v${i}`} name={s.label} stroke={s.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" connectNulls animationDuration={300}
              dot={(d: { key?: ReactKey | null; cx?: number; cy?: number; payload?: { key: string } }) => (d.payload?.key === last && d.cx !== undefined && d.cy !== undefined ? <circle key={d.key} cx={d.cx} cy={d.cy} r={5} fill={s.color} stroke="var(--surface)" strokeWidth={2} /> : <g key={d.key} />)}
              activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} />
          ),
        )}
      </Chart>
    </ResponsiveContainer>
  );
}

function Readout({ point, series, format, target }: { point: Point; series: Series[]; format: (n: number) => string; target?: ChartProps['target'] }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-float">
      <p className="mb-1 text-ink-2">{point.title}</p>
      {series.map((s, i) => <p key={s.label} className="flex items-center gap-2"><span className="h-[3px] w-3.5 rounded-full" style={{ background: s.color }} /><strong className="num">{point.values[i] === null ? 'No data' : format(point.values[i]!)}</strong><span className="text-ink-2">{s.label}</span></p>)}
      {target && <p className="mt-0.5 text-ink-2">{target.label} {format(target.value)}</p>}
    </div>
  );
}

/** What the marks mean. The target line is named here, so its label never sits on a bar. */
export const Key = ({ series, line, target }: { series: Series[]; line?: boolean; target?: string }) => (
  <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
    {series.map((s) => <li key={s.label} className="flex items-center gap-1.5"><span className={line ? 'h-[3px] w-4 rounded-full' : 'size-2.5 rounded-[3px]'} style={{ background: s.color }} />{s.label}</li>)}
    {target && <li className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-ink-2" />{target}</li>}
  </ul>
);

export function DataTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="max-h-[300px] overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-surface"><tr>{head.map((h, i) => <th key={h} scope="col" className={cx('border-b border-line py-2 font-semibold', i > 0 && 'pl-3 text-right')}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, j) => (j === 0 ? <th key={j} scope="row" className="py-2 font-normal text-ink-2">{c}</th> : <td key={j} className="num py-2 pl-3 text-right">{c}</td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** A framed chart with its headline and a switch to the same numbers as a table. */
export function ChartCard({ title, hint, headline, children, table, className }: { title: string; hint?: ReactNode; headline?: ReactNode; children: ReactNode; table: { head: string[]; rows: ReactNode[][] }; className?: string }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card title={title} hint={hint} className={className} action={<IconButton icon={asTable ? ChartColumn : Table2} size={18} label={asTable ? `Show ${title.toLowerCase()} as a chart` : `Show ${title.toLowerCase()} as a table`} onClick={() => setAsTable((v) => !v)} className="-mr-2 -mt-2" />}>
      {headline && <div className="-mt-2 mb-3">{headline}</div>}
      {asTable ? <DataTable {...table} /> : children}
    </Card>
  );
}

export function Chart({ title, hint, headline, className, ...chart }: ChartProps & { title: string; hint?: ReactNode; headline?: ReactNode; className?: string }) {
  const { points, series, format, target, type } = chart;
  const shown = points.filter((p) => p.values.some((v) => v !== null));
  return (
    <ChartCard
      title={title} hint={hint} headline={headline} className={className}
      table={{ head: ['When', ...series.map((s) => s.label), ...(target ? [target.label] : [])], rows: [...shown].reverse().map((p) => [p.title, ...p.values.map((v) => (v === null ? '' : format(v))), ...(target ? [format(target.value)] : [])]) }}
    >
      {(series.length > 1 || target) && shown.length > 0 && <Key series={series} line={type === 'line'} target={target && `: ${format(target.value)}`} />}
      {shown.length ? <Plot {...chart} /> : <p className="grid h-[180px] place-items-center text-ink-2">Nothing logged in this period.</p>}
    </ChartCard>
  );
}

/** One whole split into parts, for example energy from protein, carbohydrate and fat. */
export function SplitBar({ parts, label }: { parts: { label: string; value: number; color: string; detail: string; /** The fill is light, so its text is dark in both themes. */ light?: boolean }[]; label: string }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  if (!total) return <p className="text-sm text-ink-2">Nothing logged.</p>;
  return (
    <div className="flex h-7 gap-0.5" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%, ${p.detail}`).join('; ')}`}>
      {parts.map((p) => {
        const share = p.value / total;
        return share > 0 && (
          <span key={p.label} title={`${p.label}: ${Math.round(share * 100)}%, ${p.detail}`} className={cx('grid items-center rounded-[4px] pl-2 text-sm font-semibold transition-[width] duration-300 dark:text-[#14110f]', p.light ? 'text-[#14110f]' : 'text-white')} style={{ width: `${share * 100}%`, background: p.color }}>
            {share > 0.11 ? `${Math.round(share * 100)}%` : ''}
          </span>
        );
      })}
    </div>
  );
}
