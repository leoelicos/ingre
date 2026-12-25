import SwiftUI
import IngreCore

private let catalogueIngredients: [CatalogIngredient] = parseIngredients(bundled("ingredients"))
private let catalogueRecipes: [CatalogRecipe] = parseRecipes(bundled("recipes"))
/// C.18: the USDA FoodData Central table bundled with IngreCore (shared with A.14, #341)
private let usdaNutrition = bundledUsdaNutrition()
private let catalogueNames = Dictionary(uniqueKeysWithValues: catalogueIngredients.map { ($0.id, $0.name) })
private let catalogueCategories = Dictionary(uniqueKeysWithValues: catalogueIngredients.map { ($0.id, $0.category) })

private func bundled(_ name: String) -> String {
    guard let url = Bundle.main.url(forResource: name, withExtension: "json"),
          let text = try? String(contentsOf: url, encoding: .utf8) else { return "" }
    return text
}

/// The phone page. Explore, Ingredients, Recipes, then Extra. No sheets.
struct PhoneView: View {
    /// C.20: Handoff for the open recipe, only with the `-IngreHandoff YES` flag
    var handoffOn = false
    @State private var currentRecipe: String?
    /// C.18: allergen, nutrition and diet badges on picked recipes, only with the `-IngreBadges YES` flag
    var badgesOn = false
    /// C.10: local expiry reminders, only with the `expiryalerts` flag
    var expiryAlerts = false

    /// C.8: keep the list and extras on the device, only with the `localstore` flag
    var localStore = false
    /// C.7: barcode lookup, only with the `barcode` flag
    var barcode = false

    /// C.6: photo text scanning, only with the `ocr` flag
    var ocr = false
    /// C.3: cook timer Live Activity, only with the `cooktimer` flag
    var cookTimer = false
    /// C.5: shared recipe queue, only with the `shareimport` flag
    var shareImport = false
    /// C.15: the appearance picker, only with the `-IngreAppearance YES` flag
    var appearanceOverride = false
    /// C.15: the saved override, shared with the app root
    @Environment(\.appearanceModel) private var appearanceModel
    /// C.16: a short tap on add, only with the `-IngreHaptics YES` flag
    var hapticsOn = false
    private var haptics: HapticPlayer { HapticPlayer(enabled: hapticsOn, feedback: SystemHaptics()) }
    /// C.17: the weekly meal plan, only with the `-IngrePlanner YES` flag
    var plannerOn = false

