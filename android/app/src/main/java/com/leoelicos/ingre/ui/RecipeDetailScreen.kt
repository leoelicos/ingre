package com.leoelicos.ingre.ui

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.leoelicos.ingre.data.CustomisationStore
import com.leoelicos.ingre.data.loadCatalogueRecipes
import org.json.JSONArray

private fun allergensFor(context: Context, names: List<String>): List<String> {
    val text = context.assets.open("ingredients.json").bufferedReader().use { it.readText() }
    val arr = JSONArray(text)
    val found = mutableSetOf<String>()
    for (i in 0 until arr.length()) {
        val o = arr.getJSONObject(i)
        if (names.any { it.equals(o.getString("name"), ignoreCase = true) }) {
            val allergens = o.optJSONArray("allergens") ?: continue
            for (j in 0 until allergens.length()) found.add(allergens.getString(j))
        }
    }
    return found.sorted()
}

@Composable
fun RecipeDetailScreen(recipeId: String, onBack: () -> Unit) {
    val context = LocalContext.current
    val recipe = remember(context, recipeId) {
        loadCatalogueRecipes(context).find { it.id == recipeId }
    }
    val customisations by CustomisationStore.all.collectAsState()
    val custom = customisations[recipeId]
    var plusName by rememberSaveable(recipeId) { mutableStateOf("") }
    var notes by remember(recipeId) { mutableStateOf(custom?.notes ?: "") }

    if (recipe == null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                "Recipe not found",
                fontSize = 18.sp,
                modifier = Modifier.semantics { heading() }
            )
            Button(
                onClick = onBack,
                modifier = Modifier
                    .padding(top = 16.dp)
                    .defaultMinSize(minHeight = 48.dp)
            ) {
                Text("Back")
            }
        }
        return
    }

    val portions = custom?.portions ?: recipe.portions
    val allergens = remember(context, recipe) {
        allergensFor(context, recipe.ingredients.map { it.name })
    }
    val visibleIngredients = remember(recipe, custom?.removed) {
        recipe.ingredients.filter { ing ->
            custom?.removed?.none { it.equals(ing.name, ignoreCase = true) } != false
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item(key = "header") {
            Text(
                recipe.name,
                fontSize = 28.sp,
                modifier = Modifier.semantics { heading() }
            )
            Text(
                "$portions portions",
                fontSize = 14.sp,
                modifier = Modifier
                    .padding(bottom = 8.dp)
                    .semantics { liveRegion = LiveRegionMode.Polite }
            )
            Button(
                onClick = { CustomisationStore.setPortions(recipeId, portions + 1) },
                modifier = Modifier
                    .defaultMinSize(minHeight = 48.dp)
                    .semantics {
                        contentDescription = "Increase portions, currently $portions"
                    }
            ) {
                Text("Portions +")
            }
        }
        if (allergens.isNotEmpty()) {
            item(key = "allergens") {
                val allergenText = allergens.joinToString(", ")
                Text(
                    "Contains: $allergenText",
                    color = MaterialTheme.colorScheme.error,
                    modifier = Modifier
                        .padding(vertical = 8.dp)
                        .semantics { contentDescription = "Allergens: contains $allergenText" }
                )
            }
        }
        item(key = "heading-ingredients") {
            Text(
                "Ingredients",
                fontSize = 20.sp,
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 4.dp)
                    .semantics { heading() }
            )
        }
        items(visibleIngredients, key = { it.name }) { ing ->
            val currentAmount = custom?.amounts?.get(ing.name) ?: ing.quantity
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(
                    "$currentAmount ${ing.measure} ${ing.name}",
                    modifier = Modifier.padding(vertical = 4.dp),
                    fontSize = 16.sp
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { CustomisationStore.setAmount(recipeId, ing.name, currentAmount + 1f) },
                        modifier = Modifier
                            .defaultMinSize(minHeight = 48.dp)
                            .semantics { contentDescription = "Increase ${ing.name} amount" }
                    ) {
                        Text("+")
                    }
                    Button(
                        onClick = { CustomisationStore.removeIngredient(recipeId, ing.name) },
                        modifier = Modifier
                            .defaultMinSize(minHeight = 48.dp)
                            .semantics { contentDescription = "Remove ${ing.name}" }
                    ) {
                        Text("Remove")
                    }
                }
            }
        }
        custom?.added?.forEach { name ->
            item(key = "added-$name") {
                Text("+ $name (added)", modifier = Modifier.padding(vertical = 4.dp), fontSize = 16.sp)
            }
        }
        item(key = "add-ingredient") {
            Text(
                "Add to this recipe",
                fontSize = 18.sp,
                modifier = Modifier
                    .padding(top = 16.dp)
                    .semantics { heading() }
            )
            OutlinedTextField(
                value = plusName,
                onValueChange = { plusName = it },
                label = { Text("Ingredient") },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                singleLine = true,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done)
            )
            Button(
                onClick = {
                    if (plusName.isNotBlank()) {
                        CustomisationStore.addIngredient(recipeId, plusName.trim())
                        plusName = ""
                    }
                },
                modifier = Modifier.defaultMinSize(minHeight = 48.dp),
                enabled = plusName.isNotBlank()
            ) {
                Text("Add")
            }
        }
        if (recipe.instructions.isNotBlank()) {
            item(key = "notes-and-method") {
                Text(
                    "Notes",
                    fontSize = 20.sp,
                    modifier = Modifier
                        .padding(top = 16.dp)
                        .semantics { heading() }
                )
                OutlinedTextField(
                    value = notes,
                    onValueChange = {
                        notes = it
                        CustomisationStore.setNotes(recipeId, it)
                    },
                    label = { Text("Recipe notes") },
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 8.dp)
                )
                Text(
                    "Method",
                    fontSize = 20.sp,
                    modifier = Modifier
                        .padding(top = 16.dp, bottom = 8.dp)
                        .semantics { heading() }
                )
                Text(recipe.instructions, fontSize = 16.sp)
            }
        }
        item(key = "actions") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = {
                        CustomisationStore.reset(recipeId)
                        notes = ""
                    },
                    modifier = Modifier
                        .padding(top = 16.dp)
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 48.dp)
                ) {
                    Text("Reset recipe")
                }
                Button(
                    onClick = onBack,
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 48.dp)
                ) {
                    Text("Back")
                }
            }
        }
    }
}
