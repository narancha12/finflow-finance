import React from 'react';
import {
  Briefcase,
  Car,
  Coffee,
  CreditCard,
  Film,
  Gem,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Target,
  TrainFront,
  TrendingUp,
} from 'lucide-react';

interface IconProps {
  size?: number;
  strokeWidth?: number;
}

export const CategoryIcon: React.FC<{ categoryId: string; size?: number }> = ({
  categoryId,
  size = 18,
}) => {
  const props: IconProps = { size, strokeWidth: 1.9 };
  switch (categoryId) {
    case 'groceries':
      return <ShoppingCart {...props} aria-hidden="true" />;
    case 'housing':
      return <Home {...props} aria-hidden="true" />;
    case 'dining':
      return <Coffee {...props} aria-hidden="true" />;
    case 'transport':
      return <TrainFront {...props} aria-hidden="true" />;
    case 'subscriptions':
      return <Repeat {...props} aria-hidden="true" />;
    case 'health':
      return <HeartPulse {...props} aria-hidden="true" />;
    case 'entertainment':
      return <Film {...props} aria-hidden="true" />;
    case 'shopping':
      return <ShoppingBag {...props} aria-hidden="true" />;
    case 'savings_transfer':
      return <Target {...props} aria-hidden="true" />;
    case 'salary':
      return <Briefcase {...props} aria-hidden="true" />;
    case 'freelance':
      return <Laptop {...props} aria-hidden="true" />;
    case 'investments':
      return <TrendingUp {...props} aria-hidden="true" />;
    case 'cashback':
      return <Gift {...props} aria-hidden="true" />;
    default:
      return <CreditCard {...props} aria-hidden="true" />;
  }
};

export const GOAL_ICON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '🛡️', label: 'Подушка безопасности' },
  { value: '💻', label: 'Техника и работа' },
  { value: '✈️', label: 'Путешествие' },
  { value: '🚗', label: 'Автомобиль' },
  { value: '🏠', label: 'Недвижимость' },
  { value: '🎓', label: 'Образование' },
  { value: '💍', label: 'Событие' },
  { value: '📱', label: 'Гаджеты' },
];

export const GoalIcon: React.FC<{ emoji: string; size?: number }> = ({ emoji, size = 20 }) => {
  const props: IconProps = { size, strokeWidth: 1.9 };
  switch (emoji) {
    case '🛡️':
      return <ShieldCheck {...props} aria-hidden="true" />;
    case '💻':
      return <Laptop {...props} aria-hidden="true" />;
    case '✈️':
      return <Plane {...props} aria-hidden="true" />;
    case '🚗':
      return <Car {...props} aria-hidden="true" />;
    case '🏠':
      return <Home {...props} aria-hidden="true" />;
    case '🎓':
      return <GraduationCap {...props} aria-hidden="true" />;
    case '💍':
      return <Gem {...props} aria-hidden="true" />;
    case '📱':
      return <Smartphone {...props} aria-hidden="true" />;
    default:
      return <Target {...props} aria-hidden="true" />;
  }
};
