import { AbsAudioPlayer } from "./AbsAudioPlayer";
// import { AbsDownloader } from "./AbsDownloader";
import { AbsFileSystem } from "./AbsFileSystem";
import { AbsDatabase } from "./AbsDatabase";
// import { AbsLogger } from "./AbsLogger";
import { Capacitor } from "@capacitor/core";

// Export platform utility for React
export const getPlatform = (): string => Capacitor.getPlatform();

// export { AbsAudioPlayer, AbsDownloader, AbsFileSystem, AbsLogger, AbsDatabase };
export { AbsDatabase }; 
export { AbsAudioPlayer };
export { AbsFileSystem };
