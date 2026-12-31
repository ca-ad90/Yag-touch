# Yag Touch

Pekgester, egna knappar och virtuell joystick för yag.im. Inofficiellt projekt.

- `controls/`: kontrollerna i TypeScript. `npm ci && npm test && npm run build` ger `dist/yag-touch.user.js`.
- `android/`: app i Kotlin som visar yag.im i en WebView med samma skript.
- `.github/workflows/build.yml`: bygger APK:n vid varje push till `main` och lägger den under Releases, "Senaste bygget".

## Gester

| Gest | Resultat |
|---|---|
| Dra ett finger | Flytta pekaren |
| Dubbeltryck | Vänsterklick |
| Trippeltryck | Dubbelklick |
| Dubbeltryck, håll och dra | Vänsterdrag |
| Långtryck / tryck med två fingrar | Högerklick |
| Långtryck och dra | Högerdrag |
| Dra med två fingrar | Scrolla |
| Tryck med tre fingrar | Visa eller dölj knappar och joystick |

Meny > Anpassa knappar: flytta, ändra storlek och bind om. Makroknappar spelar in tangenter i ordning, även kombinationer som Ctrl+X.

Tiderna finns i `TIMING` i `controls/src/gestures.ts`.

## Test

`npm test` kör enhetstesterna. `npm run test:browser` kräver Playwright med Chromium och ett färdigt bygge.
Filerna i `controls/vendor/` kommer från yag-im/webapp och används bara i test.
`remote-controller.js` och `keysyms.js` har MPL 2.0 (Igalia).

`android/app/debug.keystore` är en offentlig testnyckel. Använd en egen, hemlig nyckel om appen ska spridas.
