import Foundation

/// C.18: diet badges (vegetarian, vegan, dairy-free, gluten-free) for picked recipes, worked out from
/// the ingredients each time and never stored. The diet rules are the web's (A.14,
/// client/src/utils/profile/locks.ts and classes.ts): vegetarian rules out meat, seafood, fish sauce
/// and oyster sauce; vegan also rules out egg, dairy and honey. Dairy-free and gluten-free follow the
/// catalogue's allergen tags. An ingredient the rules cannot place withholds every badge, so a badge
/// is never a guess. Always worded as estimated. Behind `-IngreBadges YES`, with the allergen badges.

public enum DietBadge: String, CaseIterable, Equatable, Sendable {
    case vegetarian = "Vegetarian"
    case vegan = "Vegan"
    case dairyFree = "Dairy-Free"
    case glutenFree = "Gluten-Free"
}

public let dietBadgeDisclaimer = "Estimated from ingredients; check labels"

/// "Estimated diets: Vegetarian, Dairy-Free"; an empty string when there are none.
public func dietBadgeLine(_ badges: [DietBadge]) -> String {
    badges.isEmpty ? "" : "Estimated diets: " + badges.map(\.rawValue).joined(separator: ", ")
}

/// The web's ingredient classes (client/src/utils/profile/classes.ts), by catalogue id.
private let dietClassOf: [String: String] = [
    "iceberg-lettuce": "leafy-green", "baby-spinach": "leafy-green", "salad-mix": "leafy-green",
    "carrot": "root-vegetable", "potato": "root-vegetable", "sweet-potato": "root-vegetable", "pumpkin": "root-vegetable",
    "onion": "allium", "red-onion": "allium", "garlic": "allium", "spring-onion": "allium",
    "cauliflower": "brassica", "broccoli": "brassica",
    "tomato": "fruiting-vegetable", "cucumber": "fruiting-vegetable", "capsicum": "fruiting-vegetable", "zucchini": "fruiting-vegetable",
    "celery": "other-vegetable", "bean-sprouts": "other-vegetable", "mushrooms": "other-vegetable", "corn": "other-vegetable",
    "tinned-peas": "other-vegetable", "water-chestnuts": "other-vegetable", "kalamata-olives": "other-vegetable",
    "lime": "citrus", "orange": "citrus", "mandarin": "citrus", "lemon": "citrus", "orange-juice": "drink",
    "apple": "orchard-fruit", "pear": "orchard-fruit", "grapes": "orchard-fruit",
    "strawberries": "berry", "blueberries": "berry",
    "banana": "tropical-fruit", "kiwifruit": "tropical-fruit", "watermelon": "tropical-fruit", "avocado": "tropical-fruit",
    "beef-mince": "beef", "beef-rump": "beef",
    "pork-mince": "pork", "pork-belly": "pork", "pork-loin-chop": "pork",
    "chicken-thigh": "poultry", "chicken-breast": "poultry",
    "sausages": "processed-meat", "bacon": "processed-meat", "sliced-ham": "processed-meat",
    "cooked-prawns": "seafood", "canned-tuna": "seafood",
    "egg": "egg",
    "chickpeas": "legume", "red-lentils": "legume", "hummus": "legume",
    "ground-almonds": "nut", "roasted-peanuts": "nut", "peanut-butter": "nut",
    "butter": "milk-and-cream", "cream": "milk-and-cream", "full-cream-milk": "milk-and-cream", "light-milk": "milk-and-cream",
    "haloumi": "cheese", "feta": "cheese", "parmesan": "cheese", "cheddar": "cheese",
    "natural-yoghurt": "yoghurt", "greek-yoghurt": "yoghurt",
    "spaghetti": "pasta-and-noodle", "rice-vermicelli": "pasta-and-noodle", "rice-paper": "pasta-and-noodle",
    "jasmine-rice": "rice", "basmati-rice": "rice",
    "white-bread": "bread", "wholemeal-bread": "bread", "bread-rolls": "bread", "wraps": "bread",
    "rolled-oats": "breakfast-grain", "breakfast-cereal": "breakfast-grain",
    "plain-flour": "flour",
    "fresh-coriander": "fresh-herb", "fresh-mint": "fresh-herb",
    "ginger": "fresh-aromatic", "green-chilli": "fresh-aromatic", "red-chilli": "fresh-aromatic", "lemongrass": "fresh-aromatic",
    "garam-masala": "spice", "ground-cumin": "spice", "chilli-powder": "spice", "dried-oregano": "spice", "salt": "spice",
    "cumin-seeds": "spice", "ground-coriander": "spice", "ground-turmeric": "spice", "black-pepper": "spice",
    "olive-oil": "oil-and-vinegar", "vegetable-oil": "oil-and-vinegar", "sesame-oil": "oil-and-vinegar",
    "red-wine-vinegar": "oil-and-vinegar", "white-vinegar": "oil-and-vinegar",
    "soy-sauce": "sauce", "oyster-sauce": "sauce", "fish-sauce": "sauce", "hoisin-sauce": "sauce",
    "coconut-milk": "cooking-base", "crushed-tomatoes": "cooking-base", "tomato-paste": "cooking-base",
    "white-sugar": "sweet", "honey": "sweet", "jam": "sweet",
    "coffee": "drink", "tea-bags": "drink",
]