    /// C.9: pick up items added by Siri or Shortcuts, only with the `siri` flag
    var siri = false
    /// C.2: cook mode, only with the `cookmode` flag
    var cookMode = false
    @State private var cooking: StoredRecipe?
    @State private var query = ""
    @State private var memory = ListMemory()
    @State private var open = true
    @State private var opened: Set<String> = []
    @State private var extra = ""
    @State private var extras: [String] = []
    /// C.16: shopping-list lines ticked off in this session
    @State private var ticks = ShoppingTicks()

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Text("Explore").font(.title2).accessibilityAddTraits(.isHeader)
                    Spacer()
                    Button(open ? "Hide Explore" : "Show Explore") { open.toggle() }
                        .accessibilityValue(disclosureValue(expanded: open))
                        .accessibilityHint(exploreToggleHint(open: open))
                        .frame(minHeight: 44)
                }
                if open {
                    TextField("Search ingredients and recipes", text: $query)
                        .textFieldStyle(.roundedBorder)
                        .accessibilityLabel("Search ingredients and recipes")
                        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                    exploreBody
                }
                Text("Ingredients").font(.title2).accessibilityAddTraits(.isHeader)
                ForEach(shopLines(recipeCopies(memory), catalogueNames, catalogueCategories), id: \.key) { line in
                    // C.16: tick a line off; ticking it on plays the completion tap when haptics are on
                    let checked = ticks.isChecked(line.key)
                    Button {
                        ticks.toggle(line.key, player: haptics)
                    } label: {
                        HStack(spacing: 8) {
                            Image(systemName: checked ? "checkmark.circle.fill" : "circle")
                                .accessibilityHidden(true)
                            Text("\(capitaliseFirst(line.name)) \(formatQuantity(line.quantity, line.measure))")
                                .strikethrough(checked)
                        }
                        .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityValue(shoppingTickValue(checked: checked))
                    .accessibilityHint(shoppingTickHint(checked: checked))
                    .accessibilityAddTraits(checked ? .isSelected : [])
                }
                Text("Recipes").font(.title2).accessibilityAddTraits(.isHeader)
                ForEach(recipeCopies(memory), id: \.id) { recipe in
                    Button(recipe.name) {
                        if opened.contains(recipe.id) { opened.remove(recipe.id) } else { opened.insert(recipe.id) }
                        currentRecipe = currentRecipeId(afterToggling: recipe.id, nowOpen: opened.contains(recipe.id), current: currentRecipe)
                    }
                    .userActivity(recipeActivityType, isActive: handoffOn && currentRecipe == recipe.id) { activity in
                        let info = recipeActivity(id: recipe.id, name: recipe.name)
                        activity.title = info.title
                        activity.userInfo = info.userInfo
                        activity.isEligibleForHandoff = info.isEligibleForHandoff
                    }
                    .accessibilityValue(disclosureValue(expanded: opened.contains(recipe.id)))
                    .accessibilityHint(recipeDisclosureHint(expanded: opened.contains(recipe.id)))
                    .frame(minHeight: 44)
                    if badgesOn {
                        let line = containsLine(recipeAllergens(
                            ingredientIds: recipe.lines.filter { $0.quantity > 0 }.map(\.ingredientId),
                            catalogue: catalogueIngredients
                        ))
                        if !line.isEmpty {
                            Text(line)
                                .font(.footnote)
                                .foregroundStyle(IngrePalette.accent)
                                .accessibilityIdentifier("allergen-badge")
                        }
                    }
                    if badgesOn, let usda = usdaNutrition, !recipe.lines.isEmpty {
                        VStack(alignment: .leading, spacing: 2) {
                            ForEach(nutritionBadgeLines(sumNutrition(copy: recipe, catalogue: catalogueIngredients, table: usda.per100g), names: catalogueNames), id: \.self) { line in
                                Text(line).font(.footnote).foregroundStyle(IngrePalette.textSecondary)
                            }
                        }
                        .accessibilityIdentifier("nutrition-badge")
                    }
                    if badgesOn, !recipe.lines.isEmpty {
                        // C.18: estimated diet badges, worked out from the ingredients
                        let diets = recipeDietBadges(
                            ingredientIds: recipe.lines.filter { $0.quantity > 0 }.map(\.ingredientId),
                            names: Dictionary(recipe.lines.map { ($0.ingredientId, $0.name) }, uniquingKeysWith: { first, _ in first }),
                            catalogue: catalogueIngredients
                        )
                        let dietLine = dietBadgeLine(diets)
                        if !dietLine.isEmpty {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(dietLine)
                                Text(dietBadgeDisclaimer)
                            }
                            .font(.footnote)
                            .accessibilityElement(children: .combine)
                            .accessibilityLabel("\(dietLine). \(dietBadgeDisclaimer)")
                            .accessibilityIdentifier("diet-badge")
                        }
                    }
                    if cookMode {
                        Button("Cook \(recipe.name)") { cooking = recipe }
                            .frame(minHeight: 44)
                    }
                    if opened.contains(recipe.id) {
                        AdaptiveRow {
                            Text("Portions")
                            Button("Fewer portions") {
                                memory = setPortions(memory, recipe.id, recipe.portions - 1)
                            }
                            .disabled(recipe.portions <= 1)
                            .accessibilityHint(portionsButtonHint(more: false, portions: recipe.portions))
                            .frame(minHeight: 44)
                            Text("\(recipe.portions)")
                                .accessibilityLabel(portionsLabel(recipe.portions))
                            Button("More portions") {
                                memory = setPortions(memory, recipe.id, recipe.portions + 1)
                            }
                            .disabled(recipe.portions >= 12)
                            .accessibilityHint(portionsButtonHint(more: true, portions: recipe.portions))
                            .frame(minHeight: 44)
                        }
                        ForEach(recipe.lines.filter { $0.quantity > 0 }, id: \.ingredientId) { line in
                            Text("\(capitaliseFirst(line.name)) \(formatQuantity(line.quantity, line.measure))")
                        }
                    } else {
                        ClosedRecipeChips(names: recipe.lines.filter { $0.quantity > 0 }.map(\.name))
                    }
                }
                if expiryAlerts {
                    ExpiryAlertsSection()
                }
                if barcode {
                    BarcodeSection(extras: $extras)
                }
                if ocr {
                    OCRScanSection(catalogueNames: catalogueIngredients.map(\.name), extras: $extras)
                }
                if cookTimer {
                    CookTimerControl()
                }
                if shareImport {
                    SharedRecipeSection()
                }
                Text("Extra").font(.title2).accessibilityAddTraits(.isHeader)
                TextField("Add an extra", text: $extra)
                    .textFieldStyle(.roundedBorder)
                    .accessibilityLabel("Add an extra")
                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                Button("Add") {
                    let name = extra.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !name.isEmpty {
                        extras.append(name)
                        extra = ""
                        haptics.play(.added)
                    }
                }
                .accessibilityHint("Adds the typed item to Extra")
                .frame(minHeight: 44)
                ForEach(extras, id: \.self) { Text($0).frame(minHeight: 44) }
                if appearanceOverride {
                    Text("Appearance").font(.title2).accessibilityAddTraits(.isHeader)
                    Picker("Appearance", selection: appearanceSelection) {
                        ForEach(AppearanceChoice.allCases, id: \.self) { Text($0.label).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .frame(minHeight: 44)
                }
                if plannerOn {
                    PlannerSection(recipes: catalogueRecipes)
                }
            }
            .padding(16)
        }
        .ingrePageColours()
        .onAppear {
            open = exploreStartsOpen(pickedCount: memory.copies.count, savedRequested: false)
            // C.8: restore the saved list and extras
            if localStore, let saved = LocalStore.load() {
                memory = saved.memory
                extras = saved.extras
            }
            // C.9: show items added by shortcuts
            if siri {
                extras = mergePendingShoppingItems(existing: extras, pending: PendingShoppingItems.takeAll())
            }
        }
        .onChange(of: memory) {
            if localStore { LocalStore.save(LocalSnapshot(memory: memory, extras: extras)) }
            // C.4: share the list with the list widget
            let recipes = recipeCopies(memory)
            ListWidgetSharing.publish(
                recipeNames: recipes.map(\.name),
                ingredientCount: shopLines(recipes, catalogueNames, catalogueCategories).count
            )
            // C.16: forget ticks for lines that left the list
            ticks.keepOnly(Set(shopLines(recipes, catalogueNames, catalogueCategories).map(\.key)))
        }
        .onChange(of: extras) {
            if localStore { LocalStore.save(LocalSnapshot(memory: memory, extras: extras)) }
        }
        .fullScreenCover(isPresented: Binding(
            get: { cooking != nil },
            set: { if !$0 { cooking = nil } }
        )) {
            if let recipe = cooking {
                CookModeView(
                    recipeName: recipe.name,
                    steps: catalogueRecipes.first { $0.id == recipe.id }?.method ?? []
                )
            }
        }
        .onContinueUserActivity(recipeActivityType) { activity in
            guard handoffOn, let id = recipeId(fromUserInfo: activity.userInfo),
                  let recipe = catalogueRecipes.first(where: { $0.id == id }) else { return }
            memory = pickCatalogue(memory, recipe, catalogueNames)
            opened.insert(id)
            currentRecipe = id
        }
    }

    /// C.15: reads the shared choice and saves a new one for the next launch
    private var appearanceSelection: Binding<AppearanceChoice> {
        Binding(
            get: { appearanceModel?.choice ?? .initial },
            set: { appearanceModel?.select($0) }
        )
    }

    @ViewBuilder private var exploreBody: some View {
        switch explore(query: query, ingredients: catalogueIngredients, recipes: catalogueRecipes) {
        case .browse(let recipes):
            recipeButtons(recipes)
        case .matches(let ingredients, let recipes):
            ForEach(ingredients, id: \.id) { Text(capitaliseFirst($0.name)).frame(minHeight: 44) }
            recipeButtons(recipes)
        case .none(let ingredients, let recipes, _):
            Text("No matches")
            ForEach(ingredients, id: \.id) { Text(capitaliseFirst($0.name)).frame(minHeight: 44) }
            recipeButtons(recipes)
        }
    }

    private func recipeButtons(_ recipes: [CatalogRecipe]) -> some View {
        ForEach(recipes, id: \.id) { recipe in
            Button(recipe.name) {
                memory = pickCatalogue(memory, recipe, catalogueNames)
                haptics.play(.added)
            }
                .frame(minHeight: 44)
        }
    }
}

