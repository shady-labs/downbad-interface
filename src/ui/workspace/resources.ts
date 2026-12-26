import type { Request } from '../shared/http';

export type FeatureCommand = 'new-monitor' | 'add-server' | 'add-docker' | 'add-cloud' | 'new-alert' | 'new-component' | 'post-incident' | 'page-settings';

export interface FeatureProps {
  api: Request;
  workspace: string;
  demo: boolean;
  visit?: boolean;
  cloudTarget?: string;
  both?: boolean;
  pilot: boolean;
  revision: number;
  incidentDrafts?: Map<string, unknown>;
  command?: FeatureCommand;
  consumeCommand?(): void;
}
