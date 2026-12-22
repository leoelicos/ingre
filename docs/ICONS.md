# Icons (D.5)

**Decision, 21 Dec 2026 (Leo):** Apple SF Symbols are allowed on iOS. The web app keeps its
open-source SVG icons (Font Awesome Free inline SVG, and the brand egg `.svg` file).

The iOS app shows no icons today. `ios/IngreCore/Sources/IngreCore/Icons.swift` maps each
semantic icon (one per web `IngreIcon*` export) to an SF Symbol, and `IngreIconView` in
`ios/Ingre/IngreIconView.swift` draws it only when the app is launched with `-IngreIcons YES`
(off by default). No screen uses it yet.

Every SF Symbol below exists in SF Symbols 4 (iOS 16) or earlier; the iOS app targets iOS 17.
SF Symbols has no egg or cookie symbol, so the brand egg, ingredients and recipe rows use the
closest food symbols. Those three are a proposal until Leo picks (see the PR).

The brand egg on iOS could instead reuse the web `ingre-icon.svg` as an exported asset.

| Section        | Web export                   | Web glyph        | iOS SF Symbol                 |
| -------------- | ---------------------------- | ---------------- | ----------------------------- |
| header         | `IngreIconLogoEgg`           | ingre-icon.svg   | `frying.pan`                  |
| header         | `IngreIconLogoMenuCollapsed` | bars             | `line.3.horizontal`           |
| header         | `IngreIconChevronDown`       | chevron-down     | `chevron.down`                |
| sidebar        | `IngreIconRecipe`            | cookie           | `fork.knife`                  |
| sidebar        | `IngreIconSearch`            | magnifying-glass | `magnifyingglass`             |
| sidebar        | `IngreIconIngredients`       | egg              | `carrot`                      |
| sidebar        | `IngreIconTapOff`            | square-check     | `checkmark.square`            |
| sidebar        | `IngreIconPro`               | star             | `star`                        |
| sidebar        | `IngreIconHelp`              | circle-info      | `info.circle`                 |
| recipe, search | `IngreIconSave`              | save             | `square.and.arrow.down`       |
| recipe, search | `IngreIconSpin`              | spinner          | `arrow.triangle.2.circlepath` |
| recipe, search | `IngreIconPortion`           | user-group       | `person.2`                    |
| search         | `IngreIconClearSearch`       | circle-xmark     | `xmark.circle`                |
| shopping list  | `IngreIconLocation`          | location-dot     | `mappin.and.ellipse`          |
| shopping list  | `IngreIconServes`            | user-group       | `person.2`                    |
| shopping list  | `IngreIconAccount`           | circle-user      | `person.circle`               |

`client/src/lib/icon/__tests__/iconMapping.test.ts` fails if this table, the web icon module
or `Icons.swift` drift apart. `IconsTests.swift` checks the Swift side.
