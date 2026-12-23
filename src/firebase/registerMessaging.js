import {
    register,
    onRegistered,
} from "firebase/messaging";

import { messaging } from "./config";

export function registerForPushNotifications(onFidReceived) {
    onRegistered(messaging, (fid) => {
        // console.log("Firebase Installation ID:", fid);

        if (onFidReceived) {
            onFidReceived(fid);
        }
    });

    return register(messaging, {
        vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    });
}