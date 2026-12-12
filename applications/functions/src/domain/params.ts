/**
 * Business constants of the functions.
 *
 * - `UNCOMMITTED_ATTACHMENT_MAX_AGE_MS`: time an attachment has to be
 *   committed after its last update before the cleanup deletes it. It matches
 *   the default expiration of upload URLs
 *   (`AWS_S3_SIGNED_UPLOAD_URL_EXPIRATION_SECONDS` in core).
 * - `EXPORT_PREFIX`: key prefix of contest exports in the core bucket; the
 *   bucket's lifecycle rule expires them.
 * - `EXPORT_FORMAT_VERSION`: version of the export layout, written to its
 *   manifest; increment it when the layout changes.
 */
export const params = {
  UNCOMMITTED_ATTACHMENT_MAX_AGE_MS: 60 * 60 * 1000,
  EXPORT_PREFIX: "exports/",
  EXPORT_FORMAT_VERSION: 1,
};
