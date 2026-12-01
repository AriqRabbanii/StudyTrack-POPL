import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { getDb } from '../store/db.js';
import type { IntegrationConfig } from '../integrations/types.js';

const ALGORITHM = 'aes-256-gcm';

function getKey(): Buffer {
  const secret = env.AUTH_SECRET || getDb().meta.authSecret;
  return crypto.scryptSync(secret, 'studytrack-integration-config', 32);
}

export function encryptConfig(config: IntegrationConfig): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(config), 'utf-8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptConfig(payload: string): IntegrationConfig {
  const [version, ivPart, tagPart, dataPart] = payload.split('.');
  if (version !== 'v1' || !ivPart || !tagPart || !dataPart) {
    throw new Error('Format konfigurasi integrasi tidak valid.');
  }
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getKey(),
    Buffer.from(ivPart, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataPart, 'base64url')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf-8')) as IntegrationConfig;
}
