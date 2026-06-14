import { Injectable, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { AuthService } from './auth.service';
import {
  CardMovedNotification,
  CommentAddedNotification,
  CardUpdatedNotification
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class SignalRService {
  private hubConnection!: signalR.HubConnection;

  // Сигналы для уведомлений
  readonly cardMoved = signal<CardMovedNotification | null>(null);
  readonly commentAdded = signal<CommentAddedNotification | null>(null);
  readonly cardUpdated = signal<CardUpdatedNotification | null>(null);
  readonly isConnected = signal(false);

  constructor(private authService: AuthService) {}

  startConnection(): void {
    const token = this.authService.getToken();
    if (!token) return;

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl('/hubs/board', {
        accessTokenFactory: () => token
      })
      .withAutomaticReconnect()
      .build();

    this.hubConnection.onreconnecting(() => this.isConnected.set(false));
    this.hubConnection.onreconnected(() => this.isConnected.set(true));

    this.hubConnection.on('CardMoved', (data: CardMovedNotification) => {
      this.cardMoved.set(data);
    });

    this.hubConnection.on('CommentAdded', (data: CommentAddedNotification) => {
      this.commentAdded.set(data);
    });

    this.hubConnection.on('CardUpdated', (data: CardUpdatedNotification) => {
      this.cardUpdated.set(data);
    });

    this.hubConnection.start()
      .then(() => this.isConnected.set(true))
      .catch(err => console.error('SignalR connection error:', err));
  }

  async joinBoard(boardId: number): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('JoinBoard', boardId);
    }
  }

  async leaveBoard(boardId: number): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('LeaveBoard', boardId);
    }
  }

  stopConnection(): void {
    this.hubConnection?.stop();
    this.isConnected.set(false);
  }
}