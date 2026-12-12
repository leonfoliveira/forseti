/** One table of a contest snapshot. */
export type ExportedTable = {
  /** Table name, such as `submission_aud`. */
  name: string;
  /** Number of rows. */
  rows: number;
  /** The rows, as stored, as the text of a JSON array. */
  json: string;
};

/** Every row of a contest, read at the same point in time. */
export type ContestSnapshot = {
  slug: string;
  tables: ExportedTable[];
  /** IDs of the committed, not deleted attachments of the contest. */
  attachmentIds: string[];
};

export interface ContestExportRepository {
  /**
   * Reads, in one consistent snapshot, every row and audit row of the
   * contest, the members and revisions they reference, and the IDs of its
   * committed attachments. Returns null when the contest does not exist.
   */
  readSnapshot(contestId: string): Promise<ContestSnapshot | null>;
}
