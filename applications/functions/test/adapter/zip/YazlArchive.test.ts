import { Readable } from "node:stream";
import { YazlArchiveFactory } from "@/adapter/zip/YazlArchive";
import { readAll, readZip } from "@/test/helpers";

const mtime = new Date("2026-12-12T10:00:00Z");

describe("YazlArchive", () => {
  it("writes buffer and stream entries to the output", async () => {
    const archive = new YazlArchiveFactory().create(mtime);
    const output = readAll(archive.output);

    archive.addBuffer("entities/contest.json", Buffer.from("[]"));
    const added = archive.addStream(
      "attachments/a",
      Readable.from([Buffer.from("hello "), Buffer.from("world")]),
      11,
    );
    archive.end();

    await expect(added).resolves.toBeUndefined();
    const entries = await readZip(await output);
    expect([...entries.keys()]).toEqual([
      "entities/contest.json",
      "attachments/a",
    ]);
    expect(entries.get("entities/contest.json")?.toString()).toBe("[]");
    expect(entries.get("attachments/a")?.toString()).toBe("hello world");
  });

  it("accepts a stream of unknown size", async () => {
    const archive = new YazlArchiveFactory().create(mtime);
    const output = readAll(archive.output);

    await Promise.all([
      archive.addStream("a", Readable.from([Buffer.from("data")])),
      Promise.resolve(archive.end()),
    ]);

    expect((await readZip(await output)).get("a")?.toString()).toBe("data");
  });

  it("fails the entry and the output when a stream fails", async () => {
    const archive = new YazlArchiveFactory().create(mtime);
    const output = readAll(archive.output);
    const body = new Readable({
      read() {
        this.destroy(new Error("connection reset"));
      },
    });

    const added = archive.addStream("a", body);
    archive.end();

    await expect(added).rejects.toThrow("connection reset");
    await expect(output).rejects.toThrow();
  });

  it("fails the entry and the output when its stream is destroyed before its end", async () => {
    const archive = new YazlArchiveFactory().create(mtime);
    const output = readAll(archive.output);
    const body = new Readable({ read() {} });

    const added = archive.addStream("a", body);
    body.destroy();

    await expect(added).rejects.toThrow("a closed before its end");
    await expect(output).rejects.toThrow("a closed before its end");
  });

  it("fails the output when a stream does not have its size", async () => {
    const archive = new YazlArchiveFactory().create(mtime);
    const output = readAll(archive.output);

    void archive
      .addStream("a", Readable.from([Buffer.from("abc")]), 10)
      .catch(() => {});
    archive.end();

    await expect(output).rejects.toThrow();
  });

  it("fails the output when aborted", async () => {
    const archive = new YazlArchiveFactory().create(mtime);
    const output = readAll(archive.output);

    archive.abort(new Error("stopped"));

    await expect(output).rejects.toThrow("stopped");
  });

  it("can be aborted after its consumer stopped reading", () => {
    const archive = new YazlArchiveFactory().create(mtime);

    expect(() => archive.abort(new Error("stopped"))).not.toThrow();
    expect(archive.output.destroyed).toBe(true);
  });
});
