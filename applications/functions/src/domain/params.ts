/**
 * Business constants of the functions.
 *
 * - `UNCOMMITTED_ATTACHMENT_MAX_AGE_MS`: how long after its last update an
 *   uncommitted attachment is kept before the cleanup deletes it: twice the
 *   default expiration of upload URLs (`AWS_S3_SIGNED_UPLOAD_URL_EXPIRATION_SECONDS`
 *   in core, one hour), which is also the window core has to commit it. The
 *   margin keeps the cleanup away from a commit in progress at the end of the
 *   window and from a clock difference between core and the function. The
 *   daily schedule (the `Functions` component of the production CDK app) runs
 *   at 00:00 UTC plus this age.
 * - `EXPORT_PREFIX`: key prefix of contest exports in the core bucket; the
 *   bucket's lifecycle rule expires them.
 * - `EXPORT_FORMAT_VERSION`: version of the export layout, written to its
 *   manifest; increment it when the layout changes.
 */
export const params = {
  UNCOMMITTED_ATTACHMENT_MAX_AGE_MS: 2 * 60 * 60 * 1000,
  EXPORT_PREFIX: "exports/",
  EXPORT_FORMAT_VERSION: 1,
};
