import { Briefcase, Dumbbell, Moon, TrainFront, UserRound, Utensils, type LucideIcon } from 'lucide-react';
import type { Category } from '../domain/types';

/** One colour and icon per kind of activity, the same everywhere a day is drawn. */
export const CATEGORY: Record<Category, { label: string; icon: LucideIcon; solid: string; soft: string; dot: string; ink: string }> = {
  work: { label: 'Work and study', icon: Briefcase, solid: 'bg-work text-surface', soft: 'bg-work-soft text-work-ink', dot: 'bg-work', ink: 'text-work-ink' },
  commute: { label: 'Commute', icon: TrainFront, solid: 'bg-work/75 text-surface', soft: 'bg-work-soft text-work-ink', dot: 'bg-work/60', ink: 'text-work-ink' },
  training: { label: 'Training', icon: Dumbbell, solid: 'bg-train text-surface', soft: 'bg-train-soft text-train-ink', dot: 'bg-train', ink: 'text-train-ink' },
  meal: { label: 'Meals', icon: Utensils, solid: 'bg-meal text-surface', soft: 'bg-meal-soft text-meal-ink', dot: 'bg-meal', ink: 'text-meal-ink' },
  sleep: { label: 'Sleep and rest', icon: Moon, solid: 'bg-rest text-surface', soft: 'bg-rest-soft text-rest-ink', dot: 'bg-rest', ink: 'text-rest-ink' },
  personal: { label: 'Personal', icon: UserRound, solid: 'bg-own text-surface', soft: 'bg-own-soft text-own-ink', dot: 'bg-own', ink: 'text-own-ink' },
};
