export interface PeriodicElementItem {
  z: number;
  symbol: string;
  bnName: string;
  enName: string;
  mass: string;
  group: number;
  period: number;
  category:
    | 'nonmetal'
    | 'noble-gas'
    | 'alkali'
    | 'alkaline-earth'
    | 'metalloid'
    | 'halogen'
    | 'transition'
    | 'post-transition'
    | 'lanthanide'
    | 'actinide';
}

export interface PeriodicTrendItem {
  id: string;
  property: string;
  acrossPeriod: string;
  acrossDirection: 'up' | 'down';
  downGroup: string;
  downDirection: 'up' | 'down';
  reason: string;
  exception: string;
}

export const ELEMENT_CATEGORIES: Record<string, string>;
export const PERIODIC_ELEMENTS: PeriodicElementItem[];
export const PERIODIC_TRENDS: PeriodicTrendItem[];
