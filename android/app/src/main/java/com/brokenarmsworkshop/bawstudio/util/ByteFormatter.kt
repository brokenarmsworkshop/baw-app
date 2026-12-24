package com.brokenarmsworkshop.bawstudio.util

import java.util.Locale

object ByteFormatter {
    private val units = arrayOf("o", "Kio", "Mio", "Gio", "Tio", "Pio", "Eio")

    fun format(bytes: Long): String {
        if (bytes <= 0L) return "0 o"

        var value = bytes.toDouble()
        var unitIndex = 0
        while (value >= 1024.0 && unitIndex < units.lastIndex) {
            value /= 1024.0
            unitIndex++
        }

        if (unitIndex == 0) return "$bytes o"
        return String.format(Locale.FRANCE, "%.1f %s", value, units[unitIndex])
    }
}
