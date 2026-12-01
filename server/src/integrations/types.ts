export type IntegrationCategory = 'calendar' | 'lms';

export interface IntegrationField {
  key: string;
  label: string;
  type: 'url' | 'text' | 'password' | 'number';
  required: boolean;
  placeholder?: string;
  help?: string;
}

export interface RemoteCourse {
  externalId: string;
  name: string;
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  start: string;
  end: string;
  room: string;
  color?: string;
}

export interface RemoteTask {
  externalId: string;
  title: string;
  courseName?: string;
  deadline: string;
  priority?: 'rendah' | 'sedang' | 'tinggi';
  description?: string;
}

export interface IntegrationResult {
  courses: RemoteCourse[];
  tasks: RemoteTask[];
  fetchedAt: string;
  sourceLabel: string;
  warnings: string[];
}

export interface IntegrationAdapter {
  id: string;
  name: string;
  category: IntegrationCategory;
  description: string;
  fields: IntegrationField[];
  docsUrl?: string;
  fetch(config: Record<string, string>): Promise<IntegrationResult>;
}

export type IntegrationConfig = Record<string, string>;
