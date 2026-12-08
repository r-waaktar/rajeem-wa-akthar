import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAP_SERVER_URL || "https://rajeem-wa-akthar.vercel.app";

const config: CapacitorConfig = {
  appId: "com.rajeemwaakthar.app",
  appName: "رجيم وأكثر",
  webDir: "public",
  server: {
    url: serverUrl,
    cleartext: false,
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
