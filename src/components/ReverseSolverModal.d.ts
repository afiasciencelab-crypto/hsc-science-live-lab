import type { ReactNode } from 'react';

export interface ReverseSolverModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSolverId?: string | null;
}

export function ReverseSolverModal(props: ReverseSolverModalProps): JSX.Element;
