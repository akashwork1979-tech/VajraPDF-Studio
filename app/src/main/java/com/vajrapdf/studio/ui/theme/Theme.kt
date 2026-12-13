package com.vajrapdf.studio.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext

private val LightColorScheme = lightColorScheme(
    primary = Color(0xFF0F4C5C),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFCDEEF6),
    onPrimaryContainer = Color(0xFF001F27),
    secondary = Color(0xFF4A626A),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFCDE7F0),
    onSecondaryContainer = Color(0xFF051F26),
    tertiary = Color(0xFF0F766E),
    onTertiary = Color(0xFFFFFFFF),
    background = Color(0xFFF7F9FA),
    onBackground = Color(0xFF171C1E),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF171C1E),
    surfaceVariant = Color(0xFFE7EEF1),
    onSurfaceVariant = Color(0xFF40484B),
    outline = Color(0xFF70787C)
)

private val DarkColorScheme = darkColorScheme(
    primary = Color(0xFF7DD3E8),
    onPrimary = Color(0xFF003642),
    primaryContainer = Color(0xFF004E5F),
    onPrimaryContainer = Color(0xFFCDEEF6),
    secondary = Color(0xFFB1CBD4),
    onSecondary = Color(0xFF1C343B),
    secondaryContainer = Color(0xFF334A52),
    onSecondaryContainer = Color(0xFFCDE7F0),
    tertiary = Color(0xFF5EEAD4),
    onTertiary = Color(0xFF003731),
    background = Color(0xFF0F1416),
    onBackground = Color(0xFFE0E3E5),
    surface = Color(0xFF151B1E),
    onSurface = Color(0xFFE0E3E5),
    surfaceVariant = Color(0xFF232C30),
    onSurfaceVariant = Color(0xFFC0C8CC),
    outline = Color(0xFF8A9296)
)

@Composable
fun VajraPdfTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    dynamicColor: Boolean = false,
    content: @Composable () -> Unit
) {
    val context = LocalContext.current
    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }
        darkTheme -> DarkColorScheme
        else -> LightColorScheme
    }

    MaterialTheme(
        colorScheme = colorScheme,
        content = content
    )
}
