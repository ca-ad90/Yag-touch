# Yag Touch

Pekgester, egna knappar och virtuell joystick för yag.im. Inofficiellt projekt.

- `controls/`: kontrollerna i TypeScript. `npm ci && npm test && npm run build` ger `dist/yag-touch.user.js`.
- `android/`: app i Kotlin som visar yag.im i en WebView med samma skript.
- `scummvm/`: ScummVM för Android med samma kontroller ovanpå, för spel som ligger på telefonen.
- `.github/workflows/build.yml`: bygger båda APK:erna vid varje push till `main` och lägger dem under Releases, "Senaste bygget".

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

## ScummVM-appen

`scummvm-touch.apk` är en egen app bredvid den vanliga ScummVM. En vanlig app får inte skicka mus och tangenter till en annan app, så kontrollerna måste ligga i samma app som spelet.

- Lägg till spelen på nytt i den här appen. Sparade spel följer inte med automatiskt.
- Kontrollerna syns när ett spel startar. I ScummVM:s startfönster gäller dess vanliga pekstyrning.
- Layouten sparas per spel. Kopiera den mellan apparna med Meny > Anpassa knappar > Kopiera layout.
- Skip är Androids bakåtsignal. Många spel hoppar över scener med den, andra använder Esc.
- Liggande läge: Options > Backend > In games: Landscape.

Bygg själv: `npm ci && npm run build` i `controls/`, sedan `./hamta-scummvm.sh` och `upstream/dists/android/gradlew -p . assembleDebug` i `scummvm/`.
Skriptet hämtar ScummVM:s Java-kod, lägger på `touch-overlay.patch` och packar upp spelmotorn ur den officiella APK:n. Vid en ny version: byt `VERSION`, `RELEASE_DIR` och `COMMIT` i skriptet och summorna i `SHA256SUMS`. Koden och motorn måste höra ihop.

ScummVM har licensen GPL 3 eller senare, och det gäller även den här appen när den sprids. Den är inte gjord av ScummVM-teamet.

## Test

`npm test` kör enhetstesterna. `scummvm-test.yml` kör ScummVM-appen i en emulator med Beneath a Steel Sky, på alla grenar utom `main`, och sparar skärmbilder. `npm run test:browser` kräver Playwright med Chromium och ett färdigt bygge.
Filerna i `controls/vendor/` kommer från yag-im/webapp och används bara i test.
`remote-controller.js` och `keysyms.js` har MPL 2.0 (Igalia).

`android/app/debug.keystore` är en offentlig testnyckel. Använd en egen, hemlig nyckel om appen ska spridas.
