import type { Readable } from "node:stream";

export type ExportLocation = { bucket: string; key: string };

export interface ExportBucket {
  /**
   * Uploads `body` to `key`, reading it as it is produced. Rejects, leaving
   * no object, when the upload or `body` fails.
   */
  upload(key: string, body: Readable): Promise<ExportLocation>;
}
