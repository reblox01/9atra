import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerForPushNotificationsAsync() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("9atra-alerts", {
      name: "Alertes Don de Sang",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#b3122e",
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") {
    return null;
  }

  if (!Device.isDevice) {
    return null;
  }

  try {
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    const tokenData = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    return tokenData.data;
  } catch {
    return null;
  }
}

export async function notifyLocally(alert) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `9atra · Besoin urgent ${alert.bloodType}`,
        body: `${alert.hospital} (${alert.city}) — ${alert.remaining} unité${alert.remaining > 1 ? "s" : ""} recherchée${alert.remaining > 1 ? "s" : ""}.`,
        data: { appealId: alert.appealId, donorId: alert.donorId },
        sound: "default",
      },
      trigger: null,
    });
  } catch {
    // Ignore if notifications are unavailable in simulator/web
  }
}
