#!/usr/bin/env bash
# Runs inside the Android emulator on the CI runner.
# Every line of an emulator-runner "script:" is executed on its own, so the whole
# check lives in this file instead, where variables and blocks behave normally.
set -x
mkdir -p shots

W=$(adb shell wm size | tr -d '\r' | sed 's/.*: //' | cut -dx -f1)
H=$(adb shell wm size | tr -d '\r' | sed 's/.*: //' | cut -dx -f2)
fx() { awk -v v="$W" -v f="$1" 'BEGIN{printf "%d", f*v}'; }
fy() { awk -v v="$H" -v f="$1" 'BEGIN{printf "%d", f*v}'; }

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
adb shell am start -W -n com.hozaifa.muslim/.MainActivity
sleep 12
adb exec-out screencap -p > shots/1-home.png

# 4. Quran index
adb shell input tap "$(fx 0.674)" "$(fy 0.156)"
sleep 6
adb exec-out screencap -p > shots/2-quran.png

# 5. open surah al-baqara, then scroll back to the top
adb shell input tap "$(fx 0.5)" "$(fy 0.509)"
sleep 8
adb shell input swipe "$(fx 0.5)" "$(fy 0.3)" "$(fx 0.5)" "$(fy 0.85)" 300
sleep 2
adb shell input swipe "$(fx 0.5)" "$(fy 0.3)" "$(fx 0.5)" "$(fy 0.85)" 300
sleep 3
adb exec-out screencap -p > shots/3-surah.png

# 6. share the first ayah out of the app (Android share sheet)
adb shell input tap "$(fx 0.862)" "$(fy 0.375)"
sleep 5
adb exec-out screencap -p > shots/4-share-sheet.png
adb shell input keyevent 4
sleep 3

# 7. copy the first ayah
adb shell input tap "$(fx 0.673)" "$(fy 0.375)"
sleep 3
adb exec-out screencap -p > shots/5-copy.png

# 8. scroll down the surah, then save the place as a bookmark
adb shell input swipe "$(fx 0.5)" "$(fy 0.8)" "$(fx 0.5)" "$(fy 0.25)" 300
sleep 2
adb shell input swipe "$(fx 0.5)" "$(fy 0.8)" "$(fx 0.5)" "$(fy 0.25)" 300
sleep 2
adb shell input swipe "$(fx 0.5)" "$(fy 0.8)" "$(fx 0.5)" "$(fy 0.25)" 300
sleep 3
adb exec-out screencap -p > shots/6-scrolled.png
adb shell input tap "$(fx 0.095)" "$(fy 0.146)"
sleep 3
adb exec-out screencap -p > shots/7-bookmark-saved.png

# 9. close the app completely and open it again: it must come back to the same place
adb shell am force-stop com.hozaifa.muslim
sleep 2
adb shell am start -W -n com.hozaifa.muslim/.MainActivity
sleep 10
adb exec-out screencap -p > shots/8-after-restart.png
adb shell input tap "$(fx 0.674)" "$(fy 0.156)"
sleep 5
adb shell input tap "$(fx 0.5)" "$(fy 0.509)"
sleep 8
adb exec-out screencap -p > shots/9-resumed.png

# 10. what the app itself logged
adb logcat -d > shots/logcat.txt || true
ls -l shots
