#!/usr/bin/env bash
# Runs inside the Android emulator on the CI runner.
# Every line of an emulator-runner "script:" is executed on its own, so the whole
# check lives in this file instead, where variables and blocks behave normally.
set -x
mkdir -p shots
FAIL=0

W=$(adb shell wm size | tr -d '\r' | sed 's/.*: //' | cut -dx -f1)
H=$(adb shell wm size | tr -d '\r' | sed 's/.*: //' | cut -dx -f2)
fx() { awk -v v="$W" -v f="$1" 'BEGIN{printf "%d", f*v}'; }
fy() { awk -v v="$H" -v f="$1" 'BEGIN{printf "%d", f*v}'; }
shot() { adb exec-out screencap -p > "shots/$1.png"; }
hash() { adb exec-out screencap -p | md5sum | cut -d' ' -f1; }

# the runner is slow; an "isn't responding" dialog would swallow every tap
adb shell settings put global hide_error_dialogs 1 || true
adb shell settings put secure immersive_mode_confirmations confirmed || true

# 1. install the app
adb install -r apk/muslim.apk

# 2. cut the network completely, before the first launch
adb shell cmd connectivity airplane-mode enable || true
adb shell settings put global airplane_mode_on 1 || true
adb shell svc wifi disable || true
adb shell svc data disable || true
sleep 3
{
  echo "airplane-mode:"; adb shell cmd connectivity airplane-mode
  echo "airplane_mode_on:"; adb shell settings get global airplane_mode_on
  echo "wifi state:"; adb shell dumpsys wifi | grep -m1 -i "^Wi-Fi is"
  echo "ping 1.1.1.1:"
  adb shell ping -c 1 -W 2 1.1.1.1 || echo "ping failed (expected: no network)"
} > shots/network-state.txt 2>&1

# 3. launch the app with no network at all
adb logcat -c
adb shell am start -W -n com.hozaifa.muslim/.MainActivity --ez debug_webview true
sleep 12
shot 1-home

# tap, then check the route the app itself reports: a ticking clock in the page
# can never make a wrong tap look right this way
tap_route() {
  x=$(fx "$1"); y=$(fy "$2"); want="$3"; label="$4"
  i=1
  while [ "$i" -le 3 ]; do
    adb shell input tap "$x" "$y"
    sleep 4
    last=$(adb logcat -d | grep -a "\[muslim\] route=" | tail -1)
    case "$last" in
      *"$want"*) echo "OK tap: $label ($last)"; return 0 ;;
    esac
    echo "retry tap: $label ($i)"
    sleep 2
    i=$((i + 1))
  done
  echo "FAILED tap: $label"
  FAIL=1
  return 1
}

# 4. Quran index, then surah al-baqara
tap_route 0.674 0.156 "#/quran" tab-quran
sleep 3
shot 2-quran
tap_route 0.5 0.509 "#/read" surah-baqara
sleep 5
# back to the top of the surah
adb shell input swipe "$(fx 0.5)" "$(fy 0.3)" "$(fx 0.5)" "$(fy 0.85)" 300
sleep 2
adb shell input swipe "$(fx 0.5)" "$(fy 0.3)" "$(fx 0.5)" "$(fy 0.85)" 300
sleep 3
shot 3-surah

# 5. share the first ayah out of the app: the Android share sheet must open
SHARE_OK=0
n=1
while [ "$n" -le 3 ]; do
  adb shell input tap "$(fx 0.866)" "$(fy 0.420)"
  sleep 6
  if adb shell dumpsys activity activities | grep -qiE "ResolverActivity|ChooserActivity|intentresolver" || adb logcat -d | grep -q "android.intent.action.SEND"; then
    echo "OK share sheet: $n"
    SHARE_OK=1
    break
  fi
  echo "retry share: $n"
  n=$((n + 1))
done
shot 4-share-sheet
adb shell input keyevent 4
sleep 3

# 6. copy the first ayah
adb shell input tap "$(fx 0.676)" "$(fy 0.420)"
sleep 1
shot 5-copy
sleep 3

# 7. scroll down the surah, then save the place as a bookmark
adb shell input swipe "$(fx 0.5)" "$(fy 0.8)" "$(fx 0.5)" "$(fy 0.25)" 300
sleep 2
adb shell input swipe "$(fx 0.5)" "$(fy 0.8)" "$(fx 0.5)" "$(fy 0.25)" 300
sleep 2
adb shell input swipe "$(fx 0.5)" "$(fy 0.8)" "$(fx 0.5)" "$(fy 0.25)" 300
sleep 3
shot 6-scrolled
n=1
while [ "$n" -le 3 ]; do
  adb shell input tap "$(fx 0.097)" "$(fy 0.097)"
  sleep 1
  shot 7-bookmark-saved
  if adb logcat -d | grep -q "حُفظ الموضع"; then
    echo "OK bookmark: $n"
    break
  fi
  echo "retry bookmark: $n"
  n=$((n + 1))
  sleep 2
done

# 8. close the app completely and open it again: it must come back to the same place
adb shell am force-stop com.hozaifa.muslim
sleep 2
adb shell am start -W -n com.hozaifa.muslim/.MainActivity --ez debug_webview true
sleep 10
shot 8-after-restart
tap_route 0.674 0.156 "#/quran" tab-quran-again
sleep 3
tap_route 0.5 0.509 "#/read" surah-baqara-again
sleep 8
shot 9-resumed

# 9. what the app itself logged
adb logcat -d > shots/logcat.txt || true
echo "=== checks"
check() { if grep -q "$1" shots/logcat.txt; then echo "PASS: $2"; else echo "MISSING: $2"; FAIL=1; fi; }
if [ "$SHARE_OK" = 1 ]; then echo "PASS: share opened the Android share sheet"; else echo "MISSING: share opened the Android share sheet"; FAIL=1; fi
check "نُسخ النص" "copy reported success from the app"
check "حُفظ الموضع" "bookmark was saved"
check "\[muslim\] resume s=2 a=" "surah reopened at the saved ayah"
ls -l shots
echo "FAIL=$FAIL"
exit "$FAIL"
