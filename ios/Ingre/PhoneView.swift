import SwiftUI
import IngreCore

private let catalogueIngredients: [CatalogIngredient] = parseIngredients(bundled("ingredients"))
private let catalogueRecipes: [CatalogRecipe] = parseRecipes(bundled("recipes"))
private let catalogueNames = Dictionary(uniqueKeysWithValues: catalogueIngredients.map { ($0.id, $0.name) })
private let catalogueCategories = Dictionary(uniqueKeysWithValues: catalogueIngredients.map { ($0.id, $0.category) })

private func bundled(_ name: String) -> String {
    guard let url = Bundle.main.url(forResource: name, withExtension: "json"),
          let text = try? String(contentsOf: url, encoding: .utf8) else { return "" }
    return text
}

/// The phone page. Explore, Ingredients, Recipes, then Extra. No sheets.
struct PhoneView: View {
    /// #314: Plans, only with the `tiers` flag
    var plans: PlansModel?
    var account: AccountSession?
    /// C.20: Handoff for the open recipe, only with the `-IngreHandoff YES` flag
    var handoffOn = false
    @State private var currentRecipe: String?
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

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Text("Explore").font(.title2).accessibilityAddTraits(.isHeader)
                    Spacer()
                    Button(open ? "Hide Explore" : "Show Explore") { open.toggle() }
                        .frame(minHeight: 44)
                }
                if open {
                    TextField("Search ingredients and recipes", text: $query)
                        .accessibilityLabel("Search ingredients and recipes")
                        .frame(minHeight: 44)
                    exploreBody
                }
                Text("Ingredients").font(.title2).accessibilityAddTraits(.isHeader)
                ForEach(shopLines(recipeCopies(memory), catalogueNames, catalogueCategories), id: \.key) { line in
                    Text("\(capitaliseFirst(line.name)) \(formatQuantity(line.quantity, line.measure))")
                        .frame(minHeight: 44, alignment: .leading)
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
                    .frame(minHeight: 44)
                    if cookMode {
                        Button("Cook \(recipe.name)") { cooking = recipe }
                            .frame(minHeight: 44)
                    }
                    if opened.contains(recipe.id) {
                        HStack {
                            Text("Portions")
                            Button("Fewer portions") {
                                memory = setPortions(memory, recipe.id, recipe.portions - 1)
                            }
                            .disabled(recipe.portions <= 1)
                            .frame(minHeight: 44)
                            Text("\(recipe.portions)")
                            Button("More portions") {
                                memory = setPortions(memory, recipe.id, recipe.portions + 1)
                            }
                            .disabled(recipe.portions >= 12)
                            .frame(minHeight: 44)
                        }
                        ForEach(recipe.lines.filter { $0.quantity > 0 }, id: \.ingredientId) { line in
                            Text("\(capitaliseFirst(line.name)) \(formatQuantity(line.quantity, line.measure))")
                        }
                    } else {
                        HStack {
                            ForEach(closedChips(recipe.lines.filter { $0.quantity > 0 }.map(\.name)), id: \.name) { chip in
                                Text(chip.name).frame(minHeight: 44)
                            }
                        }
                    }
                }
                Text("Extra").font(.title2).accessibilityAddTraits(.isHeader)
                TextField("Add an extra", text: $extra).frame(minHeight: 44)
                Button("Add") {
                    let name = extra.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !name.isEmpty {
                        extras.append(name)
                        extra = ""
                    }
                }
                .frame(minHeight: 44)
                ForEach(extras, id: \.self) { Text($0).frame(minHeight: 44) }
                if let plans, let account {
                    PlansSection(model: plans, account: account)
                }
            }
            .padding(16)
        }
        .onAppear {
            open = exploreStartsOpen(pickedCount: memory.copies.count, savedRequested: false)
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
            Button(recipe.name) { memory = pickCatalogue(memory, recipe, catalogueNames) }
                .frame(minHeight: 44)
        }
    }
}

#if INGRE_HANDOFF
private let handoffCompiledIn = true
#else
private let handoffCompiledIn = false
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

#if INGRE_TIERS
private let tiersCompiledIn = true
#else
private let tiersCompiledIn = false
#endif

@main
struct IngreApp: App {
    /// #208/#314: off by default; `-IngreTiers YES` (UI tests) or the INGRE_TIERS condition turns it on
    /// C.9: off by default; `-IngreSiri YES` (UI tests) or the INGRE_SIRI condition turns it on
    private let siri = siriShortcutsEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: siriCompiledIn)
    /// C.2: off by default; `-IngreCookMode YES` (UI tests) or the INGRE_COOK_MODE condition turns it on
    private let cookMode = cookModeEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: cookModeCompiledIn)
    private let tiers = tiersEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: tiersCompiledIn)
    /// C.20: off by default; `-IngreHandoff YES` or the INGRE_HANDOFF condition turns it on
    private let handoffOn = handoffEnabled(arguments: ProcessInfo.processInfo.arguments, compiledIn: handoffCompiledIn)
    @State private var account = AccountSession()
    @State private var plans: PlansModel?
    @State private var updates: Task<Void, Never>?

    var body: some Scene {
        WindowGroup {
            PhoneView(plans: plans, account: tiers ? account : nil, siri: siri, cookMode: cookMode, handoffOn: handoffOn)
                .task {
                    guard tiers, plans == nil else { return }
                    let session = account
                    let model = PlansModel(
                        store: StoreKitGateway(),
                        submitter: ServerSubmitter(account: session),
                        accountId: { userId(fromJWT: session.token) }
                    )
                    plans = model
                    updates = StoreKitGateway.listen(model)
                }
        }
    }
}
