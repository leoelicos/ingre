package com.leoelicos.ingre.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.leoelicos.ingre.data.SavedRecipesStore
import com.leoelicos.ingre.data.loadCatalogueRecipes

@Composable
fun HomeScreen(onOpenRecipe: (String) -> Unit) {
    val context = LocalContext.current
    val catalogue = remember(context) { loadCatalogueRecipes(context) }
    val savedIds by SavedRecipesStore.ids.collectAsState()
    val saved = remember(catalogue, savedIds) { catalogue.filter { it.id in savedIds } }

    if (saved.isEmpty()) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                "No saved recipes yet.\nSign in is optional. Tap recipes in Explore to save them.",
                fontSize = 16.sp
            )
        }
    } else {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item(key = "heading-saved") {
                Text(
                    "Saved recipes",
                    fontSize = 24.sp,
                    modifier = Modifier
                        .padding(bottom = 8.dp)
                        .semantics { heading() }
                )
            }
            items(saved, key = { it.id }) { recipe ->
                Column(modifier = Modifier.fillMaxWidth()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 48.dp)
                            .clickable(
                                role = Role.Button,
                                onClickLabel = "Open ${recipe.name}"
                            ) { onOpenRecipe(recipe.id) }
                            .padding(vertical = 8.dp),
                        contentAlignment = Alignment.CenterStart
                    ) {
                        Text(recipe.name, fontSize = 16.sp)
                    }
                    Button(
                        onClick = { SavedRecipesStore.remove(recipe.id) },
                        modifier = Modifier
                            .defaultMinSize(minHeight = 48.dp)
                            .semantics { contentDescription = "Unsave ${recipe.name}" }
                    ) {
                        Text("Unsave")
                    }
                }
            }
        }
    }
}
