#!/usr/bin/env bash
# هل يُعاد حساب الوقت المتبقي من الساعة في كل نبضة وعند العودة إلى التطبيق؟
# نغيّر ساعة الجهاز والتطبيق مفتوح، ثم وهو في الخلفية.
set -x
mkdir -p shots
adb root || true
sleep 3
adb shell settings put global hide_error_dialogs 1 || true
adb shell settings put global auto_time 0 || true
adb shell cmd connectivity airplane-mode enable || true
adb install -r apk/muslim.apk
adb shell setprop persist.sys.timezone Africa/Cairo || true
sleep 4

dismiss() {
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
  sleep 1
}

countdown() {
  adb logcat -d | grep -a "\[muslim\] countdown=" | tail -1 | sed 's/.*\[muslim\] //'
}

stamp() {
  echo "device date: $(adb shell date | tr -d '\r') | runner UTC: $(date -u) | app says: $(countdown)"
}

jump() {
  now=$(adb shell date +%s | tr -d '\r')
  new=$((now + $1))
  adb shell "date @$new" >/dev/null 2>&1 || adb shell "date -s @$new" >/dev/null 2>&1
  sleep 1
  echo "moved the clock by $1 s -> device date: $(adb shell date | tr -d '\r')"
}

adb shell am force-stop com.hozaifa.muslim
sleep 2
adb shell am start -W -n com.hozaifa.muslim/.MainActivity --ez debug_webview true >/dev/null
sleep 10

dismiss
echo "== A: app open, before any jump" | tee shots/jump-A-before.txt
stamp | tee -a shots/jump-A-before.txt
adb exec-out screencap -p > shots/jump-A-before.png

jump 3600
sleep 5
dismiss
echo "== A: app open, clock moved one hour forward" | tee shots/jump-A-after.txt
stamp | tee -a shots/jump-A-after.txt
adb exec-out screencap -p > shots/jump-A-after.png

jump -3600
sleep 5
dismiss
echo "== B: clock moved one hour back" | tee shots/jump-B.txt
stamp | tee -a shots/jump-B.txt
adb exec-out screencap -p > shots/jump-B.png

adb shell input keyevent KEYCODE_HOME
sleep 4
jump 3600
sleep 2
adb shell am start -W -n com.hozaifa.muslim/.MainActivity >/dev/null
sleep 4
dismiss
echo "== C: app in the background, clock moved one hour forward, then reopened" | tee shots/jump-C.txt
stamp | tee -a shots/jump-C.txt
adb exec-out screencap -p > shots/jump-C.png

adb logcat -d > shots/logcat.txt || true
echo "=== countdown log:"
grep -a "\[muslim\] countdown=" shots/logcat.txt | tail -20
ls -l shots
exit 0
