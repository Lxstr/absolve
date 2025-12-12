import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.absplayer.app',
  appName: 'ABS Player',
  webDir: 'dist/client',
  plugins: {
    SystemBars: {
      insetsHandling: "css"
    }
  }
};

export default config;
