package com.brokenarmsworkshop.bawstudio

import android.app.Application
import android.net.Uri
import android.provider.OpenableColumns
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.brokenarmsworkshop.bawstudio.media.MediaPermissions
import com.brokenarmsworkshop.bawstudio.media.MediaSize
import com.brokenarmsworkshop.bawstudio.media.MediaStoreInventory
import com.brokenarmsworkshop.bawstudio.media.MediaSummary
import com.brokenarmsworkshop.bawstudio.storage.StorageMeasure
import com.brokenarmsworkshop.bawstudio.util.ByteFormatter
import com.brokenarmsworkshop.bawstudio.util.Sha256Streamer
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.runInterruptible
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class PocUiState(
    val storageText: String = "",
    val inventoryText: String = "",
    val hashText: String = "",
    val measureRunning: Boolean = false,
    val hashRunning: Boolean = false
)

class PocViewModel(application: Application) : AndroidViewModel(application) {

    private val context = getApplication<Application>()
    private val inventory = MediaStoreInventory(context.contentResolver)
    private val sha256Streamer = Sha256Streamer()
    private var measureJob: Job? = null
    private var hashJob: Job? = null
    private var measureGeneration = 0L
    private var hashGeneration = 0L

    private val _uiState = MutableStateFlow(
        PocUiState(
            storageText = context.getString(R.string.measuring),
            hashText = context.getString(R.string.hash_idle)
        )
    )
    val uiState: StateFlow<PocUiState> = _uiState.asStateFlow()

    fun refreshMeasurements() {
        val generation = ++measureGeneration
        measureJob?.cancel()
        _uiState.update {
            it.copy(
                measureRunning = true,
                storageText = context.getString(R.string.measuring)
            )
        }

        measureJob = viewModelScope.launch {
            try {
                measureStorage()
                measureInventory()
            } catch (cancellation: CancellationException) {
                throw cancellation
            } finally {
                if (generation == measureGeneration) {
                    _uiState.update { it.copy(measureRunning = false) }
                }
            }
        }
    }

    fun onPermissionsResult(results: Map<String, Boolean>) {
        if (MediaPermissions.hasAny(context)) {
            refreshMeasurements()
        } else {
            _uiState.update {
                it.copy(inventoryText = context.getString(R.string.permission_denied))
            }
        }
    }

    fun showHashIdle() {
        if (hashJob?.isActive != true) {
            _uiState.update { it.copy(hashText = context.getString(R.string.hash_idle)) }
        }
    }

    fun hashSelectedMedia(uris: List<Uri>) {
        val selected = uris.take(MAX_SELECTION)
        if (selected.isEmpty()) {
            showHashIdle()
            return
        }

        val generation = ++hashGeneration
        hashJob?.cancel()
        val truncation = if (uris.size > selected.size) {
            "\n" + context.getString(R.string.selection_truncated, MAX_SELECTION)
        } else {
            ""
        }
        _uiState.update {
            it.copy(
                hashRunning = true,
                hashText = context.getString(R.string.hashing_count, selected.size) + truncation
            )
        }

        hashJob = viewModelScope.launch {
            val lines = mutableListOf<String>()
            try {
                selected.forEachIndexed { index, uri ->
                    try {
                        val (name, result) = withContext(Dispatchers.IO) { hashOne(uri) }
                        lines += context.getString(
                            R.string.hash_item_format,
                            name,
                            ByteFormatter.format(result.bytesRead),
                            result.sha256
                        )
                    } catch (cancellation: CancellationException) {
                        throw cancellation
                    } catch (error: Exception) {
                        lines += context.getString(
                            R.string.hash_item_error,
                            context.getString(R.string.media_number, index + 1),
                            error.message ?: error.javaClass.simpleName
                        )
                    }
                    _uiState.update { it.copy(hashText = lines.joinToString("\n\n")) }
                }
            } catch (cancellation: CancellationException) {
                throw cancellation
            } finally {
                if (generation == hashGeneration) {
                    _uiState.update { it.copy(hashRunning = false) }
                }
            }
        }
    }

