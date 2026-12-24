package com.brokenarmsworkshop.bawstudio

import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.ProgressBar
import android.widget.TextView
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.brokenarmsworkshop.bawstudio.media.MediaPermissions
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var refreshButton: Button
    private lateinit var selectMediaButton: Button
    private lateinit var measureProgress: ProgressBar
    private lateinit var hashProgress: ProgressBar
    private lateinit var storageText: TextView
    private lateinit var inventoryText: TextView
    private lateinit var hashText: TextView

    private val viewModel: PocViewModel by viewModels()

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        viewModel.onPermissionsResult(results)
    }

    private val mediaPicker = registerForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia(PocViewModel.MAX_SELECTION)
    ) { uris ->
        if (uris.isEmpty()) {
            viewModel.showHashIdle()
        } else {
            viewModel.hashSelectedMedia(uris)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        refreshButton = findViewById(R.id.refreshButton)
        selectMediaButton = findViewById(R.id.selectMediaButton)
        measureProgress = findViewById(R.id.measureProgress)
        hashProgress = findViewById(R.id.hashProgress)
        storageText = findViewById(R.id.storageText)
        inventoryText = findViewById(R.id.inventoryText)
        hashText = findViewById(R.id.hashText)

        refreshButton.setOnClickListener { refreshMeasurements(requestPermission = true) }
        selectMediaButton.setOnClickListener {
            mediaPicker.launch(
                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)
            )
        }

        lifecycleScope.launch {
            lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
                viewModel.uiState.collect { state -> render(state) }
            }
        }

        if (savedInstanceState == null) {
            viewModel.refreshMeasurements()
        }
    }

    private fun refreshMeasurements(requestPermission: Boolean = false) {
        viewModel.refreshMeasurements()
        if (requestPermission &&
            (!MediaPermissions.hasImages(this) || !MediaPermissions.hasVideos(this))
        ) {
            permissionLauncher.launch(MediaPermissions.required(this))
        }
    }

    private fun render(state: PocUiState) {
        storageText.text = state.storageText
        inventoryText.text = state.inventoryText
        hashText.text = state.hashText

        measureProgress.visibility = if (state.measureRunning) View.VISIBLE else View.GONE
        hashProgress.visibility = if (state.hashRunning) View.VISIBLE else View.GONE
        refreshButton.isEnabled = !state.measureRunning
        selectMediaButton.isEnabled = !state.hashRunning
    }
}