#if INGRE_HANDOFF
private let handoffCompiledIn = true
#else
private let handoffCompiledIn = false
#endif

#if INGRE_ONBOARDING
private let onboardingCompiledIn = true
#else
private let onboardingCompiledIn = false
#endif

private let onboardingFile = URL.applicationSupportDirectory.appending(path: "onboarding-done")

#if INGRE_BADGES
private let badgesCompiledIn = true
#else
private let badgesCompiledIn = false
#endif

#if INGRE_EXPIRY_ALERTS
private let expiryAlertsCompiledIn = true
#else
private let expiryAlertsCompiledIn = false
#endif

#if INGRE_LOCAL_STORE
private let localStoreCompiledIn = true
#else
private let localStoreCompiledIn = false
#endif

#if INGRE_BARCODE
private let barcodeCompiledIn = true
#else
private let barcodeCompiledIn = false
#endif

#if INGRE_OCR
private let ocrCompiledIn = true
#else
private let ocrCompiledIn = false
#endif

#if INGRE_COOK_TIMER
private let cookTimerCompiledIn = true
#else
private let cookTimerCompiledIn = false
#endif

#if INGRE_SPLIT_VIEW
private let splitViewCompiledIn = true
#else
private let splitViewCompiledIn = false
#endif

#if INGRE_SHARE_IMPORT
private let shareImportCompiledIn = true
#else
private let shareImportCompiledIn = false
#endif

