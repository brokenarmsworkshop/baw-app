package com.brokenarmsworkshop.bawstudio.storage

import android.content.Context
import android.os.Environment
import android.os.StatFs
import android.system.Os
import java.io.File

object StorageMeasure {

    data class VolumeSnapshot(
        val label: String,
        val totalBytes: Long,
        val availableBytes: Long
    )

    fun measure(context: Context): List<VolumeSnapshot> {
        val candidates = mutableListOf<Pair<String, File>>()
        candidates += "Stockage interne" to Environment.getDataDirectory()

        context.getExternalFilesDirs(null).forEachIndexed { index, file ->
            if (file != null) {
                candidates += "Volume partagé ${index + 1}" to file
            }
        }

        return candidates
            .distinctBy { volumeIdentity(it.second) }
            .mapNotNull { (label, file) ->
                runCatching {
                    val stat = StatFs(file.absolutePath)
                    VolumeSnapshot(
                        label = label,
                        totalBytes = stat.totalBytes,
                        availableBytes = stat.availableBytes
                    )
                }.getOrNull()
            }
    }

    private fun volumeIdentity(file: File): String {
        return runCatching { "device:${Os.stat(file.absolutePath).st_dev}" }
            .getOrElse { "path:${file.absolutePath}" }
    }
}
