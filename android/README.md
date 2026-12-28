# NOTIFYX Android companion — MVP

This Android companion uses Android's user-controlled Notification Listener permission.

## Current capabilities
- Requests the user to enable notification access in Android Settings.
- Captures notification title/text posted by other apps after the user enables access.
- Stores up to 100 recent notifications locally on this device.
- Shows the saved list and provides a delete-history button.
- Does not upload notification content to any server.

## Important limitations
- This is an Android source project, not an installed APK.
- Android only exposes content that an app actually places in its notifications. It does not provide unrestricted access to SMS databases, banking apps, or transaction histories.
- Some apps hide message previews; those previews cannot be recovered by this app.
- Website synchronization is intentionally not enabled. It requires a secured backend, user authentication, transport security, retention controls, and an explicit pairing flow. Never put a permanent server secret in the Android app or GitHub Pages JavaScript.

## Build
Open the `android/` directory in Android Studio and build the `app` debug variant, or use the repository GitHub Actions workflow to build an APK artifact.

## Privacy
Only install this app on a device you own or are authorized to manage. Notification access can expose private message previews. The user must grant it knowingly and can revoke it at any time in Android Settings.
