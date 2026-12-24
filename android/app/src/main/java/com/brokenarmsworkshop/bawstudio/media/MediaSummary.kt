package com.brokenarmsworkshop.bawstudio.media

data class MediaSize(
    val count: Int = 0,
    val bytes: Long = 0L,
    val available: Boolean = true,
    val unknownSizeCount: Int = 0
) {
    companion object {
        fun unavailable(): MediaSize = MediaSize(available = false)
    }
}

data class MediaSummary(
    val images: MediaSize,
    val videos: MediaSize,
    val partialAccess: Boolean = false
) {
    val imageCount: Int get() = images.count
    val imageBytes: Long get() = images.bytes
    val videoCount: Int get() = videos.count
    val videoBytes: Long get() = videos.bytes
    val totalCount: Int get() = images.count + videos.count
    val totalBytes: Long get() = images.bytes + videos.bytes
    val unknownSizeCount: Int get() = images.unknownSizeCount + videos.unknownSizeCount
    val hasUnavailable: Boolean get() = !images.available || !videos.available
}

class MediaSizeAccumulator {
    private var count = 0
    private var bytes = 0L
    private var unknownSizeCount = 0

    fun add(size: Long?) {
        count++
        if (size == null || size < 0L) {
            unknownSizeCount++
        } else {
            bytes += size
        }
    }

    fun snapshot(): MediaSize = MediaSize(
        count = count,
        bytes = bytes,
        available = true,
        unknownSizeCount = unknownSizeCount
    )
}
