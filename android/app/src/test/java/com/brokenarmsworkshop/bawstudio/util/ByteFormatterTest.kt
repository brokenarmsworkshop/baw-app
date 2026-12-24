package com.brokenarmsworkshop.bawstudio.util

import org.junit.Assert.assertEquals
import org.junit.Test

class ByteFormatterTest {

    @Test
    fun `formate zéro et les octets`() {
        assertEquals("0 o", ByteFormatter.format(0L))
        assertEquals("0 o", ByteFormatter.format(-1L))
        assertEquals("512 o", ByteFormatter.format(512L))
    }

    @Test
    fun `formate les unités binaires en français`() {
        assertEquals("1,0 Kio", ByteFormatter.format(1024L))
        assertEquals("1,5 Kio", ByteFormatter.format(1536L))
        assertEquals("1,0 Mio", ByteFormatter.format(1024L * 1024L))
        assertEquals("1,0 Gio", ByteFormatter.format(1024L * 1024L * 1024L))
    }
}
