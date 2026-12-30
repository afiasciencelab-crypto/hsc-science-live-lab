import { Flame, FlaskConical, Orbit, Zap } from 'lucide-react';
import type { SubjectIconKey } from '../data/subjects';

interface SubjectIconProps {
  name: SubjectIconKey;
  className?: string;
  strokeWidth?: number;
}

export function SubjectIcon({ name, className = 'h-5 w-5', strokeWidth = 1.9 }: SubjectIconProps) {
  switch (name) {
    case 'orbit':
      return <Orbit className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'flask':
      return <FlaskConical className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
}
