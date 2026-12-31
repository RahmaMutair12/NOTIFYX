# NOTIFYX Android companion

This Android companion captures notifications only after the device owner explicitly grants Android's Notification Listener access.

## Features
- Firebase Authentication: sign in or create an account using the same credentials as the NOTIFYX web dashboard.
- User-controlled notification access through Android Settings.
- Stores up to 100 recent notification previews locally.
- Optional cloud sync: disabled by default and enabled only after the user checks the consent box in the app.
- Sends notification app label, title, preview text and device timestamp to that signed-in user's Firestore notifications collection.
- The web dashboard listens to the same account collection and updates in real time.
- Local history can be deleted; cloud records can be deleted from the web dashboard.

## Important limits
- This is an Android source project; an APK must be built and installed before use.
- Android exposes only notification content actually included by the source app. If an app hides previews, NOTIFYX cannot recover them.
- This is not direct access to SMS databases, bank systems, or Vodafone Cash/Orange/Etisalat transaction APIs. It can only relay visible notifications after user consent.
- Notification access may expose private information. Install only on a device you own or are authorized to manage, and enable cloud sync only with the device owner's informed consent.

## Build
Open the `android/` directory in Android Studio, or use the GitHub Actions workflow **Build NOTIFYX Android APK**. The generated debug APK is published as a workflow artifact.

## Firestore security
The root `firestore.rules` file restricts each signed-in user to their own profile and notification documents. Publish these rules in Firebase Console → Firestore Database → Rules before enabling cloud sync. Do not use open/public Firestore rules.
