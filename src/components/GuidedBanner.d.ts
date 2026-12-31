export interface GuidedReadout {
  label: string;
  value: string | number;
  unit?: string;
  toneClass?: string;
}

export interface GuidedBannerProps {
  title?: string;
  text: string;
  readouts?: GuidedReadout[];
  className?: string;
}

export function GuidedBanner(props: GuidedBannerProps): JSX.Element;

export interface PracticalStepHeaderProps {
  step: 1 | 2 | 3;
  title: string;
  hint?: string;
  className?: string;
}

export function PracticalStepHeader(props: PracticalStepHeaderProps): JSX.Element;