/// nil follows the system
private func schemeOverride(for choice: AppearanceChoice) -> ColorScheme? {
    switch choice.forcedScheme {
    case .light: .light
    case .dark: .dark
    case nil: nil
    }
}

#if INGRE_APPEARANCE
private let appearanceCompiledIn = true
#else
private let appearanceCompiledIn = false
#endif

#if INGRE_HAPTICS
private let hapticsCompiledIn = true
#else
private let hapticsCompiledIn = false
#endif

#if INGRE_PLANNER
private let plannerCompiledIn = true
#else
private let plannerCompiledIn = false
#endif

#if INGRE_SIRI
private let siriCompiledIn = true
#else
private let siriCompiledIn = false
#endif

#if INGRE_COOK_MODE
private let cookModeCompiledIn = true
#else
private let cookModeCompiledIn = false
#endif

/// D.9: the server flags kept from the last launch, read once. The refresh at launch keeps the
/// server's new answer for the next launch, as the web uses it from the next page load.
enum LaunchServerFlags {
    static let kept = cachedServerFlags()
}

@main
struct IngreApp: App {
    /// D.9: each feature is on when its own check says so, or when the server flags kept from the
    /// last launch list it, unless its own launch argument is given (then that argument decides).
    /// C.10: off by default; `-IngreExpiryAlerts YES` (UI tests) or the INGRE_EXPIRY_ALERTS condition turns it on
    private let expiryAlerts = featureEnabled(
        "-IngreExpiryAlerts",
        localEnabled: expiryNotificationsEnabled(
            arguments: ProcessInfo.processInfo.arguments,
            compiledIn: expiryAlertsCompiledIn
        ),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )

