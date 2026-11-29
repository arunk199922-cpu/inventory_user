
import * as Updates from "expo-updates";

export const checkForOTAUpdate = async () => {
  try {
    if (__DEV__ || !Updates.isEnabled) {
      return;
    }

    const update = await Updates.checkForUpdateAsync();

    if (update.isAvailable) {
      const result = await Updates.fetchUpdateAsync();

      if (result.isNew) {
        console.log("OTA update downloaded successfully.");
        console.log("It will apply on the next app restart.");
      }
    }
  } catch (error) {
    console.log("OTA update check failed:", error);
  }
};
