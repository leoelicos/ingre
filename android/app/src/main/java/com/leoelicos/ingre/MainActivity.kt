package com.leoelicos.ingre

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.leoelicos.ingre.data.TokenStore
import com.leoelicos.ingre.ui.AccountScreen
import com.leoelicos.ingre.ui.ExploreScreen
import com.leoelicos.ingre.ui.ExtraScreen
import com.leoelicos.ingre.ui.HomeScreen
import com.leoelicos.ingre.ui.IngreTheme
import com.leoelicos.ingre.ui.RecipeDetailScreen
import com.leoelicos.ingre.ui.ShoppingListScreen

private val NavTabLabels = listOf("Recipes", "List", "Explore", "Extra", "Account")

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        val store = TokenStore(this)
        setContent {
            IngreTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    val token by store.token.collectAsState(initial = null)
                    var tab by rememberSaveable { mutableIntStateOf(0) }
                    var openRecipeId by rememberSaveable { mutableStateOf<String?>(null) }

                    if (openRecipeId != null) {
                        BackHandler { openRecipeId = null }
                        RecipeDetailScreen(
                            recipeId = openRecipeId!!,
                            onBack = { openRecipeId = null }
                        )
                    } else {
                        Scaffold(
                            bottomBar = {
                                NavigationBar {
                                    NavTabLabels.forEachIndexed { index, label ->
                                        NavigationBarItem(
                                            selected = tab == index,
                                            onClick = { tab = index },
                                            label = {
                                                Text(
                                                    text = label,
                                                    maxLines = 1,
                                                    softWrap = false,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            },
                                            icon = {}
                                        )
                                    }
                                }
                            }
                        ) { innerPadding ->
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(innerPadding)
                            ) {
                                when (tab) {
                                    0 -> HomeScreen(onOpenRecipe = { openRecipeId = it })
                                    1 -> ShoppingListScreen()
                                    2 -> ExploreScreen(token = token)
                                    3 -> ExtraScreen()
                                    else -> AccountScreen(token = token, store = store)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
