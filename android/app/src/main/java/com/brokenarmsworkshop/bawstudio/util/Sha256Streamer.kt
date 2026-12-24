package com.brokenarmsworkshop.bawstudio.util

import android.content.ContentResolver
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.runInterruptible
import java.io.IOException
import java.io.InputStream
import java.security.MessageDigest

class Sha256Streamer(private val bufferSize: Int = 1024 * 1024) {

    init {
        require(bufferSize > 0) { "La taille du tampon doit être positive" }
    }

    data class Result(
        val sha256: String,
        val bytesRead: Long
    )

    suspend fun hash(input: InputStream): Result {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(bufferSize)
        var total = 0L

        while (true) {
            currentCoroutineContext().ensureActive()
            val read = runInterruptible(Dispatchers.IO) { input.read(buffer) }
            if (read < 0) break
            if (read == 0) {
                val value = runInterruptible(Dispatchers.IO) { input.read() }
                if (value < 0) break
                digest.update(value.toByte())
                total++
                continue
            }
            digest.update(buffer, 0, read)
            total += read
        }

        val hex = digest.digest().joinToString("") { byte ->
            "%02x".format(byte.toInt() and 0xff)
        }
        return Result(sha256 = hex, bytesRead = total)
    }

    suspend fun hashUri(resolver: ContentResolver, uri: Uri): Result {
        val stream = runInterruptible(Dispatchers.IO) { resolver.openInputStream(uri) }
            ?: throw IOException("Impossible d’ouvrir le média sélectionné")
        return stream.use { hash(it) }
    }
}
