/** Follows the viewer's theme unless they pick light or dark in the demo bar. */
import { useEffect, useState } from 'react';
import { useStore, type Theme } from '../store/store';

const systemDark = () => {
  const host = document.documentElement.getAttribute('data-theme');
  return host ? host === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
const isDark = (theme: Theme) => theme === 'dark' || (theme === 'system' && systemDark());

export function useTheme(): { dark: boolean; toggle: () => void } {
  const theme = useStore((s) => s.theme);
  const [, bump] = useState(0);
  const dark = isDark(theme);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  useEffect(() => {
    const refresh = () => bump((n) => n + 1);
    const media = matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', refresh);
    const host = new MutationObserver(refresh);
    host.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      media.removeEventListener('change', refresh);
      host.disconnect();
    };
  }, []);
  // Going back to the viewer's own theme keeps following it afterwards.
  const toggle = () => useStore.setState({ theme: !dark === systemDark() ? 'system' : dark ? 'light' : 'dark' });
  return { dark, toggle };
}
