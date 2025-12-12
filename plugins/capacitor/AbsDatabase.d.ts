import type { Plugin } from "@capacitor/core";

export interface ServerConnectionConfig {
  id: string;
  index: number;
  name: string;
  address: string;
  version?: string;
  userId: string;
  username: string;
  token: string;
  refreshToken?: string | null;
  customHeaders?: Record<string, string> | null;
}

export interface DeviceData {
  serverConnectionConfigs: ServerConnectionConfig[];
  lastServerConnectionConfigId: string | null;
  currentLocalPlaybackSession?: unknown;
  deviceSettings?: Record<string, unknown>;
}

export interface PluginListenerHandle {
  remove: () => void;
}

export interface AbsDatabasePlugin extends Plugin {
  getDeviceData(): Promise<DeviceData>;
  setCurrentServerConnectionConfig(
    config: ServerConnectionConfig,
  ): Promise<ServerConnectionConfig>;
  getRefreshToken(options: {
    serverConnectionConfigId: string;
  }): Promise<{ refreshToken: string } | null>;
  clearRefreshToken(options: {
    serverConnectionConfigId: string;
  }): Promise<{ success: boolean }>;
  removeServerConnectionConfig(options: {
    serverConnectionConfigId: string;
  }): Promise<void>;
  logout(): Promise<void>;
  addListener(
    eventName: "onTokenRefresh",
    listenerFunc: (data: { accessToken: string }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "onTokenRefreshFailure",
    listenerFunc: (data: { serverConnectionConfigId: string }) => void,
  ): Promise<PluginListenerHandle>;
}

export declare const AbsDatabase: AbsDatabasePlugin;
