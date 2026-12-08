/**
 * Time an attachment has to be committed after its last update before the
 * cleanup deletes it. It matches the default expiration of upload URLs
 * (`AWS_S3_SIGNED_UPLOAD_URL_EXPIRATION_SECONDS` in core).
 */
export const params = {
  UNCOMMITTED_ATTACHMENT_MAX_AGE_MS: 60 * 60 * 1000,
};
