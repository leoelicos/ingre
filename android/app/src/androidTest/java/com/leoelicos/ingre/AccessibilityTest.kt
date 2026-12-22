package com.leoelicos.ingre

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsToggleable
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.leoelicos.ingre.data.ExtraStore
import com.leoelicos.ingre.data.SavedRecipesStore
import com.leoelicos.ingre.data.ShoppingListStore
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AccessibilityTest {
    @get:Rule
    val composeRule = createAndroidComposeRule<MainActivity>()

    @Before
    fun resetStoresBefore() {
        SavedRecipesStore.clear()
        ShoppingListStore.clear()
        ExtraStore.clear()
    }

    @After
    fun resetStoresAfter() {
        SavedRecipesStore.clear()
        ShoppingListStore.clear()
        ExtraStore.clear()
    }

    @Test
    fun headingsAndTouchTargetsAcrossTabs() {
        // Explore tab: heading + async catalogue load + live region + toggleable row >= 48dp
        composeRule.onNodeWithText("Explore", useUnmergedTree = true).performClick()
        composeRule.onNode(hasText("Explore") and isHeading()).assertIsDisplayed()

        composeRule.waitUntil(timeoutMillis = 5_000) {
            composeRule.onAllNodesWithText("Spaghetti bolognese").fetchSemanticsNodes().isNotEmpty()
        }
        val recipeRow = composeRule.onNodeWithText("Spaghetti bolognese")
        recipeRow.assertIsToggleable()
        recipeRow.assertHeightIsAtLeast(48.dp)
        recipeRow.assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Not saved"))
        recipeRow.performClick()

        // Live region announces save confirmation
        composeRule.onNodeWithText("Saved Spaghetti bolognese")
            .assert(SemanticsMatcher.keyIsDefined(SemanticsProperties.LiveRegion))
        recipeRow.assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Saved"))

        // Extra tab: heading
        composeRule.onNodeWithText("Extra", useUnmergedTree = true).performClick()
        composeRule.onNode(hasText("Extra") and isHeading()).assertIsDisplayed()

        // Account -> Log in -> Sign up: headings and scrollable layout under font_scale=1.5
        composeRule.onNodeWithText("Account", useUnmergedTree = true).performClick()
        composeRule.onNode(hasText("Account") and isHeading()).assertIsDisplayed()
        composeRule.onNodeWithText("Log in").performClick()
        composeRule.onNode(hasText("INGRE") and isHeading()).assertIsDisplayed()
        composeRule.onNodeWithText("Sign up").performScrollTo().performClick()
        composeRule.onNode(hasText("Sign up") and isHeading()).assertIsDisplayed()
        composeRule.onNodeWithText("Back to login").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun shoppingListItemHasCheckboxSemanticsAndMinimumTouchTarget() {
        ShoppingListStore.add("onion")
        composeRule.onNodeWithText("List", useUnmergedTree = true).performClick()
        composeRule.onNode(hasText("Shopping list") and isHeading()).assertIsDisplayed()

        val itemNode = composeRule.onNodeWithText("onion", substring = true)
        itemNode.assertIsToggleable()
        itemNode.assertHeightIsAtLeast(48.dp)
        itemNode.assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Needed"))
        itemNode.performClick()
        itemNode.assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Crossed off"))
    }

    @Test
    fun recipeDetailHasHeadingsAndAccessibleActionDescriptions() {
        SavedRecipesStore.save("spaghetti-bolognese")
        composeRule.onNodeWithText("Recipes", useUnmergedTree = true).performClick()
        composeRule.onNode(hasText("Saved recipes") and isHeading()).assertIsDisplayed()
        composeRule.onNodeWithContentDescription("Unsave Spaghetti bolognese").assertIsDisplayed()

        composeRule.onNodeWithText("Spaghetti bolognese").performClick()
        composeRule.onNode(hasText("Spaghetti bolognese") and isHeading()).assertIsDisplayed()
        composeRule.onNodeWithContentDescription("Increase portions, currently", substring = true)
            .assertIsDisplayed()
            .assertHeightIsAtLeast(48.dp)
    }
}
