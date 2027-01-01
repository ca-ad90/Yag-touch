#!/usr/bin/env bash
# Startar Beneath a Steel Sky (gratis) i en emulator och styr det genom kontrollerna. Skärmbilder hamnar i $1.
set -euo pipefail
out=$1; apk=$2; pkg=se.yagtouch.scummvm
mkdir -p "$out"
shot() { sleep "${2:-2}"; adb exec-out screencap -p > "$out/$1.png"; }

curl -fsSL -o bass.zip "https://downloads.scummvm.org/frs/extras/Beneath%20a%20Steel%20Sky/bass-cd-1.2.zip"
unzip -q -o -j bass.zip -d bass
adb install -g "$apk"
adb shell settings put global hide_error_dialogs 1
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 1
adb push -q bass /data/local/tmp/bass
adb shell chmod -R a+rX /data/local/tmp/bass
printf '[scummvm]\n\n[sky]\ngameid=sky\nengineid=sky\ndescription=Beneath a Steel Sky\norientation_games=landscape\npath=/data/user/0/%s/files/bass\n' "$pkg" > scummvm.ini
adb push -q scummvm.ini /data/local/tmp/scummvm.ini
adb shell "run-as $pkg sh -c 'mkdir -p files/bass && cp /data/local/tmp/bass/* files/bass/ && cp /data/local/tmp/scummvm.ini files/'"
adb logcat -c

start() { adb shell am start -W -n "$pkg/org.scummvm.scummvm.SplashActivity" -a android.intent.action.MAIN "$@"; }
trap 'adb logcat -d > "$out/logcat.txt"; adb shell "run-as $pkg cat files/scummvm.log" > "$out/scummvm.log" || true' EXIT
start
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null || true
shot 1-startfonster 25
start -d scummvm:sky; shot 2-spel 25
read -r w h < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
[ "$w" -gt "$h" ] || { t=$w; w=$h; h=$t; }
pct() { adb shell input tap $((w * $1 / 100)) $((h * $2 / 100)); }
double() { adb shell "input tap $((w * $1 / 100)) $((h * $2 / 100)) & sleep 0.15; input tap $((w * $1 / 100)) $((h * $2 / 100))"; }
# Kamerautskärningen tar 5 % till vänster, så kontrollernas x blir 5 + 0,95 * x.
pct 88 14; shot 3-skip 8
pct 10 14; shot 4-ctrl-f5-oppnar-menyn 3
pct 88 14; shot 5-skip-stanger-menyn 3
pct 46 5; sleep 1; pct 51 9; shot 6-scummvm-meny 3
double 52 30; shot 7-dubbeltryck-pa-resume 3
pct 46 5; sleep 1; pct 30 31; sleep 1; pct 63 9; sleep 1
pct 10 14; sleep 3
adb shell input swipe $((w * 40 / 100)) $((h * 30 / 100)) $((w * 40 / 100)) $((h * 77 / 100)) 600
shot 8-styrplatta-pekaren-pa-return 2
double 40 45; shot 9-tillbaka-i-startfonstret 6
