import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.audiobookshelf.app',
  appName: 'Audiobookshelf',
  webDir: 'dist/client',
  plugins: {
    SystemBars: {
      insetsHandling: "css"
    }
  }
};

export default config;
