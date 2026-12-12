export type ExportContestCommand = {
  /** ID of the contest to export, deleted or not. */
  contestId: string;
  /** Current time: names the export and dates its entries. */
  now: Date;
};

export type ExportContestResult = {
  /** Bucket the export was written to. */
  bucket: string;
  /** Key of the zip in the bucket. */
  key: string;
  /** Rows exported per table. */
  rows: Record<string, number>;
  /** Attachment files added to the export. */
  attachments: number;
  /** Committed attachments whose object is missing from the bucket. */
  missingAttachments: number;
};

/**
 * Writes one zip with every row and audit row of a contest and the files of
 * its committed attachments, for audits and for reproducing the contest in
 * another environment.
 */
export interface ExportContestUseCase {
  execute(command: ExportContestCommand): Promise<ExportContestResult>;
}
