import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { telemetryApi, type TelemetryPayload } from '../api/telemetry';

const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';
const BATCH_INTERVAL_MS = 30_000;
const BATCH_SIZE_THRESHOLD = 10;

interface QueuedEvent {
  event: string;
  properties?: Record<string, unknown>;
  timestamp: string;
}

class Telemetry {
  private queue: QueuedEvent[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private userId: string | null = null;

  identify(userId: string) {
    this.userId = userId;
    this.startTimer();
  }

  reset() {
    this.flush();
    this.userId = null;
    this.stopTimer();
  }

  track(event: string, properties?: Record<string, unknown>) {
    if (__DEV__) return;
    if (!this.userId) return;

    this.queue.push({
      event,
      properties,
      timestamp: new Date().toISOString(),
    });

    if (this.queue.length >= BATCH_SIZE_THRESHOLD) {
      this.flush();
    }
  }

  flush() {
    if (this.queue.length === 0) return;

    const events = [...this.queue];
    this.queue = [];

    const payload: TelemetryPayload = {
      events,
      // ios / android (not a generic "mobile"): the backend's update gate and
      // its broadcast need the real platform to compare store versions.
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      app_version: APP_VERSION,
    };

    telemetryApi.sendBatch(payload).catch(() => {
      // Silent failure — never block UI
    });
  }

  private startTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => this.flush(), BATCH_INTERVAL_MS);
  }

  private stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const telemetry = new Telemetry();
