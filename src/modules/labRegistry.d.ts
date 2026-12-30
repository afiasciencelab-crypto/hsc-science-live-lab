import type { ComponentType } from 'react';
import type { TopicWithContext } from '../data/syllabusData';

export type WorkspaceTabId = 'simulation' | 'formula' | 'why' | 'practical' | 'application';

export interface CustomLabProps {
  topic: TopicWithContext;
  activeTab: WorkspaceTabId;
}

export const customLabRegistry: Record<string, ComponentType<CustomLabProps> | undefined>;
