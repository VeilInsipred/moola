import {
  BookOpen,
  Briefcase,
  Bus,
  HeartPulse,
  HelpCircle,
  Receipt,
  ShoppingBag,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type { Category } from '../domain/types';

export function CategoryIcon({
  category,
  size = 18,
}: {
  category: Category | null | undefined;
  size?: number;
}) {
  switch (category) {
    case 'Food':
      return <Utensils size={size} strokeWidth={2} />;
    case 'Transport':
      return <Bus size={size} strokeWidth={2} />;
    case 'Shopping':
      return <ShoppingBag size={size} strokeWidth={2} />;
    case 'Education':
      return <BookOpen size={size} strokeWidth={2} />;
    case 'Bills':
      return <Receipt size={size} strokeWidth={2} />;
    case 'Leisure':
      return <Sparkles size={size} strokeWidth={2} />;
    case 'Health':
      return <HeartPulse size={size} strokeWidth={2} />;
    case 'Other':
      return <Briefcase size={size} strokeWidth={2} />;
    default:
      return <HelpCircle size={size} strokeWidth={2} />;
  }
}
