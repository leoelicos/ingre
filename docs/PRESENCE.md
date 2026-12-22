# App Store and web presence (D.8)

How ingré shows its name and icon on the web, iOS and Android, as the repo has them today. This is a record of facts, not a decision. The plan asks for a consistent tagline and key images, and for copy that matches the brand guide. The tagline is **not decided**, and the brand guide (D.2, #388) is not on `main` yet.

Status: **Not reviewed yet.** The owner (Leo) has not read or approved this.

## Names

| Where                                | Source                                        | Name    |
| ------------------------------------ | --------------------------------------------- | ------- |
| Browser tab and page title           | `client/index.html`                           | "ingré" |
| Web app manifest (installed web app) | `client/public/manifest.json`                 | "ingre" |
| Web header wordmark                  | `client/src/components/Header.tsx`            | "INGRE" |
| iOS display name                     | `ios/project.yml`                             | "INGRE" |
| Android display name                 | `android/app/src/main/res/values/strings.xml` | "INGRE" |

`docs/MOBILE.md` says the name people see is uppercase `INGRE`, while code, IDs and package names stay lowercase `ingre`. The web title and manifest do not follow that today. Whether they should is the owner's call.

## Tagline

**Not decided.** No tagline exists in the repo. See the open questions in the D.2 PR (#388), which says the same.

## Key images (the egg-and-tick mark)

| Where                            | File                                                                 |
| -------------------------------- | -------------------------------------------------------------------- |
| Web icon, 512 px                 | `client/public/images/ingre-icon-512.png`                            |
| Web touch icon, 180 px           | `client/public/images/ingre-icon-180.png`                            |
| iOS app icon                     | `ios/Ingre/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png`      |
| iOS app icon, dark               | `ios/Ingre/Assets.xcassets/AppIcon.appiconset/AppIcon-1024-dark.png` |
| iOS launch screen                | `ios/Ingre/Assets.xcassets/LaunchIcon.imageset/LaunchIcon.png`       |
| Android launcher icon            | `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png`            |
| Android adaptive icon foreground | `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png` |

All show the same yellow egg with an orange outline and a dark tick. They differ in background: the web 180 px icon, the iOS default icon and the Android launcher icon sit on cream; the web 512 px icon, the iOS dark icon and launch screen, and the Android adaptive foreground are transparent. `docs/MOBILE.md` explains the iOS choice: the App Store icon cannot be transparent. The egg is drawn at different sizes inside its canvas.

## Not in the repo

- No store listing text, screenshots or preview video (C.20, #386, left these open).
- No social preview tags (`og:`) in `client/index.html`.
