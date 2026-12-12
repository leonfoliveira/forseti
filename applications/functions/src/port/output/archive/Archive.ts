import type { Readable } from "node:stream";

/** A zip archive written as a stream while entries are added. */
export interface Archive {
  /** The archive bytes. It fails when an entry or `abort` fails it. */
  readonly output: Readable;

  addBuffer(path: string, data: Buffer): void;

  /**
   * Adds an entry read from `body`. Resolves once `body` has been fully read
   * into the archive, so callers can bound how many streams are open.
   */
  addStream(path: string, body: Readable, size?: number): Promise<void>;

  /** Adds no more entries; `output` ends after the queued entries. */
  end(): void;

  /** Fails `output` with `error`. */
  abort(error: Error): void;
}

export interface ArchiveFactory {
  /** Creates an archive whose entries are dated `mtime`. */
  create(mtime: Date): Archive;
}
