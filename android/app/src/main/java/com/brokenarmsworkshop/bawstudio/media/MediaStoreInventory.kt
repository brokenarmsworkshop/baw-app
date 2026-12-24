package com.brokenarmsworkshop.bawstudio.media

import android.content.ContentResolver
import android.net.Uri
import android.provider.MediaStore

class MediaStoreInventory(private val resolver: ContentResolver) {

    fun queryImages(): MediaSize = query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI)

    fun queryVideos(): MediaSize = query(MediaStore.Video.Media.EXTERNAL_CONTENT_URI)

    private fun query(collection: Uri): MediaSize {
        val projection = arrayOf(MediaStore.MediaColumns.SIZE)
        val cursor = resolver.query(collection, projection, null, null, null)
            ?: return MediaSize.unavailable()

        return cursor.use {
            val accumulator = MediaSizeAccumulator()
            val sizeIndex = it.getColumnIndex(MediaStore.MediaColumns.SIZE)
            while (it.moveToNext()) {
                val size = if (sizeIndex >= 0 && !it.isNull(sizeIndex)) {
                    it.getLong(sizeIndex)
                } else {
                    null
                }
                accumulator.add(size)
            }
            accumulator.snapshot()
        }
    }
}
