package com.leoelicos.ingre.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.leoelicos.ingre.data.ExtraStore

@Composable
fun ExtraScreen() {
    val items by ExtraStore.items.collectAsState()
    var name by rememberSaveable { mutableStateOf("") }
    var status by remember { mutableStateOf<String?>(null) }

    val submitItem = {
        val trimmed = name.trim()
        if (trimmed.isNotEmpty()) {
            ExtraStore.add(trimmed)
            status = "Added $trimmed"
            name = ""
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        Text(
            "Extra",
            fontSize = 24.sp,
            modifier = Modifier.semantics { heading() }
        )
        Text("Staples and anything else, not from a recipe.", fontSize = 14.sp)
        if (status != null) {
            Text(
                status!!,
                fontSize = 14.sp,
                modifier = Modifier
                    .padding(top = 4.dp)
                    .semantics { liveRegion = LiveRegionMode.Polite }
            )
        }
        OutlinedTextField(
            value = name,
            onValueChange = { name = it },
            label = { Text("Add an ingredient") },
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            singleLine = true,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { submitItem() })
        )
        Button(
            onClick = submitItem,
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 48.dp),
            enabled = name.isNotBlank()
        ) {
            Text("Add")
        }
        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .padding(top = 12.dp)
        ) {
            items(items, key = { it.name }) { item ->
                Text(
                    item.name,
                    modifier = Modifier.padding(vertical = 8.dp),
                    fontSize = 16.sp
                )
            }
        }
        if (items.isNotEmpty()) {
            Button(
                onClick = {
                    ExtraStore.clear()
                    status = "Cleared extra items"
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp)
            ) {
                Text("Clear extra")
            }
        }
    }
}
