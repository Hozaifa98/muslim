#!/usr/bin/env bash
# Runs inside the Android emulator on the CI runner.
# Every line of an emulator-runner "script:" is executed on its own, so the whole
# check lives in this file instead, where variables and blocks behave normally.
set -x
mkdir -p shots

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
adb shell dumpsys activity activities | grep -i mResumedActivity > shots/foreground.txt 2>&1 || true

# 4. tap the Quran tab, then the first surah in the index
W=$(adb shell wm size | tr -d '\r' | sed 's/.*: //' | cut -dx -f1)
H=$(adb shell wm size | tr -d '\r' | sed 's/.*: //' | cut -dx -f2)
QX=$(awk -v w="$W" 'BEGIN{printf "%d", 0.674*w}')
NY=$(awk -v h="$H" 'BEGIN{printf "%d", 0.156*h}')
RY=$(awk -v h="$H" 'BEGIN{printf "%d", 0.44*h}')
RX=$(awk -v w="$W" 'BEGIN{printf "%d", 0.50*w}')
echo "screen ${W}x${H}, tapping quran tab at ${QX},${NY}, first surah at ${RX},${RY}"
adb shell input tap "$QX" "$NY"
sleep 6
adb exec-out screencap -p > shots/2-quran.png
adb shell input tap "$RX" "$RY"
sleep 8
adb exec-out screencap -p > shots/3-surah.png

# 5. what the app itself logged
adb logcat -d > shots/logcat.txt || true
ls -l shots
