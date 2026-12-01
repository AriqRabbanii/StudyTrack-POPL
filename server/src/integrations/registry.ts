import { canvasAdapter } from './canvasAdapter.js';
import { icsAdapter } from './icsAdapter.js';
import { moodleAdapter } from './moodleAdapter.js';
import type { IntegrationAdapter, IntegrationConfig } from './types.js';

const ADAPTERS: IntegrationAdapter[] = [icsAdapter, moodleAdapter, canvasAdapter];

export function listAdapters(): IntegrationAdapter[] {
  return ADAPTERS;
}

export function getAdapter(id: string): IntegrationAdapter | null {
  return ADAPTERS.find((adapter) => adapter.id === id) ?? null;
}

export function validateConfig(
  adapter: IntegrationAdapter,
  config: IntegrationConfig,
): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const field of adapter.fields) {
    const value = String(config[field.key] ?? '').trim();
    if (field.required && !value) {
      throw new Error(`${field.label} wajib diisi.`);
    }
    if (value) clean[field.key] = value;
  }
  return clean;
}

export function publicAdapterMeta(adapter: IntegrationAdapter): {
  id: string;
  name: string;
  category: string;
  description: string;
  fields: IntegrationAdapter['fields'];
  docsUrl?: string;
} {
  return {
    id: adapter.id,
    name: adapter.name,
    category: adapter.category,
    description: adapter.description,
    fields: adapter.fields,
    docsUrl: adapter.docsUrl,
  };
}
