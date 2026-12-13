import { createRapiKuApi, type AttachmentStore } from './src/backend/api.ts';
import { createD1Executor, type D1LikeDatabase } from './src/backend/db.ts';

interface R2BucketLike {
  put(key: string, value: ArrayBuffer | ArrayBufferView, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null>;
}

export interface Env {
  DB: D1LikeDatabase;
  ATTACHMENTS: R2BucketLike;
  RAPIKU_SESSION_SECRET?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (env.RAPIKU_SESSION_SECRET && typeof process !== 'undefined' && process.env) {
      process.env.RAPIKU_SESSION_SECRET = env.RAPIKU_SESSION_SECRET;
    }

    const attachments: AttachmentStore = {
      async put(key, data, contentType) {
        await env.ATTACHMENTS.put(key, data, { httpMetadata: { contentType } });
      },
      async get(key) {
        const obj = await env.ATTACHMENTS.get(key);
        if (!obj) return null;
        const ab = await obj.arrayBuffer();
        return {
          data: new Uint8Array(ab),
          contentType: obj.httpMetadata?.contentType || 'application/octet-stream',
        };
      },
    };

    const api = createRapiKuApi(() => createD1Executor(env.DB), () => attachments);
    return api.fetch(request);
  },
};
