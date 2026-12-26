# Rogue Home

An Android home screen for a car display, meant for an Android "AI box" plugged into a car that has CarPlay or Android Auto. It also runs on a phone.

It looks like highway signs because those are designed to be read in a glance.

- **The big sign** is where you're probably going: the trip you're in the middle of, then a calendar event with an address in the next two hours, then what you usually do at this time and day. Tap it to start directions.
- **Small signs** are your other saved places.
- **Say where** takes a spoken destination or the name of a saved place.
- **Music** shows and controls whatever is playing.
- **While moving**, the app drawer, settings and pinned video apps are locked, and a drawer left open closes itself after 30 seconds. This needs location access and a GPS signal, and only covers this home screen, not apps that are already open.
- **After sunset** it goes dark.

The app has no internet permission. Your places and trips stay on the device, except that the destination you tap is handed to Maps or Waze. Voice uses whatever speech app the device has.

## Install

1. Copy the APK to the device and open it, allowing the install when asked.
2. Open Rogue Home, tap **Set up Home** and fill in your places.
3. Under **Access**, allow what you want. Everything is optional.
4. Press and hold apps in **Apps** to pin up to three.

If Android greys out "What's playing" (Android 13 and up does this for apps installed from a file), open the device's Settings > Apps > Rogue Home > three-dot menu > **Allow restricted settings**, then try again.

If a car box hides that setting completely:

    adb shell cmd notification allow_listener dev.roguehome/dev.roguehome.MediaAccess

To go back to the old home screen, pick it in the device's Settings > Apps > Default apps > Home app, or uninstall Rogue Home.

## Build

Needs JDK 17 or newer and the Android SDK (platform 34).

    ./gradlew assembleDebug testDebugUnitTest

The APK lands in `app/build/outputs/apk/debug/`. Tests save pictures of each screen in `app/build/screens/`.

Font: Overpass, SIL Open Font License (`OVERPASS-LICENSE.txt`).
