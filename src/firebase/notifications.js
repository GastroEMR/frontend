import { registerForPushNotifications } from "./registerMessaging";

export async function enableNotifications() {
    if (!("Notification" in window)) {
        throw new Error("This browser does not support notifications.");
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
        console.log("Notification permission was not granted.");
        return null;
    }

    return new Promise((resolve, reject) => {
        registerForPushNotifications((fid) => {
            resolve(fid);
        }).catch(reject);
    });
}