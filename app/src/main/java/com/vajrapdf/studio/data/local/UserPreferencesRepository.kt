package com.vajrapdf.studio.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "vajrapdf_prefs")

enum class ReadingColorMode { NORMAL, NIGHT, SEPIA }
enum class ScrollAxis { VERTICAL, HORIZONTAL }
enum class FitMode { FIT_WIDTH, FIT_PAGE }

data class ReaderPreferences(
    val colorMode: ReadingColorMode = ReadingColorMode.NORMAL,
    val scrollAxis: ScrollAxis = ScrollAxis.VERTICAL,
    val fitMode: FitMode = FitMode.FIT_WIDTH,
    val ttsLanguageTag: String = "en-US", // Supports "en-US", "en-IN", "hi-IN"
    val ttsSpeed: Float = 1.0f,
    val appDarkTheme: Boolean = false
)

class UserPreferencesRepository(private val context: Context) {

    private object Keys {
        val COLOR_MODE = stringPreferencesKey("color_mode")
        val SCROLL_AXIS = stringPreferencesKey("scroll_axis")
        val FIT_MODE = stringPreferencesKey("fit_mode")
        val TTS_LANG = stringPreferencesKey("tts_lang")
        val TTS_SPEED = floatPreferencesKey("tts_speed")
        val DARK_THEME = booleanPreferencesKey("dark_theme")
    }

    val preferencesFlow: Flow<ReaderPreferences> = context.dataStore.data.map { prefs ->
        ReaderPreferences(
            colorMode = prefs[Keys.COLOR_MODE]?.let { runCatching { ReadingColorMode.valueOf(it) }.getOrNull() }
                ?: ReadingColorMode.NORMAL,
            scrollAxis = prefs[Keys.SCROLL_AXIS]?.let { runCatching { ScrollAxis.valueOf(it) }.getOrNull() }
                ?: ScrollAxis.VERTICAL,
            fitMode = prefs[Keys.FIT_MODE]?.let { runCatching { FitMode.valueOf(it) }.getOrNull() }
                ?: FitMode.FIT_WIDTH,
            ttsLanguageTag = prefs[Keys.TTS_LANG] ?: "en-US",
            ttsSpeed = prefs[Keys.TTS_SPEED] ?: 1.0f,
            appDarkTheme = prefs[Keys.DARK_THEME] ?: false
        )
    }

    suspend fun setColorMode(mode: ReadingColorMode) {
        context.dataStore.edit { it[Keys.COLOR_MODE] = mode.name }
    }

    suspend fun setScrollAxis(axis: ScrollAxis) {
        context.dataStore.edit { it[Keys.SCROLL_AXIS] = axis.name }
    }

    suspend fun setFitMode(fitMode: FitMode) {
        context.dataStore.edit { it[Keys.FIT_MODE] = fitMode.name }
    }

    suspend fun setTtsLanguage(languageTag: String) {
        context.dataStore.edit { it[Keys.TTS_LANG] = languageTag }
    }

    suspend fun setTtsSpeed(speed: Float) {
        context.dataStore.edit { it[Keys.TTS_SPEED] = speed.coerceIn(0.5f, 2.0f) }
    }

    suspend fun setDarkTheme(enabled: Boolean) {
        context.dataStore.edit { it[Keys.DARK_THEME] = enabled }
    }
}
