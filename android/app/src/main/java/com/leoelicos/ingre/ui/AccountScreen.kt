package com.leoelicos.ingre.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.leoelicos.ingre.data.TokenStore
import kotlinx.coroutines.launch

@Composable
fun AccountScreen(token: String?, store: TokenStore) {
    val scope = rememberCoroutineScope()
    var mode by rememberSaveable { mutableStateOf("menu") }

    if (token != null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                "Account",
                fontSize = 28.sp,
                modifier = Modifier.semantics { heading() }
            )
            Text("Signed in. Saved recipes sync to the server.")
            Button(
                onClick = { scope.launch { store.clear() } },
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp)
            ) {
                Text("Log out")
            }
        }
        return
    }

    if (mode != "menu") {
        BackHandler { mode = "menu" }
    }

    when (mode) {
        "login" -> LoginScreen(
            onLogin = { t -> scope.launch { store.save(t); mode = "menu" } },
            onSignup = { mode = "signup" }
        )
        "signup" -> SignupScreen(
            onSignup = { t -> scope.launch { store.save(t); mode = "menu" } },
            onBack = { mode = "menu" }
        )
        else -> Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                "Account",
                fontSize = 28.sp,
                modifier = Modifier.semantics { heading() }
            )
            Text("Optional. The app works without an account. Sign in to sync saved recipes.")
            Button(
                onClick = { mode = "login" },
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp)
            ) {
                Text("Log in")
            }
            Button(
                onClick = { mode = "signup" },
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp)
            ) {
                Text("Sign up")
            }
        }
    }
}
