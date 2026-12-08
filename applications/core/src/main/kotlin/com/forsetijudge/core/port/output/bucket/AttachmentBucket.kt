package com.forsetijudge.core.port.output.bucket

import com.forsetijudge.core.domain.entity.Attachment

interface AttachmentBucket {
    /**
     * Returns the download URL for an attachment
     *
     * @param attachment the attachment metadata
     * @return the download URL
     */
    fun getDownloadUrl(attachment: Attachment): String

    /**
     * Returns the upload URL for an attachment. The URL accepts only an upload of exactly [size] bytes.
     *
     * @param attachment the attachment metadata
     * @param size the exact size in bytes of the data to be uploaded
     * @return the upload URL
     */
    fun getUploadUrl(
        attachment: Attachment,
        size: Long,
    ): String

    /**
     * Returns the size of the uploaded attachment data
     *
     * @param attachment the attachment metadata
     * @return the size in bytes, or null when the data has not been uploaded
     */
    fun getSize(attachment: Attachment): Long?

    /**
     * Downloads the attachment data
     *
     * @param attachment the attachment metadata
     * @return the attachment data as a byte array
     */
    fun download(attachment: Attachment): ByteArray

    /**
     * Uploads the attachment data
     *
     * @param attachment the attachment metadata
     * @param data the attachment data as a byte array
     */
    fun upload(
        attachment: Attachment,
        data: ByteArray,
    )
}
