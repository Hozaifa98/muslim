#!/usr/bin/env bash
# هل يعتمد عدّاد الصلاة القادمة على ساعة الجهاز أم على توقيت المدينة المختارة؟
# نغيّر توقيت الجهاز ثلاث مرات ونصوّر الشاشة الرئيسية في كل مرة.
set -x
mkdir -p shots
adb shell settings put global hide_error_dialogs 1 || true
adb install -r apk/muslim.apk
adb shell cmd connectivity airplane-mode enable || true
adb root || true
sleep 2

set_tz() {
  adb shell "setprop persist.sys.timezone $1" || true
  sleep 4
}

run_case() {
  label="$1"; tz="$2"
  set_tz "$tz"
  adb shell am force-stop com.hozaifa.muslim
  sleep 2
  adb logcat -c || true
  adb shell am start -W -n com.hozaifa.muslim/.MainActivity --ez debug_webview true >/dev/null
  sleep 10
  {
    echo "case: $label"
    echo "device timezone: $(adb shell getprop persist.sys.timezone | tr -d '\r')"
    echo "device date: $(adb shell date | tr -d '\r')"
    echo "runner date (UTC): $(date -u)"
    echo "what the page itself thinks the time is:"
    adb logcat -d | grep -a "muslim\] route=" | tail -1
  } | tee "shots/tz-$label.txt"
  adb exec-out screencap -p > "shots/tz-$label.png"
}

run_case cairo Africa/Cairo
run_case utc UTC
run_case newyork America/New_York

adb logcat -d > shots/logcat.txt || true
ls -l shots
exit 0