    /// C.8: off by default; `-IngreLocalStore YES` (UI tests) or the INGRE_LOCAL_STORE condition turns it on
    private let localStore = featureEnabled(
        "-IngreLocalStore",
        localEnabled: localStoreEnabled(
            arguments: ProcessInfo.processInfo.arguments,
            compiledIn: localStoreCompiledIn
        ),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.7: off by default; `-IngreBarcode YES` (UI tests) or the INGRE_BARCODE condition turns it on
    private let barcode = featureEnabled(
        "-IngreBarcode",
        localEnabled: barcodeEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: barcodeCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )

    /// C.6: off by default; `-IngreOCR YES` (UI tests) or the INGRE_OCR condition turns it on
    private let ocr = featureEnabled(
        "-IngreOCR",
        localEnabled: ocrEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: ocrCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.3: off by default; `-IngreCookTimer YES` (UI tests) or the INGRE_COOK_TIMER condition turns it on
    private let cookTimer = featureEnabled(
        "-IngreCookTimer",
        localEnabled: cookTimerEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: cookTimerCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.5: off by default; `-IngreShareImport YES` (UI tests) or the INGRE_SHARE_IMPORT condition turns it on
    private let shareImport = featureEnabled(
        "-IngreShareImport",
        localEnabled: shareImportEnabled(
            arguments: ProcessInfo.processInfo.arguments,
            compiledIn: shareImportCompiledIn
        ),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )

    /// C.9: off by default; `-IngreSiri YES` (UI tests) or the INGRE_SIRI condition turns it on
    private let siri = featureEnabled(
        "-IngreSiri",
        localEnabled: siriShortcutsEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: siriCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.2: off by default; `-IngreCookMode YES` (UI tests) or the INGRE_COOK_MODE condition turns it on
    private let cookMode = featureEnabled(
        "-IngreCookMode",
        localEnabled: cookModeEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: cookModeCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.20: off by default; `-IngreHandoff YES` or the INGRE_HANDOFF condition turns it on
    private let handoffOn = featureEnabled(
        "-IngreHandoff",
        localEnabled: handoffEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: handoffCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.19: off by default; `-IngreOnboarding YES` or the INGRE_ONBOARDING condition turns it on
    @State private var showOnboarding = shouldShowOnboarding(
        enabled: featureEnabled(
            "-IngreOnboarding",
            localEnabled: onboardingEnabled(
                arguments: ProcessInfo.processInfo.arguments,
                compiledIn: onboardingCompiledIn
            ),
            arguments: ProcessInfo.processInfo.arguments,
            serverFlags: LaunchServerFlags.kept
        ),
        seen: onboardingSeen(at: onboardingFile),
        always: onboardingAlways(arguments: ProcessInfo.processInfo.arguments)
    )
    /// C.18: off by default; `-IngreBadges YES` or the INGRE_BADGES condition turns it on
    private let badgesOn = featureEnabled(
        "-IngreBadges",
        localEnabled: badgesEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: badgesCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )

    /// C.1: off by default; `-IngreSplitView YES` or the INGRE_SPLIT_VIEW condition turns it on
    private let splitView = featureEnabled(
        "-IngreSplitView",
        localEnabled: splitViewEnabled(
            arguments: ProcessInfo.processInfo.arguments,
            compiledIn: splitViewCompiledIn
        ),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.15: off by default; `-IngreAppearance YES` or the INGRE_APPEARANCE condition turns it on
    private let appearanceOverride = featureEnabled(
        "-IngreAppearance",
        localEnabled: appearanceOverrideEnabled(
            arguments: ProcessInfo.processInfo.arguments,
            compiledIn: appearanceCompiledIn
        ),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.15: the saved appearance override (System, Light or Dark), read once at launch
    @State private var appearanceModel = AppearanceModel()
    /// C.16: off by default; `-IngreHaptics YES` or the INGRE_HAPTICS condition turns it on
    private let hapticsOn = featureEnabled(
        "-IngreHaptics",
        localEnabled: hapticsEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: hapticsCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )
    /// C.17: off by default; `-IngrePlanner YES` or the INGRE_PLANNER condition turns it on
    private let plannerOn = featureEnabled(
        "-IngrePlanner",
        localEnabled: plannerEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: plannerCompiledIn),
        arguments: ProcessInfo.processInfo.arguments,
        serverFlags: LaunchServerFlags.kept
    )

    var body: some Scene {
        WindowGroup {
            Group {
                if showOnboarding {
                    OnboardingView {
                        markOnboardingSeen(at: onboardingFile)
                        showOnboarding = false
                    }
                } else {
                    RootView(splitView: splitView, cookMode: cookMode, siri: siri, shareImport: shareImport, appearanceOverride: appearanceOverride, hapticsOn: hapticsOn, plannerOn: plannerOn, cookTimer: cookTimer, ocr: ocr, barcode: barcode, localStore: localStore, expiryAlerts: expiryAlerts, badgesOn: badgesOn, handoffOn: handoffOn)
                }
            }
            .tint(IngrePalette.primary)
            .environment(\.appearanceModel, appearanceModel)
            .preferredColorScheme(schemeOverride(for: appearanceModel.choice))
            // D.9: ask the server for its flags in the background and keep them for the next launch.
            // Launch never waits for this; offline or a bad answer keeps the last list.
            .task { await FeatureFlagsClient().refresh() }
        }
    }
}
