import yauzl from "yauzl";
import { JsonLogger } from "@/adapter/logger/JsonLogger";
import type { Logger } from "@/port/output/logger/Logger";

/** A logger that keeps its entries in memory. */
export function memoryLogger(): {
  logger: Logger;
  entries: Record<string, unknown>[];
} {
  const entries: Record<string, unknown>[] = [];
  const logger = new JsonLogger((line) =>
    entries.push(JSON.parse(line) as Record<string, unknown>),
  );
  return { logger, entries };
}

const originalEnv = new Map<string, string | undefined>();

/** Sets (or, with undefined, unsets) an environment variable until `restoreEnv`. */
export function stubEnv(name: string, value: string | undefined): void {
  if (!originalEnv.has(name)) {
    originalEnv.set(name, process.env[name]);
  }
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

/** Restores the variables changed by `stubEnv`. */
export function restoreEnv(): void {
  for (const [name, value] of originalEnv) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
  originalEnv.clear();
}

/** Silences the logger's default stdout output. */
export function silenceStdout(): jest.SpyInstance {
  return jest.spyOn(process.stdout, "write").mockImplementation(() => true);
}

/** Reads a whole stream into a buffer. */
export async function readAll(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk as Buffer));
  }
  return Buffer.concat(chunks);
}

/** Reads the entries of a zip, by path. */
export function readZip(zip: Buffer): Promise<Map<string, Buffer>> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(zip, { lazyEntries: true }, (error, zipFile) => {
      if (error) return reject(error);
      const entries = new Map<string, Buffer>();
      zipFile.on("error", reject);
      zipFile.on("end", () => resolve(entries));
      zipFile.on("entry", (entry: yauzl.Entry) => {
        zipFile.openReadStream(entry, (streamError, stream) => {
          if (streamError) return reject(streamError);
          readAll(stream).then((data) => {
            entries.set(entry.fileName, data);
            zipFile.readEntry();
          }, reject);
        });
      });
      zipFile.readEntry();
    });
  });
}
