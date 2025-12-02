import { Plugin } from "@capacitor/core";

export interface PrepareLibraryItemOptions {
  libraryItemId: string;
  episodeId?: string;
  playWhenReady?: boolean;
  startTime?: number;
  playbackRate?: number;
}

export interface PluginListenerHandle {
  remove: () => void;
}

export interface AbsAudioPlayerPlugin extends Plugin {
  addListener(
    eventName: "onPlayingUpdate",
    listenerFunc: (data: { value: boolean }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "onPlaybackClosed",
    listenerFunc: () => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "onPlaybackFailed",
    listenerFunc: (data: { value?: string }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "onPlaybackSession",
    listenerFunc: (data: any) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "onMetadata",
    listenerFunc: (data: {
      duration: number;
      currentTime: number;
      playerState: number;
    }) => void,
  ): Promise<PluginListenerHandle>;
  prepareLibraryItem(
    options: PrepareLibraryItemOptions,
  ): Promise<{ error?: string }>;
  playPause(): Promise<{ playing: boolean } | undefined>;
  playPlayer(): void;
  pausePlayer(): void;
  closePlayback(): Promise<void>;
  seek(options: { value: number }): void;
  seekForward(options: { value: number }): void;
  seekBackward(options: { value: number }): void;
  setPlaybackSpeed(options: { value: number }): void;
  setChapterTrack(options: { enabled: boolean }): void;
  getCurrentTime(): Promise<{ value: number; bufferedTime: number }>;
  getIsCastAvailable(): Promise<boolean>;
}

export declare const AbsAudioPlayer: AbsAudioPlayerPlugin;

