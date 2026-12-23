# firebase

Browser push (FCM) setup. Plain JS with a type shim.

## Interface

- [config.js:messaging] Firebase Messaging instance; [config.js:default] the Firebase app.
- [notifications.js:enableNotifications] `() => Promise<string|null>` resolves Firebase Installation ID, or null if permission not granted; typed in [notifications.d.ts].
- [registerMessaging.js:registerForPushNotifications] `(onFidReceived) => Promise` registers with the VAPID key.

## Invariants

- `enableNotifications` throws if `Notification` is unsupported; returns null unless permission is "granted" [notifications.js:enableNotifications].
- Config read from `VITE_FIREBASE_*` env vars; VAPID from `VITE_FIREBASE_VAPID_KEY` [config.js, registerMessaging.js].
- Importing `config.js` calls `getMessaging`, which throws in browsers without push support, so consumers load it lazily [config.js:messaging; hooks/use-push-registration.ts:registerPush].

## Side Effects

- `initializeApp` / `getMessaging` at import [config.js].
- Permission prompt `Notification.requestPermission()` [notifications.js].
- `onRegistered` listener and FCM `register` call [registerMessaging.js].
- `console.log` on denied permission [notifications.js].

## Tests

None in this directory (`npm test` for the repo).
