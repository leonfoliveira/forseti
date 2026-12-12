import { PassThrough, type Readable } from "node:stream";
import { ZipFile } from "yazl";
import type { Archive, ArchiveFactory } from "@/port/output/archive/Archive";

/**
 * A streamed zip written by yazl, which uses ZIP64 where an entry or the
 * archive needs it. Entries are deflated.
 */
export class YazlArchive implements Archive {
  private readonly zip = new ZipFile();
  readonly output: Readable = new PassThrough();

  constructor(private readonly mtime: Date) {
    // yazl emits an error when an entry stream fails or has the wrong size.
    this.zip.on("error", (error: Error) => this.abort(error));
    (this.zip.outputStream as Readable).pipe(this.output as PassThrough);
    // The consumer sees errors through its own listeners. Without this one,
    // failing the output after the consumer stopped reading (a failed upload)
    // would be an unhandled error event and crash the process.
    this.output.on("error", () => {});
  }

  addBuffer(path: string, data: Buffer): void {
    this.zip.addBuffer(data, path, { mtime: this.mtime });
  }

  /**
   * yazl does not notice when an entry stream fails or is destroyed: it would
   * wait for it forever. Either fails the entry and the whole archive.
   */
  addStream(path: string, body: Readable, size?: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const fail = (error: Error) => {
        this.abort(error);
        reject(error);
      };
      body.once("end", resolve);
      body.once("error", fail);
      body.once("close", () => {
        if (!body.readableEnded) {
          fail(new Error(`${path} closed before its end`));
        }
      });
      this.zip.addReadStream(body, path, {
        mtime: this.mtime,
        ...(size === undefined ? {} : { size }),
      });
    });
  }

  end(): void {
    this.zip.end();
  }

  abort(error: Error): void {
    this.output.destroy(error);
  }
}

export class YazlArchiveFactory implements ArchiveFactory {
  create(mtime: Date): Archive {
    return new YazlArchive(mtime);
  }
}
