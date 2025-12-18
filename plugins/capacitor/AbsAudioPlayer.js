import { registerPlugin, WebPlugin } from "@capacitor/core";
import { AbsLogger } from "./AbsLogger";
import { nanoid } from "nanoid";
import { PlayerState } from "../constants.js";

// Removed axios and vuexStore dependencies - using fetch API instead

class AbsAudioPlayerWeb extends WebPlugin {
  constructor() {
    super();

    this.player = null;
    this.playWhenReady = false;
    this.playableMimeTypes = {};
    this.playbackSession = null;
    this.playbackRate = 1;
    this.audioTracks = [];
    this.startTime = 0;
    this.trackStartTime = 0;
    this.isLoadingTrack = false; // Track when we're loading a new track
  }

  // Use startTime to find current track index
  get currentTrackIndex() {
    return Math.max(
      0,
      this.audioTracks.findIndex(
        (t) =>
          Math.floor(t.startOffset) <= this.startTime &&
          Math.floor(t.startOffset + t.duration) > this.startTime
      )
    );
  }
  get currentTrack() {
    return this.audioTracks[this.currentTrackIndex];
  }
  get playerCurrentTime() {
    return this.player ? this.player.currentTime : 0;
  }
  get currentTrackStartOffset() {
    return this.currentTrack ? this.currentTrack.startOffset : 0;
  }
  get overallCurrentTime() {
    return this.currentTrackStartOffset + this.playerCurrentTime;
  }
  get totalDuration() {
    var total = 0;
    this.audioTracks.forEach((at) => (total += at.duration));
    return total;
  }
  get playerPlaying() {
    return this.player && !this.player.paused;
  }

  getDeviceId() {
    let deviceId = localStorage.getItem("absDeviceId");
    if (!deviceId) {
      deviceId = nanoid();
      localStorage.setItem("absDeviceId", deviceId);
    }
    return deviceId;
  }

