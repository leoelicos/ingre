package com.leoelicos.ingre

import androidx.compose.material3.ColorScheme
import androidx.compose.ui.graphics.Color
import com.leoelicos.ingre.ui.IngreDarkColors
import com.leoelicos.ingre.ui.IngreLightColors
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.pow

class ThemeContrastTest {

    private fun linearize(channel: Float): Double =
        if (channel <= 0.03928f) channel / 12.92 else ((channel + 0.055) / 1.055).pow(2.4)

    private fun relativeLuminance(color: Color): Double =
        0.2126 * linearize(color.red) +
            0.7152 * linearize(color.green) +
            0.0722 * linearize(color.blue)

    private fun contrastRatio(a: Color, b: Color): Double {
        val l1 = maxOf(relativeLuminance(a), relativeLuminance(b))
        val l2 = minOf(relativeLuminance(a), relativeLuminance(b))
        return (l1 + 0.05) / (l2 + 0.05)
    }

    private fun assertSchemeMeetsWcagAa(name: String, scheme: ColorScheme) {
        val pairs = listOf(
            "primary/onPrimary" to (scheme.primary to scheme.onPrimary),
            "secondary/onSecondary" to (scheme.secondary to scheme.onSecondary),
            "background/onBackground" to (scheme.background to scheme.onBackground),
            "surface/onSurface" to (scheme.surface to scheme.onSurface),
            "surfaceVariant/onSurfaceVariant" to (scheme.surfaceVariant to scheme.onSurfaceVariant),
            "error/onError" to (scheme.error to scheme.onError),
            "error/background" to (scheme.error to scheme.background),
            "error/surface" to (scheme.error to scheme.surface)
        )
        for ((pairName, colors) in pairs) {
            val ratio = contrastRatio(colors.first, colors.second)
            assertTrue(
                "$name $pairName contrast ratio $ratio is below WCAG AA 4.5:1",
                ratio >= 4.5
            )
        }
    }

    @Test
    fun lightColorSchemeMeetsWcagAaContrast() {
        assertSchemeMeetsWcagAa("Light", IngreLightColors)
    }

    @Test
    fun darkColorSchemeMeetsWcagAaContrast() {
        assertSchemeMeetsWcagAa("Dark", IngreDarkColors)
    }

    @Test
    fun darkModeUsesDistinctSurfacePalette() {
        assertNotEquals(IngreLightColors.background, IngreDarkColors.background)
        assertNotEquals(IngreLightColors.surface, IngreDarkColors.surface)
    }
}
