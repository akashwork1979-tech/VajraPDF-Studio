package com.vajrapdf.studio.data.pdf

import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.Locale

data class TtsUiState(
    val isReady: Boolean = false,
    val isSpeaking: Boolean = false,
    val isPaused: Boolean = false,
    val languageTag: String = "en-US",
    val speechRate: Float = 1.0f,
    val currentChunkIndex: Int = 0,
    val totalChunks: Int = 0
)

class PdfTtsManager(context: Context) {

    private val _state = MutableStateFlow(TtsUiState())
    val state: StateFlow<TtsUiState> = _state.asStateFlow()

    private var tts: TextToSpeech? = null
    private var chunks: List<String> = emptyList()

    init {
        tts = TextToSpeech(context.applicationContext) { status ->
            if (status == TextToSpeech.SUCCESS) {
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        val idx = utteranceId?.removePrefix("chunk_")?.toIntOrNull() ?: 0
                        _state.value = _state.value.copy(isSpeaking = true, isPaused = false, currentChunkIndex = idx)
                    }

                    override fun onDone(utteranceId: String?) {
                        val idx = utteranceId?.removePrefix("chunk_")?.toIntOrNull() ?: 0
                        if (idx >= chunks.lastIndex) {
                            _state.value = _state.value.copy(isSpeaking = false, isPaused = false)
                        }
                    }

                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        _state.value = _state.value.copy(isSpeaking = false)
                    }
                })
                applyLocale(_state.value.languageTag)
                _state.value = _state.value.copy(isReady = true)
            }
        }
    }

    fun setLanguage(languageTag: String) {
        _state.value = _state.value.copy(languageTag = languageTag)
        applyLocale(languageTag)
    }

    fun setSpeechRate(rate: Float) {
        val clamped = rate.coerceIn(0.5f, 2.0f)
        _state.value = _state.value.copy(speechRate = clamped)
        tts?.setSpeechRate(clamped)
    }

    fun speakText(fullPageText: String) {
        val engine = tts ?: return
        val clean = fullPageText.trim()
        if (clean.isEmpty()) return

        chunks = splitIntoUtterances(clean)
        _state.value = _state.value.copy(totalChunks = chunks.size, currentChunkIndex = 0, isPaused = false)
        enqueueFromIndex(engine, 0)
    }

    fun pause() {
        tts?.stop()
        _state.value = _state.value.copy(isSpeaking = false, isPaused = true)
    }

    fun resume() {
        val engine = tts ?: return
        if (chunks.isEmpty()) return
        enqueueFromIndex(engine, _state.value.currentChunkIndex)
    }

    fun stop() {
        tts?.stop()
        chunks = emptyList()
        _state.value = _state.value.copy(isSpeaking = false, isPaused = false, currentChunkIndex = 0, totalChunks = 0)
    }

    fun shutdown() {
        tts?.stop()
        tts?.shutdown()
        tts = null
    }

    private fun applyLocale(tag: String) {
        val locale = Locale.forLanguageTag(tag)
        tts?.language = locale
        tts?.setSpeechRate(_state.value.speechRate)
    }

    private fun enqueueFromIndex(engine: TextToSpeech, startIndex: Int) {
        engine.stop()
        engine.setSpeechRate(_state.value.speechRate)
        for (i in startIndex until chunks.size) {
            val mode = if (i == startIndex) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
            engine.speak(chunks[i], mode, null, "chunk_$i")
        }
        _state.value = _state.value.copy(isSpeaking = true, isPaused = false)
    }

    private fun splitIntoUtterances(text: String, maxLen: Int = 350): List<String> {
        val sentences = text.split(Regex("(?<=[.!?।\\n])\\s+"))
        val out = mutableListOf<String>()
        val current = StringBuilder()
        for (sentence in sentences) {
            if (current.length + sentence.length > maxLen && current.isNotEmpty()) {
                out.add(current.toString().trim())
                current.clear()
            }
            current.append(sentence).append(' ')
        }
        if (current.isNotBlank()) out.add(current.toString().trim())
        return out
    }
}
