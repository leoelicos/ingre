package com.leoelicos.ingre.ui

import android.content.Context
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.leoelicos.ingre.data.CatalogueRecipe
import com.leoelicos.ingre.data.RecipeRepository
import com.leoelicos.ingre.data.SavedRecipesStore
import com.leoelicos.ingre.data.ShoppingListStore
import com.leoelicos.ingre.data.loadCatalogueRecipes
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray

private fun loadIngredients(context: Context): List<String> {
    val text = context.assets.open("ingredients.json").bufferedReader().use { it.readText() }
    val arr = JSONArray(text)
    return List(arr.length()) { i -> arr.getJSONObject(i).getString("name") }.distinct().sorted()
}

@Composable
fun ExploreScreen(token: String? = null) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val savedIds by SavedRecipesStore.ids.collectAsState()
    var ingredients by remember { mutableStateOf<List<String>>(emptyList()) }
    var recipes by remember { mutableStateOf<List<CatalogueRecipe>>(emptyList()) }
    var query by rememberSaveable { mutableStateOf("") }
    var message by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(context) {
        val loaded = withContext(Dispatchers.IO) {
            loadIngredients(context) to loadCatalogueRecipes(context)
        }
        ingredients = loaded.first
        recipes = loaded.second
    }

    val q = query.trim()
    val filteredRecipes = remember(recipes, q) {
        if (q.isEmpty()) recipes else recipes.filter {
            it.name.contains(q, ignoreCase = true) ||
                it.name.split(" ").any { word -> word.startsWith(q, ignoreCase = true) }
        }
    }
    val filteredIngredients = remember(ingredients, q) {
        if (q.isEmpty()) ingredients else ingredients.filter { it.contains(q, ignoreCase = true) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        Text(
            "Explore",
            fontSize = 24.sp,
            modifier = Modifier.semantics { heading() }
        )
        if (message != null) {
            Text(
                message!!,
                fontSize = 14.sp,
                modifier = Modifier
                    .padding(vertical = 4.dp)
                    .semantics { liveRegion = LiveRegionMode.Polite }
            )
        }
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            label = { Text("Search") },
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            singleLine = true,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search)
        )
        LazyColumn(modifier = Modifier.weight(1f)) {
            item(key = "heading-recipes") {
                Text(
                    "Recipes — tap to save",
                    fontSize = 18.sp,
                    modifier = Modifier
                        .padding(vertical = 8.dp)
                        .semantics { heading() }
                )
            }
            items(filteredRecipes, key = { "recipe-${it.id}" }) { recipe ->
                val isSaved = recipe.id in savedIds
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 48.dp)
                        .semantics(mergeDescendants = true) {
                            stateDescription = if (isSaved) "Saved" else "Not saved"
                        }
                        .toggleable(
                            value = isSaved,
                            role = Role.Checkbox,
                            onValueChange = {
                                if (isSaved) {
                                    SavedRecipesStore.remove(recipe.id)
                                    message = "Unsaved ${recipe.name}"
                                } else {
                                    SavedRecipesStore.save(recipe.id)
                                    message = "Saved ${recipe.name}"
                                    if (token != null) {
                                        scope.launch {
                                            try {
                                                withContext(Dispatchers.IO) {
                                                    RecipeRepository().saveCatalogueRecipe(context, token, recipe.id)
                                                }
                                                message = "Saved ${recipe.name} to account"
                                            } catch (e: Exception) {
                                                message = e.message ?: "Saved locally; server sync failed"
                                            }
                                        }
                                    }
                                }
                            }
                        )
                        .padding(vertical = 8.dp),
                    contentAlignment = Alignment.CenterStart
                ) {
                    Text(recipe.name, fontSize = 16.sp)
                }
            }
            item(key = "heading-ingredients") {
                Text(
                    "Ingredients — tap to add",
                    fontSize = 18.sp,
                    modifier = Modifier
                        .padding(top = 16.dp, bottom = 8.dp)
                        .semantics { heading() }
                )
            }
            items(filteredIngredients, key = { "ing-$it" }) { name ->
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 48.dp)
                        .clickable(
                            role = Role.Button,
                            onClickLabel = "Add $name to shopping list"
                        ) {
                            ShoppingListStore.add(name)
                            message = "Added $name"
                        }
                        .padding(vertical = 8.dp),
                    contentAlignment = Alignment.CenterStart
                ) {
                    Text(name, fontSize = 16.sp)
                }
            }
        }
    }
}