    private suspend fun measureStorage() {
        try {
            val volumes = withContext(Dispatchers.IO) { StorageMeasure.measure(context) }
            val text = if (volumes.isEmpty()) {
                context.getString(R.string.storage_unavailable)
            } else {
                volumes.joinToString("\n") { formatVolume(it) }
            }
            _uiState.update { it.copy(storageText = text) }
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (error: Exception) {
            _uiState.update {
                it.copy(
                    storageText = context.getString(
                        R.string.measure_error,
                        error.message ?: error.javaClass.simpleName
                    )
                )
            }
        }
    }

    private suspend fun measureInventory() {
        val imagesEnabled = MediaPermissions.hasImages(context)
        val videosEnabled = MediaPermissions.hasVideos(context)
        if (!imagesEnabled && !videosEnabled) {
            _uiState.update {
                it.copy(inventoryText = context.getString(R.string.permission_required))
            }
            return
        }

        try {
            val images = if (imagesEnabled) {
                queryCollection { inventory.queryImages() }
            } else {
                MediaSize.unavailable()
            }
            val videos = if (videosEnabled) {
                queryCollection { inventory.queryVideos() }
            } else {
                MediaSize.unavailable()
            }
            val summary = MediaSummary(
                images = images,
                videos = videos,
                partialAccess = MediaPermissions.isPartial(context)
            )
            _uiState.update { it.copy(inventoryText = formatSummary(summary)) }
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (error: Exception) {
            _uiState.update {
                it.copy(
                    inventoryText = context.getString(
                        R.string.inventory_error,
                        error.message ?: error.javaClass.simpleName
                    )
                )
            }
        }
    }

    private suspend fun queryCollection(query: () -> MediaSize): MediaSize {
        return try {
            runInterruptible(Dispatchers.IO) { query() }
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (_: Exception) {
            MediaSize.unavailable()
        }
    }

    private suspend fun hashOne(uri: Uri): Pair<String, Sha256Streamer.Result> {
        val name = runInterruptible(Dispatchers.IO) { queryDisplayName(uri) }
        val result = sha256Streamer.hashUri(context.contentResolver, uri)
        return name to result
    }

    private fun queryDisplayName(uri: Uri): String {
        context.contentResolver.query(
            uri,
            arrayOf(OpenableColumns.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            if (cursor.moveToFirst()) {
                val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (nameIndex >= 0 && !cursor.isNull(nameIndex)) {
                    return cursor.getString(nameIndex)
                }
            }
        }
        return context.getString(R.string.unnamed_media)
    }

    private fun formatVolume(volume: StorageMeasure.VolumeSnapshot): String {
        return "${volume.label} : ${ByteFormatter.format(volume.availableBytes)} disponibles " +
            "sur ${ByteFormatter.format(volume.totalBytes)}"
    }

    private fun formatSummary(summary: MediaSummary): String {
        val lines = mutableListOf<String>()
        lines += formatCollection(context.getString(R.string.images_label), summary.images)
        lines += formatCollection(context.getString(R.string.videos_label), summary.videos)
        lines += context.getString(
            R.string.total_measured_format,
            summary.totalCount,
            ByteFormatter.format(summary.totalBytes)
        )
        if (summary.partialAccess) {
            lines += context.getString(R.string.partial_access)
        }
        if (summary.unknownSizeCount > 0) {
            lines += context.getString(R.string.unknown_sizes, summary.unknownSizeCount)
        }
        if (summary.hasUnavailable) {
            lines += context.getString(R.string.inventory_unavailable)
        }
        return lines.joinToString("\n")
    }

    private fun formatCollection(label: String, size: MediaSize): String {
        if (!size.available) {
            return context.getString(R.string.collection_unavailable, label)
        }
        val base = context.getString(
            R.string.collection_format,
            label,
            size.count,
            ByteFormatter.format(size.bytes)
        )
        return if (size.unknownSizeCount > 0) {
            base + context.getString(R.string.unknown_size_suffix, size.unknownSizeCount)
        } else {
            base
        }
    }

    override fun onCleared() {
        measureGeneration++
        hashGeneration++
        measureJob?.cancel()
        hashJob?.cancel()
        super.onCleared()
    }

    companion object {
        const val MAX_SELECTION = 20
    }
}