  // PluginMethod
  async prepareLibraryItem({
    libraryItemId,
    episodeId,
    playWhenReady,
    startTime,
    playbackRate,
  }) {
    console.log("[AbsAudioPlayer] Prepare library item", libraryItemId);

    if (!Number.isNaN(playbackRate) && playbackRate)
      this.playbackRate = playbackRate;

    if (libraryItemId.startsWith("local_")) {
      // Fetch Local - local not implemented on web
    } else {
      const route = !episodeId
        ? `/api/items/${libraryItemId}/play`
        : `/api/items/${libraryItemId}/play/${episodeId}`;
      const deviceInfo = {
        deviceId: this.getDeviceId(),
      };
      const reqBody = {
        deviceInfo,
        mediaPlayer: "html5-mobile",
        forceDirectPlay: true,
      };

      // Get auth token from Zustand store's localStorage (fallback to absToken for compatibility)
      const getToken = () => {
        try {
          const sessionData = localStorage.getItem("absolve-session");
          if (sessionData) {
            const parsed = JSON.parse(sessionData);
            if (parsed?.state?.token) {
              return parsed.state.token;
            }
          }
        } catch (e) {
          console.warn("[AbsAudioPlayer] Failed to parse session data:", e);
        }
        // Fallback to legacy absToken key
        return localStorage.getItem("absToken") || "";
      };
      const token = getToken();

      const response = await fetch(route, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(reqBody),
      });

      if (!response.ok) {
        throw new Error(
          `Failed to create playback session: ${response.status}`
        );
      }

      const playbackSession = await response.json();
      if (playbackSession) {
        if (startTime !== undefined && startTime !== null)
          playbackSession.currentTime = startTime;
        this.setAudioPlayer(playbackSession, playWhenReady);
      }
    }
    return false;
  }

  // PluginMethod
  async playPause() {
    if (!this.player) return;
    if (this.player.ended) {
      this.startTime = 0;
      this.playWhenReady = true;
      this.loadCurrentTrack();
      return;
    }

    // For testing onLog events in web while on the logs page
    AbsLogger.info({ tag: "AbsAudioPlayer", message: "playPause" });

    // If we're loading a track, just update playWhenReady and let the load handler play
    if (this.isLoadingTrack) {
      this.playWhenReady = this.player.paused;
      return {
        playing: this.playWhenReady,
      };
    }

    // Only call play/pause if not loading to avoid AbortError
    try {
      if (this.player.paused) {
        await this.player.play();
      } else {
        this.player.pause();
      }
    } catch (error) {
      // Ignore AbortError - it happens when play() is interrupted by load()
      if (error.name !== "AbortError") {
        console.error("[AbsAudioPlayer] playPause error:", error);
      }
    }
    return {
      playing: !this.player.paused,
    };
  }

  // PluginMethod
  async playPlayer() {
    if (!this.player) return;
    // If loading, just set playWhenReady
    if (this.isLoadingTrack) {
      this.playWhenReady = true;
      return;
    }
    try {
      await this.player.play();
    } catch (error) {
      // Ignore AbortError - it happens when play() is interrupted by load()
      if (error.name !== "AbortError") {
        console.error("[AbsAudioPlayer] playPlayer error:", error);
      }
    }
  }

  // PluginMethod
  pausePlayer() {
    if (!this.player) return;
    // If loading, just set playWhenReady
    if (this.isLoadingTrack) {
      this.playWhenReady = false;
      return;
    }
    this.player.pause();
  }

  // PluginMethod
  async closePlayback() {
    this.playbackSession = null;
    this.audioTracks = [];
    this.playWhenReady = false;
    if (this.player) {
      this.player.remove();
      this.player = null;
    }
    this.notifyListeners("onClosePlayback");
  }

  // PluginMethod
  seek({ value }) {
    const newTime = value;

    // Check if we're staying within the same track
    const newTrackIndex = this.audioTracks.findIndex(
      (t) =>
        Math.floor(t.startOffset) <= newTime &&
        Math.floor(t.startOffset + t.duration) > newTime
    );

    // If staying in same track, just seek without reloading
    if (
      newTrackIndex === this.currentTrackIndex &&
      this.player &&
      this.currentTrack
    ) {
      const trackRelativeTime = newTime - (this.currentTrack.startOffset || 0);
      this.player.currentTime = Math.max(
        0,
        Math.min(trackRelativeTime, this.currentTrack.duration)
      );
      this.startTime = newTime;
      return;
    }

    // Otherwise, reload track (crossing track boundary or initial load)
    this.startTime = newTime;
    this.playWhenReady = this.playerPlaying;
    this.loadCurrentTrack();
  }

  // PluginMethod
  seekForward({ value }) {
    const newTime = Math.min(
      this.overallCurrentTime + value,
      this.totalDuration
    );

    // Check if we're staying within the same track
    const newTrackIndex = this.audioTracks.findIndex(
      (t) =>
        Math.floor(t.startOffset) <= newTime &&
        Math.floor(t.startOffset + t.duration) > newTime
    );

    // If staying in same track, just seek without reloading
    if (
      newTrackIndex === this.currentTrackIndex &&
      this.player &&
      this.currentTrack
    ) {
      const trackRelativeTime = newTime - (this.currentTrack.startOffset || 0);
      this.player.currentTime = Math.max(
        0,
        Math.min(trackRelativeTime, this.currentTrack.duration)
      );
      this.startTime = newTime;
      return;
    }

    // Otherwise, reload track (crossing track boundary)
    this.startTime = newTime;
    this.playWhenReady = this.playerPlaying;
    this.loadCurrentTrack();
  }

  // PluginMethod
  seekBackward({ value }) {
    const newTime = Math.max(0, this.overallCurrentTime - value);

    // Check if we're staying within the same track
    const newTrackIndex = this.audioTracks.findIndex(
      (t) =>
        Math.floor(t.startOffset) <= newTime &&
        Math.floor(t.startOffset + t.duration) > newTime
    );

    // If staying in same track, just seek without reloading
    if (
      newTrackIndex === this.currentTrackIndex &&
      this.player &&
      this.currentTrack
    ) {
      const trackRelativeTime = newTime - (this.currentTrack.startOffset || 0);
      this.player.currentTime = Math.max(
        0,
        Math.min(trackRelativeTime, this.currentTrack.duration)
      );
      this.startTime = newTime;
      return;
    }

    // Otherwise, reload track (crossing track boundary)
    this.startTime = newTime;
    this.playWhenReady = this.playerPlaying;
    this.loadCurrentTrack();
  }

  // PluginMethod
  setPlaybackSpeed({ value }) {
    this.playbackRate = value;
    if (this.player) this.player.playbackRate = value;
  }

  // PluginMethod
  setChapterTrack({ enabled }) {
    this.useChapterTrack = enabled;
  }

  // PluginMethod
  async getCurrentTime() {
    return {
      value: this.overallCurrentTime,
      bufferedTime: 0,
    };
  }

  // PluginMethod
  async getIsCastAvailable() {
    return false;
  }

  initializePlayer() {
    if (document.getElementById("audio-player")) {
      document.getElementById("audio-player").remove();
    }
    var audioEl = document.createElement("audio");
    audioEl.id = "audio-player";
    audioEl.style.display = "none";
    document.body.appendChild(audioEl);
    this.player = audioEl;

    this.player.addEventListener("play", this.evtPlay.bind(this));
    this.player.addEventListener("pause", this.evtPause.bind(this));
    this.player.addEventListener("progress", this.evtProgress.bind(this));
    this.player.addEventListener("ended", this.evtEnded.bind(this));
    this.player.addEventListener("error", this.evtError.bind(this));
    this.player.addEventListener(
      "loadedmetadata",
      this.evtLoadedMetadata.bind(this)
    );
    this.player.addEventListener("timeupdate", this.evtTimeupdate.bind(this));

    var mimeTypes = [
      "audio/flac",
      "audio/mpeg",
      "audio/mp4",
      "audio/ogg",
      "audio/aac",
    ];
    mimeTypes.forEach((mt) => {
      this.playableMimeTypes[mt] = this.player.canPlayType(mt);
    });
    console.log(`[LocalPlayer] Supported mime types`, this.playableMimeTypes);
  }

  evtPlay() {
    this.notifyListeners("onPlayingUpdate", { value: true });
  }
  evtPause() {
    this.notifyListeners("onPlayingUpdate", { value: false });
  }
  evtProgress() {
    // var lastBufferTime = this.getLastBufferedTime()
  }
  evtEnded() {
    if (this.currentTrackIndex < this.audioTracks.length - 1) {
      // Has next track
      console.log(
        `[AbsAudioPlayer] Track ended - loading next track ${
          this.currentTrackIndex + 1
        }`
      );
      var nextTrack = this.audioTracks[this.currentTrackIndex + 1];
      this.playWhenReady = true;
      this.startTime = Math.floor(nextTrack.startOffset);
      this.loadCurrentTrack();
    } else {
      console.log(`[LocalPlayer] Ended`);
      this.sendPlaybackMetadata(PlayerState.ENDED);
    }
  }
  evtError(error) {
    console.error("Player error", error);
    // Reset loading flag on error so play/pause can work again
    this.isLoadingTrack = false;
  }
  evtLoadedMetadata(data) {
    console.log(`[AbsAudioPlayer] Loaded metadata`, data);
    if (!this.player) {
      console.error("[AbsAudioPlayer] evtLoadedMetadata player not set");
      return;
    }
    this.player.currentTime = this.trackStartTime;

    this.sendPlaybackMetadata(PlayerState.READY);
    this.isLoadingTrack = false; // Mark loading as complete

    if (this.playWhenReady) {
      // Use play().catch() to handle potential AbortError gracefully
      this.player.play().catch((error) => {
        // Ignore AbortError - it can happen if another operation interrupts
        if (error.name !== "AbortError") {
          console.error("[AbsAudioPlayer] Error playing after load:", error);
        }
      });
    }
  }
  evtTimeupdate() {}

  sendPlaybackMetadata(playerState) {
    this.notifyListeners("onMetadata", {
      duration: this.totalDuration,
      currentTime: this.overallCurrentTime,
      playerState,
    });
  }

  loadCurrentTrack() {
    if (!this.currentTrack) return;
    // When direct play track is loaded current time needs to be set
    this.trackStartTime = Math.max(
      0,
      this.startTime - (this.currentTrack.startOffset || 0)
    );

    // Use window.location for server host (relative URLs work with proxy)
    const serverHost = window.location.origin;

    let sessionTrackUrl = null;
    if (this.currentTrack.contentUrl?.startsWith("/hls")) {
      sessionTrackUrl = this.currentTrack.contentUrl;
    } else {
      sessionTrackUrl = `/public/session/${this.playbackSession.id}/track/${
        this.currentTrack.index || 1
      }`;
    }

    // Mark as loading to prevent play/pause operations during load
    this.isLoadingTrack = true;

    this.player.src = `${serverHost}${sessionTrackUrl}`;
    console.log(`[AbsAudioPlayer] Loading track src ${this.player.src}`);
    this.player.load();
    this.player.playbackRate = this.playbackRate;
  }

  setAudioPlayer(playbackSession, playWhenReady = false) {
    if (!this.player) {
      this.initializePlayer();
    }

    // Notify client playback session set
    this.notifyListeners("onPlaybackSession", playbackSession);

    this.playbackSession = playbackSession;
    this.playWhenReady = playWhenReady;
    this.audioTracks = playbackSession.audioTracks || [];
    this.startTime = playbackSession.currentTime;

    this.loadCurrentTrack();
  }
}

const AbsAudioPlayer = registerPlugin("AbsAudioPlayer", {
  web: () => new AbsAudioPlayerWeb(),
  // Android implementation is registered in MainActivity.kt
  // iOS implementation would be registered in MyViewController.swift if needed
});

export { AbsAudioPlayer };
