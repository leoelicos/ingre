package com.leoelicos.ingre.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Button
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
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.leoelicos.ingre.data.ShoppingListStore

@Composable
fun ShoppingListScreen() {
    val items by ShoppingListStore.items.collectAsState()
    var sortBySection by rememberSaveable { mutableStateOf(true) }
    var hideCrossed by rememberSaveable { mutableStateOf(false) }

    if (items.isEmpty()) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Text("Nothing on your list yet.\nAdd ingredients from Explore.", fontSize = 16.sp)
        }
        return
    }

    val visible = remember(items, hideCrossed) {
        if (hideCrossed) items.filter { !it.crossed } else items
    }
    val grouped = remember(visible, sortBySection) {
        if (sortBySection) visible.groupBy { it.section }
        else mapOf("All" to visible.sortedBy { it.name })
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            "Shopping list",
            fontSize = 24.sp,
            modifier = Modifier.semantics { heading() }
        )
        Text(
            "${items.size} items · ${items.count { it.crossed }} crossed off",
            fontSize = 14.sp,
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite }
        )
        Button(
            onClick = { sortBySection = !sortBySection },
            modifier = Modifier
                .defaultMinSize(minHeight = 48.dp)
                .semantics {
                    stateDescription = if (sortBySection) "Sorted by section" else "Sorted by name"
                }
        ) {
            Text(if (sortBySection) "Sort: section" else "Sort: name")
        }
        Button(
            onClick = { hideCrossed = !hideCrossed },
            modifier = Modifier
                .defaultMinSize(minHeight = 48.dp)
                .semantics {
                    stateDescription = if (hideCrossed) "Crossed off items hidden" else "Showing all items"
                }
        ) {
            Text(if (hideCrossed) "Show crossed" else "Hide crossed")
        }
        LazyColumn(modifier = Modifier.weight(1f)) {
            grouped.forEach { (section, group) ->
                item(key = "section-$section") {
                    Text(
                        section,
                        fontSize = 18.sp,
                        modifier = Modifier
                            .padding(top = 12.dp, bottom = 4.dp)
                            .semantics { heading() }
                    )
                }
                items(group, key = { it.name }) { item ->
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 48.dp)
                            .semantics(mergeDescendants = true) {
                                stateDescription = if (item.crossed) "Crossed off" else "Needed"
                            }
                            .toggleable(
                                value = item.crossed,
                                role = Role.Checkbox,
                                onValueChange = { ShoppingListStore.toggleCrossed(item.name) }
                            )
                            .padding(vertical = 8.dp),
                        contentAlignment = Alignment.CenterStart
                    ) {
                        Text(
                            "${item.quantity} ${item.name} · used in ${item.sources.joinToString().ifEmpty { "Extra" }}",
                            fontSize = 16.sp,
                            textDecoration = if (item.crossed) TextDecoration.LineThrough else null
                        )
                    }
                }
            }
        }
        Button(
            onClick = { ShoppingListStore.clear() },
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 48.dp)
        ) {
            Text("Clear list")
        }
    }
}
