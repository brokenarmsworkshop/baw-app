package com.brokenarmsworkshop.bawstudio.util

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test
import java.security.MessageDigest

class Sha256StreamerTest {

    @Test
    fun `hash ABC avec un petit tampon`() = runTest {
        val result = Sha256Streamer(bufferSize = 2).hash("abc".byteInputStream())

        assertEquals(
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
            result.sha256
        )
        assertEquals(3L, result.bytesRead)
    }

    @Test
    fun `hash d un flux vide`() = runTest {
        val result = Sha256Streamer(bufferSize = 8).hash(ByteArray(0).inputStream())

        assertEquals(
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            result.sha256
        )
        assertEquals(0L, result.bytesRead)
    }

    @Test
    fun `hash au delà de la limite du tampon`() = runTest {
        val data = ByteArray(1024 * 1024 + 17) { index -> (index % 251).toByte() }
        val expected = MessageDigest.getInstance("SHA-256")
            .digest(data)
            .joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }

        val result = Sha256Streamer(bufferSize = 1024).hash(data.inputStream())

        assertEquals(expected, result.sha256)
        assertEquals(data.size.toLong(), result.bytesRead)
    }

    @Test(expected = IllegalArgumentException::class)
    fun `refuse un tampon invalide`() {
        Sha256Streamer(bufferSize = 0)
    }
}
