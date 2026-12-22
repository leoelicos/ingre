// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "IngreCore",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "IngreCore", targets: ["IngreCore"])
    ],
    targets: [
        .target(
            name: "IngreCore",
            // C.18: the USDA FoodData Central table shared with A.14 (#341)
            resources: [.copy("Resources/nutrition-usda.json")]
        ),
        .testTarget(name: "IngreCoreTests", dependencies: ["IngreCore"])
    ]
)