private let meatClasses: Set<String> = ["beef", "pork", "poultry", "processed-meat"]
private let dairyClasses: Set<String> = ["milk-and-cream", "cheese", "yoghurt"]
/// Seafood sauces the web rules out of vegetarian although their class does not say so.
private let seafoodSauces: Set<String> = ["fish-sauce", "oyster-sauce"]

private struct DietTraits {
    var meat = false
    var seafood = false
    var egg = false
    var dairy = false
    var honey = false
    var gluten = false
    var unknown = false
}

/// Lowercased words, split on anything that is not a letter or digit.
private func dietWords(_ text: String) -> [String] {
    text.lowercased().split { !$0.isLetter && !$0.isNumber }.map(String.init)
}

private func dietKey(_ text: String) -> String {
    dietWords(text).joined(separator: " ")
}

/// A word matches a keyword as a whole word, or as its plural ("eggs", "prawns", "tomatoes").
private func matches(_ word: String, _ keyword: String) -> Bool {
    word == keyword || word == keyword + "s" || word == keyword + "es"
}

private func hasWord(_ words: [String], _ keywords: Set<String>) -> Bool {
    words.contains { word in keywords.contains { matches(word, $0) } }
}

private func applyAllergens(_ allergens: [String], to traits: inout DietTraits) {
    for tag in allergens.map({ $0.lowercased() }) {
        if tag == "milk" || tag.hasPrefix("milk (") { traits.dairy = true }
        if tag == "egg" || tag.hasPrefix("egg (") { traits.egg = true }
        if ["fish", "crustacean", "mollusc"].contains(where: { tag == $0 || tag.hasPrefix($0 + " (") }) { traits.seafood = true }
        if tag == "wheat" || tag.hasPrefix("wheat (") || tag == "gluten" || tag.hasPrefix("gluten (") { traits.gluten = true }
    }
}

/// Traits of a catalogue ingredient, by the web's class map and the catalogue's allergen tags.
private func catalogueTraits(_ item: CatalogIngredient) -> DietTraits {
    var traits = DietTraits()
    let id = item.id.lowercased()
    guard let cls = dietClassOf[id] else {
        traits.unknown = true
        return traits
    }
    if meatClasses.contains(cls) { traits.meat = true }
    if cls == "seafood" || seafoodSauces.contains(id) { traits.seafood = true }
    if cls == "egg" { traits.egg = true }
    if dairyClasses.contains(cls) { traits.dairy = true }
    if id == "honey" { traits.honey = true }
    applyAllergens(item.allergens, to: &traits)
    return traits
}

/// Phrases that contain a dairy or egg word but are neither.
private let notDairyOrEggPhrases = [
    "coconut milk", "coconut cream", "almond milk", "soy milk", "oat milk", "rice milk",
    "peanut butter", "almond butter", "cashew butter", "cocoa butter", "apple butter", "shea butter",
    "cream of tartar", "butternut", "eggplant", "eggplants", "egg plant",
]

private let meatWords: Set<String> = [
    "beef", "pork", "chicken", "lamb", "mutton", "veal", "turkey", "duck", "goat", "bacon", "ham", "sausage",
    "salami", "prosciutto", "pancetta", "chorizo", "mince", "meat", "liver", "gelatin", "gelatine", "lard",
]
private let seafoodWords: Set<String> = [
    "fish", "tuna", "salmon", "prawn", "shrimp", "crab", "oyster", "mussel", "squid", "anchovy", "anchovies",
    "sardine", "seafood", "cod", "clam", "scallop",
]
private let eggWords: Set<String> = ["egg", "mayonnaise", "mayo", "aioli"]
private let dairyWords: Set<String> = [
    "milk", "cream", "butter", "cheese", "yoghurt", "yogurt", "cheddar", "parmesan", "feta", "haloumi",
    "mozzarella", "ricotta", "ghee", "buttermilk", "casein", "whey", "custard",
]
private let honeyWords: Set<String> = ["honey"]
private let glutenWords: Set<String> = [
    "wheat", "gluten", "barley", "rye", "flour", "bread", "spaghetti", "pasta", "noodle", "couscous", "semolina",
    "breadcrumb", "cracker", "pastry", "malt", "wrap", "oat",
]
/// Words that could hide meat, fish, dairy, egg or gluten, so nothing is claimed.
private let ambiguousWords: Set<String> = [
    "stock", "broth", "sauce", "gravy", "seasoning", "flavour", "flavor", "flavouring", "flavoring", "extract",
    "worcestershire", "bouillon", "suet", "rennet", "marshmallow", "cake", "biscuit", "cereal", "marinade",
    "dressing", "curry", "soup", "mix", "paste", "spread", "dip", "filling", "stuffing",
]
/// Words that say nothing about diet on their own.
private let neutralWords: Set<String> = [
    "fresh", "dried", "ground", "chopped", "sliced", "diced", "tinned", "canned", "roasted", "cooked", "raw",
    "whole", "large", "small", "red", "green", "white", "black", "brown", "baby", "light", "plain", "sweet",
    "of", "and", "or", "the", "a", "with", "in", "frozen", "shoulder", "thigh", "breast", "loin", "chop", "rump", "belly", "fillet", "steak", "leg", "organic", "crushed", "grated", "shredded", "ripe",
]

