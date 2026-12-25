import SwiftUI
import IngreCore

private let splitCatalogueIngredients: [CatalogIngredient] = parseIngredients(splitBundled("ingredients"))
private let splitCatalogueRecipes: [CatalogRecipe] = parseRecipes(splitBundled("recipes"))
private let splitCatalogueNames = Dictionary(uniqueKeysWithValues: splitCatalogueIngredients.map { ($0.id, $0.name) })
private let splitCatalogueCategories = Dictionary(uniqueKeysWithValues: splitCatalogueIngredients.map { ($0.id, $0.category) })

private func splitBundled(_ name: String) -> String {
    guard let url = Bundle.main.url(forResource: name, withExtension: "json"),
          let text = try? String(contentsOf: url, encoding: .utf8) else { return "" }
    return text
}

/// C.1: picks the layout. With the flag off, or on a compact width, this is exactly `PhoneView`.
struct RootView: View {
    var splitView = false
    /// C.2: cook mode, forwarded to both layouts
    var cookMode = false
    /// C.9: Siri and Shortcuts, forwarded to both layouts
    var siri = false
    var shareImport = false
    var appearanceOverride = false
    var hapticsOn = false
    var plannerOn = false
    var cookTimer = false
    var ocr = false
    var barcode = false
    var localStore = false
    var expiryAlerts = false
    var badgesOn = false
    var handoffOn = false
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    var body: some View {
        switch splitLayout(enabled: splitView, regularWidth: horizontalSizeClass == .regular) {
        case .stack:
            PhoneView(handoffOn: handoffOn, badgesOn: badgesOn, expiryAlerts: expiryAlerts, localStore: localStore, barcode: barcode, ocr: ocr, cookTimer: cookTimer, shareImport: shareImport, appearanceOverride: appearanceOverride, hapticsOn: hapticsOn, plannerOn: plannerOn, siri: siri, cookMode: cookMode)
        case .split:
            SplitView(cookMode: cookMode, siri: siri)
        }
    }
}

/// C.1: iPad split view. The sidebar lists the phone page's sections; the detail pane shows the
/// selected one. Both columns share one list, so picking a recipe in Explore adds it to Recipes
/// and Ingredients, as on the phone page.
struct SplitView: View {
    /// C.2: cook mode, only with the `cookmode` flag
    var cookMode = false
    /// C.9: pick up items added by Siri or Shortcuts, only with the `siri` flag
    var siri = false
    @State private var cooking: StoredRecipe?
    @State private var state = SplitViewState()
    @State private var query = ""
    @State private var memory = ListMemory()
    @State private var opened: Set<String> = []
    @State private var extra = ""
    @State private var extras: [String] = []
    /// Keeps the sidebar reachable: it can be shown again from the detail pane's sidebar button.
    @State private var columnVisibility = NavigationSplitViewVisibility.automatic

    var body: some View {
        NavigationSplitView(columnVisibility: $columnVisibility) {
            List(splitSidebarSections(), id: \.self, selection: selection) { section in
                Text(section.rawValue)
                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                    // C.15: rows use the surface colour asset
                    .listRowBackground(IngrePalette.surface)
                    .contentShape(Rectangle())
                    .accessibilityAddTraits(state.detail == section ? .isSelected : [])
            }
            // C.15: the sidebar uses the page background colour asset
            .scrollContentBackground(.hidden)
            .background(IngrePalette.background)
            .navigationTitle("INGRE")
        } detail: {
            NavigationStack {
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        detail
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(16)
                }
                .navigationTitle(state.detail.rawValue)
                .ingrePageColours()
            }
        }
        .accessibilityIdentifier("split-view")
        .onAppear {
            // C.9: show items added by shortcuts
            if siri {
                extras = mergePendingShoppingItems(existing: extras, pending: PendingShoppingItems.takeAll())
            }
        }
        .fullScreenCover(isPresented: Binding(
            get: { cooking != nil },
            set: { if !$0 { cooking = nil } }
        )) {
            if let recipe = cooking {
                CookModeView(
                    recipeName: recipe.name,
                    steps: splitCatalogueRecipes.first { $0.id == recipe.id }?.method ?? []
                )
            }
        }
    }

    private var selection: Binding<PhoneSection?> {
        Binding(
            get: { state.selection },
            set: { state = selectSplitSection(state, $0) }
        )
    }

    @ViewBuilder private var detail: some View {
        switch state.detail {
        case .explore:
            TextField("Search ingredients and recipes", text: $query)
                .textFieldStyle(.roundedBorder)
                .accessibilityLabel("Search ingredients and recipes")
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            exploreBody
        case .ingredients:
            ForEach(shopLines(recipeCopies(memory), splitCatalogueNames, splitCatalogueCategories), id: \.key) { line in
                Text("\(capitaliseFirst(line.name)) \(formatQuantity(line.quantity, line.measure))")
                    .frame(minHeight: 44, alignment: .leading)
            }
        case .recipes:
            ForEach(recipeCopies(memory), id: \.id) { recipe in
                Button(recipe.name) {
                    if opened.contains(recipe.id) { opened.remove(recipe.id) } else { opened.insert(recipe.id) }
                }
                .accessibilityValue(disclosureValue(expanded: opened.contains(recipe.id)))
                .accessibilityHint(recipeDisclosureHint(expanded: opened.contains(recipe.id)))
                .frame(minHeight: 44)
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
        case .extra:
            TextField("Add an extra", text: $extra)
                .textFieldStyle(.roundedBorder)
                .accessibilityLabel("Add an extra")
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            Button("Add") {
                let name = extra.trimmingCharacters(in: .whitespacesAndNewlines)
                if !name.isEmpty {
                    extras.append(name)
                    extra = ""
                }
            }
            .accessibilityHint("Adds the typed item to Extra")
            .frame(minHeight: 44)
            ForEach(extras, id: \.self) { Text($0).frame(minHeight: 44) }
        }
    }

    @ViewBuilder private var exploreBody: some View {
        switch explore(query: query, ingredients: splitCatalogueIngredients, recipes: splitCatalogueRecipes) {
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
            Button(recipe.name) { memory = pickCatalogue(memory, recipe, splitCatalogueNames) }
                .frame(minHeight: 44)
        }
    }
}
