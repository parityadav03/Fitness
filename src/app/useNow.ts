import { useEffect, useState } from 'react';
import { nowMinutes, today } from '../domain/time';

/** The current minute and date, refreshed often enough for a day view. */
export function useNow(): { minute: number; date: string } {
  const [now, setNow] = useState(() => ({ minute: nowMinutes(), date: today() }));
  useEffect(() => {
    const id = setInterval(() => {
      const minute = nowMinutes();
      setNow((old) => (old.minute === minute ? old : { minute, date: today() }));
    }, 10_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