/// Plant foods a free-text extra may name and still be placed.
private let plantWords: Set<String> = [
    "onion", "garlic", "ginger", "carrot", "celery", "lettuce", "spinach", "tomato", "tomatoes", "cucumber",
    "capsicum", "zucchini", "pumpkin", "potato", "potatoes", "cauliflower", "broccoli", "corn", "pea", "mushroom",
    "chilli", "chili", "lemongrass", "coriander", "mint", "parsley", "basil", "lime", "lemon", "orange", "apple",
    "banana", "pear", "avocado", "grape", "strawberry", "strawberries", "blueberry", "blueberries", "kiwifruit",
    "watermelon", "mandarin", "olive", "sprout", "cabbage", "kale", "leek", "shallot", "beetroot", "eggplant",
    "eggplants", "butternut", "chickpea", "lentil", "bean", "hummus", "rice", "coconut", "almond", "peanut",
    "cashew", "walnut", "pecan", "sesame", "salt", "pepper", "cumin", "turmeric", "paprika", "oregano", "thyme",
    "cinnamon", "sugar", "oil", "vinegar", "water", "tofu", "jam", "coffee", "tea", "quinoa", "maple", "syrup",
]

/// Traits of a free-text ingredient, read from its name by whole words. Unplaced text is unknown.
private func freeTextTraits(_ text: String) -> DietTraits {
    var traits = DietTraits()
    var phrase = " " + dietKey(text) + " "
    guard phrase.trimmingCharacters(in: .whitespaces).isEmpty == false else {
        traits.unknown = true
        return traits
    }
    for safe in notDairyOrEggPhrases {
        phrase = phrase.replacingOccurrences(of: " " + safe + " ", with: " plant ")
    }
    let words = dietWords(phrase)
    if hasWord(words, ambiguousWords) {
        traits.unknown = true
        return traits
    }
    traits.meat = hasWord(words, meatWords)
    traits.seafood = hasWord(words, seafoodWords)
    traits.egg = hasWord(words, eggWords)
    traits.dairy = hasWord(words, dairyWords)
    traits.honey = hasWord(words, honeyWords)
    traits.gluten = hasWord(words, glutenWords)
    let known = meatWords.union(seafoodWords).union(eggWords).union(dairyWords).union(honeyWords)
        .union(glutenWords).union(plantWords).union(neutralWords).union(["plant"])
    let unplaced = words.contains { word in
        !known.contains { matches(word, $0) } && !word.allSatisfy(\.isNumber)
    }
    if unplaced { traits.unknown = true }
    return traits
}

/// The estimated diet badges of a recipe, in the order Vegetarian, Vegan, Dairy-Free, Gluten-Free.
/// `names` gives the text of free-text extras, by ingredient id. No ingredients gives no badges.
public func recipeDietBadges(ingredientIds: [String], names: [String: String] = [:], catalogue: [CatalogIngredient]) -> [DietBadge] {
    guard !ingredientIds.isEmpty else { return [] }
    var byId: [String: CatalogIngredient] = [:]
    var byName: [String: CatalogIngredient] = [:]
    for item in catalogue {
        byId[item.id.lowercased()] = item
        byName[dietKey(item.name)] = item
    }
    var all: [DietTraits] = []
    for id in ingredientIds {
        if let item = byId[id.lowercased()] {
            all.append(catalogueTraits(item))
            continue
        }
        let text = names[id] ?? id
        if let item = byName[dietKey(text)] ?? byId[dietKey(text).replacingOccurrences(of: " ", with: "-")] {
            all.append(catalogueTraits(item))
        } else {
            all.append(freeTextTraits(text))
        }
    }
    if all.contains(where: { $0.unknown }) { return [] }
    let meat = all.contains { $0.meat }
    let seafood = all.contains { $0.seafood }
    let egg = all.contains { $0.egg }
    let dairy = all.contains { $0.dairy }
    let honey = all.contains { $0.honey }
    let gluten = all.contains { $0.gluten }
    var badges: [DietBadge] = []
    if !meat && !seafood { badges.append(.vegetarian) }
    if !meat && !seafood && !egg && !dairy && !honey { badges.append(.vegan) }
    if !dairy { badges.append(.dairyFree) }
    if !gluten { badges.append(.glutenFree) }
    return badges
}
