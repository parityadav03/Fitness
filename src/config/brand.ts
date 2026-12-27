/**
 * The one place to rename or recolour the product.
 * vite.config.ts reads this file too, so the page title and the colours used
 * before the app loads follow whatever is set here.
 */
export const brand = {
  name: 'Dayform',
  tagline: 'One day plan your whole team works from',
  description:
    'Dayform connects people with fitness trainers and nutritionists, and fits every workout and meal around the day they already have.',
  supportEmail: 'hello@dayform.example',
  city: 'Bengaluru',
  /** `solid` fills areas, `text` is readable on the page background, `soft` is a tint. */
  colors: {
    light: { solid: '#f0501e', text: '#c23a0d', soft: '#fde7de', on: '#191715' },
    dark: { solid: '#f05a28', text: '#ff9168', soft: '#3a2016', on: '#191715' },
  },
} as const;

export const brandCss = `:root{--brand:${brand.colors.light.solid};--brand-text:${brand.colors.light.text};--brand-soft:${brand.colors.light.soft};--on-brand:${brand.colors.light.on}}
.dark{--brand:${brand.colors.dark.solid};--brand-text:${brand.colors.dark.text};--brand-soft:${brand.colors.dark.soft};--on-brand:${brand.colors.dark.on}}`;
