package com.leoelicos.ingre.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Light palette from client/src/styles/theme.css
val Cream = Color(0xFFFFF8F0)
val White = Color(0xFFFFFFFF)
val Green = Color(0xFF2F7D4F)
val Coral = Color(0xFFE8553D)
val CoralAccessible = Color(0xFFC43B25)
val Ink = Color(0xFF2B2B2B)
val Stone = Color(0xFF6B6460)
val Amber = Color(0xFFB45309)

// Dark palette from client/src/styles/theme.css (@media prefers-color-scheme: dark)
val Night = Color(0xFF141815)
val Charcoal = Color(0xFF202622)
val Mint = Color(0xFF74C995)
val OnMint = Color(0xFF0F1A13)
val Salmon = Color(0xFFFF8A73)
val Paper = Color(0xFFF2EDE7)
val Ash = Color(0xFFBDB5AE)
val Gold = Color(0xFFF5B041)
val TintDinnerDark = Color(0xFF1F3A2A)

internal val IngreLightColors = lightColorScheme(
    primary = Green,
    onPrimary = White,
    secondary = CoralAccessible,
    onSecondary = White,
    background = Cream,
    onBackground = Ink,
    surface = White,
    onSurface = Ink,
    surfaceVariant = Color(0xFFE6F2EA),
    onSurfaceVariant = Stone,
    error = Amber,
    onError = White
)

internal val IngreDarkColors = darkColorScheme(
    primary = Mint,
    onPrimary = OnMint,
    secondary = Salmon,
    onSecondary = Night,
    background = Night,
    onBackground = Paper,
    surface = Charcoal,
    onSurface = Paper,
    surfaceVariant = TintDinnerDark,
    onSurfaceVariant = Ash,
    error = Gold,
    onError = Night
)

@Composable
fun IngreTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) IngreDarkColors else IngreLightColors,
        content = content
    )
}
