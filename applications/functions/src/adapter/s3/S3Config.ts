export interface S3Config {
  /**
   * Whether to address buckets by path (`<endpoint>/<bucket>`) instead of by
   * subdomain, for emulators such as Floci whose bucket subdomains do not
   * resolve.
   */
  forcePathStyle: boolean;
}
