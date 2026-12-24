import SwiftUI
import IngreCore

/// C.17: the weekly meal plan, only with the `-IngrePlanner YES` flag. A week at a time, a recipe
/// added to a day from a menu and removed with a button. Saved to one file on the device.
struct PlannerSection: View {
    let recipes: [CatalogRecipe]
    @State private var plan: [PlanEntry] = []
    @State private var monday = mondayOf(isoDay(Date()))

    private static let file: URL = URL.applicationSupportDirectory.appending(path: "meal-plan.json")

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
        Text("Meal plan").font(.title2).accessibilityAddTraits(.isHeader)
        AdaptiveRow {
            Button("Previous week") { monday = addDays(monday, -7) }.frame(minHeight: 44)
            Text("Week of \(planDayLabel(monday))")
            Button("Next week") { monday = addDays(monday, 7) }.frame(minHeight: 44)
        }
        ForEach(weekDays(monday), id: \.self) { day in
            Text(planDayLabel(day)).font(.headline).accessibilityAddTraits(.isHeader)
            ForEach(plan.filter { $0.day == day }, id: \.id) { entry in
                let name = recipes.first { $0.id == entry.libraryId }?.name ?? entry.libraryId
                AdaptiveRow {
                    Text(name)
                    Button("Remove \(name) on \(planDayLabel(day))") {
                        plan = planReducer(plan, .remove(id: entry.id))
                    }
                    .frame(minHeight: 44)
                }
            }
            Menu("Add a recipe on \(planDayLabel(day))") {
                ForEach(recipes, id: \.id) { recipe in
                    Button(recipe.name) {
                        plan = planReducer(plan, .add(id: UUID().uuidString, day: day, libraryId: recipe.id))
                    }
                }
            }
            .frame(minHeight: 44)
        }
        }
        .onAppear { plan = loadPlan(from: Self.file) }
        .onChange(of: plan) { _, next in savePlan(next, to: Self.file) }
    }
}
