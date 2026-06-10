import { Injectable, inject, signal } from '@angular/core';
import { Client } from '@stomp/stompjs';
import { environment } from '../../../environments/environment';
import { TokenStorageService } from './token-storage.service';

/** A live event pushed from the server over STOMP (mirrors the backend TaskEventPayload). */
export interface RealtimeEvent {
  type: string;
  taskId: number | null;
  taskTitle: string | null;
  workspaceId: number;
  recipientUserId: number | null;
  actorId: number | null;
  title: string | null;
  message: string | null;
}

/**
 * Maintains a single STOMP/WebSocket connection and subscribes to the current workspace topic.
 * Components read `lastEvent()` (a signal that updates on every received event) to react live.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private tokenStorage = inject(TokenStorageService);

  /** The most recently received event (null until the first arrives). */
  readonly lastEvent = signal<RealtimeEvent | null>(null);
  readonly connected = signal(false);

  private client: Client | null = null;
  private subscribedWorkspaceId: number | null = null;

  /** Connects (once) and subscribes to the given workspace's topic. Safe to call repeatedly. */
  connect(workspaceId: number): void {
    const token = this.tokenStorage.accessToken;
    if (!token) { return; }

    // Re-subscribe if the workspace changed.
    if (this.client?.connected && this.subscribedWorkspaceId !== workspaceId) {
      this.resubscribe(workspaceId);
      return;
    }
    if (this.client) { return; }

    this.client = new Client({
      brokerURL: this.buildWsUrl(),
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      onConnect: () => {
        this.connected.set(true);
        this.subscribedWorkspaceId = null;
        this.resubscribe(workspaceId);
      },
      onDisconnect: () => this.connected.set(false),
      onStompError: () => this.connected.set(false)
    });
    this.client.activate();
  }

  /**
   * Absolute ws(s):// URL of the STOMP endpoint. In dev apiUrl is absolute
   * (http://host:8080/api/v1) → swap scheme + drop /api/v1. In prod apiUrl is relative (/api/v1)
   * → use the page origin (same host nginx serves, which proxies /api/ws to the backend).
   */
  private buildWsUrl(): string {
    const api = environment.apiUrl;
    if (api.startsWith('http')) {
      return api.replace(/^http/, 'ws').replace(/\/api\/v1\/?$/, '') + '/api/ws';
    }
    const loc = window.location;
    const proto = loc.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${loc.host}/api/ws`;
  }

  private resubscribe(workspaceId: number): void {
    if (!this.client?.connected || this.subscribedWorkspaceId === workspaceId) { return; }
    this.subscribedWorkspaceId = workspaceId;
    this.client.subscribe(`/topic/workspace/${workspaceId}`, (msg) => {
      try {
        this.lastEvent.set(JSON.parse(msg.body) as RealtimeEvent);
      } catch { /* ignore malformed frame */ }
    });
  }

  disconnect(): void {
    this.client?.deactivate();
    this.client = null;
    this.subscribedWorkspaceId = null;
    this.connected.set(false);
  }
}
