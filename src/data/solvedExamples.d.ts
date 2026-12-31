export interface SolvedStep {
  text?: string;
  latex?: string;
}

export interface SolvedExample {
  id: string;
  topicId: string;
  boardTag: string;
  title: string;
  question: string;
  svgDiagram?: string;
  givenLines: string[];
  solutionSteps: SolvedStep[];
  answer: string;
}

export const SOLVED_EXAMPLES: SolvedExample[];

export function getExamplesByTopicId(topicId: string): SolvedExample[];
