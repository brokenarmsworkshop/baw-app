package com.brokenarmsworkshop.bawstudio.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MediaSummaryTest {

    @Test
    fun `additionne les images et les vidéos`() {
        val summary = MediaSummary(
            images = MediaSize(count = 2, bytes = 100L),
            videos = MediaSize(count = 3, bytes = 200L)
        )

        assertEquals(2, summary.imageCount)
        assertEquals(100L, summary.imageBytes)
        assertEquals(3, summary.videoCount)
        assertEquals(200L, summary.videoBytes)
        assertEquals(5, summary.totalCount)
        assertEquals(300L, summary.totalBytes)
    }

    @Test
    fun `distingue indisponible partiel et tailles inconnues`() {
        val summary = MediaSummary(
            images = MediaSize.unavailable(),
            videos = MediaSize(count = 2, bytes = 50L, unknownSizeCount = 1),
            partialAccess = true
        )

        assertTrue(summary.hasUnavailable)
        assertTrue(summary.partialAccess)
        assertEquals(1, summary.unknownSizeCount)
        assertEquals(2, summary.totalCount)
        assertEquals(50L, summary.totalBytes)
    }

    @Test
    fun `accumule les tailles nulles et négatives comme inconnues`() {
        val accumulator = MediaSizeAccumulator()
        accumulator.add(100L)
        accumulator.add(null)
        accumulator.add(-1L)
        accumulator.add(50L)

        val size = accumulator.snapshot()
        assertEquals(4, size.count)
        assertEquals(150L, size.bytes)
        assertEquals(2, size.unknownSizeCount)
        assertTrue(size.available)
    }
}
