import { Injectable, NgZone, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { AuthService } from './auth.service';
import { Subject } from 'rxjs';
import {
  CardMovedNotification,
  CommentAddedNotification,
  CardUpdatedNotification,
  CardAssigneeChangedNotification,
  ColumnNotification,
  MemberNotification,
  ToastMessage
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class SignalRService {
  private hubConnection!: signalR.HubConnection;
  /** Множество ID досок, к которым нужно присоединиться (и переприсоединиться после переподключения) */
  private joinedBoards = new Set<number>();

  // Subject'ы для уведомлений (работают надёжнее сигналов с SignalR)
  readonly onCardMoved = new Subject<CardMovedNotification>();
  readonly onCommentAdded = new Subject<CommentAddedNotification>();
  readonly onCardUpdated = new Subject<CardUpdatedNotification>();
  readonly onCardAssigneeChanged = new Subject<CardAssigneeChangedNotification>();
  readonly onColumnChanged = new Subject<ColumnNotification>();
  readonly onMemberChanged = new Subject<MemberNotification>();

  // Сигналы-счётчики для effect() (обновляются внутри NgZone)
  readonly cardMovedCount = signal(0);
  readonly commentAddedCount = signal(0);
  readonly cardUpdatedCount = signal(0);
  readonly cardAssigneeChangedCount = signal(0);
  readonly columnChangedCount = signal(0);
  readonly memberChangedCount = signal(0);
  readonly isConnected = signal(false);

  // Данные последнего уведомления
  readonly lastCardMoved = signal<CardMovedNotification | null>(null);
  readonly lastCommentAdded = signal<CommentAddedNotification | null>(null);
  readonly lastCardUpdated = signal<CardUpdatedNotification | null>(null);
  readonly lastCardAssigneeChanged = signal<CardAssigneeChangedNotification | null>(null);
  readonly lastColumnChanged = signal<ColumnNotification | null>(null);
  readonly lastMemberChanged = signal<MemberNotification | null>(null);

  // Тосты для отображения пользователю
  readonly toasts = signal<ToastMessage[]>([]);
  private toastIdCounter = 0;

  constructor(
    private authService: AuthService,
    private ngZone: NgZone
  ) {}

  startConnection(): void {
    const token = this.authService.getToken();
    if (!token) {
      console.warn('[SignalR] No token available, skipping connection');
      return;
    }

    // Если подключение уже есть и активно или в процессе - не создаём новое
    if (this.hubConnection) {
      const state = this.hubConnection.state;
      console.log('[SignalR] startConnection called, current state:', state);
      if (state === signalR.HubConnectionState.Connected ||
          state === signalR.HubConnectionState.Connecting ||
          state === signalR.HubConnectionState.Reconnecting) {
        return;
      }
    }

    console.log('[SignalR] Creating new connection...');
    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl('/hubs/board', {
        accessTokenFactory: () => token
      })
      .withAutomaticReconnect()
      .build();

    this.hubConnection.onreconnecting(() => {
      console.log('[SignalR] Reconnecting...');
      this.ngZone.run(() => this.isConnected.set(false));
    });

    // При переподключении автоматически присоединяемся ко всем доскам, в которых был пользователь
    this.hubConnection.onreconnected(() => {
      console.log('[SignalR] Reconnected, rejoining boards:', [...this.joinedBoards]);
      this.ngZone.run(() => {
        this.isConnected.set(true);
        this.rejoinAllBoards();
      });
    });

    this.hubConnection.onclose(() => {
      console.log('[SignalR] Connection closed');
      this.ngZone.run(() => this.isConnected.set(false));
    });

    this.registerHandlers();

    this.hubConnection.start()
      .then(() => {
        console.log('[SignalR] Connection established successfully');
        this.ngZone.run(() => this.isConnected.set(true));
      })
      .catch(err => console.error('[SignalR] Connection error:', err));
  }

  /** Переприсоединиться ко всем доскам после переподключения */
  private async rejoinAllBoards(): Promise<void> {
    if (this.hubConnection?.state !== signalR.HubConnectionState.Connected) return;
    for (const boardId of this.joinedBoards) {
      try {
        await this.hubConnection.invoke('JoinBoard', boardId);
      } catch (err) {
        console.error(`SignalR rejoin board ${boardId} error:`, err);
      }
    }
  }

  private registerHandlers(): void {
    this.hubConnection.on('CardMoved', (data: CardMovedNotification) => {
      console.log('[SignalR] CardMoved received:', data);
      this.ngZone.run(() => {
        this.lastCardMoved.set(data);
        this.cardMovedCount.update(c => c + 1);
        this.onCardMoved.next(data);
        const msg = data.userName + ' переместил карточку "' + data.cardTitle + '" в "' + data.toColumnTitle + '"';
        this.addToast(msg, 'info');
      });
    });

    this.hubConnection.on('CommentAdded', (data: CommentAddedNotification) => {
      console.log('[SignalR] CommentAdded received:', data);
      this.ngZone.run(() => {
        this.lastCommentAdded.set(data);
        this.commentAddedCount.update(c => c + 1);
        this.onCommentAdded.next(data);
        const msg = data.userName + ' добавил комментарий к "' + data.cardTitle + '"';
        this.addToast(msg, 'info');
      });
    });

    this.hubConnection.on('CardUpdated', (data: CardUpdatedNotification) => {
      console.log('[SignalR] CardUpdated received:', data);
      this.ngZone.run(() => {
        this.lastCardUpdated.set(data);
        this.cardUpdatedCount.update(c => c + 1);
        this.onCardUpdated.next(data);
        const actionMap: Record<string, string> = {
          created: 'создал',
          updated: 'обновил',
          deleted: 'удалил'
        };
        const actionText = actionMap[data.action] || data.action;
        const msg = data.userName + ' ' + actionText + ' карточку "' + data.cardTitle + '"';
        this.addToast(msg, 'info');
      });
    });

    this.hubConnection.on('CardAssigneeChanged', (data: CardAssigneeChangedNotification) => {
      console.log('[SignalR] CardAssigneeChanged received:', data);
      this.ngZone.run(() => {
        this.lastCardAssigneeChanged.set(data);
        this.cardAssigneeChangedCount.update(c => c + 1);
        this.onCardAssigneeChanged.next(data);
        const newName = data.newAssigneeName || 'не назначен';
        const msg = data.userName + ' изменил исполнителя карточки "' + data.cardTitle + '" на "' + newName + '"';
        this.addToast(msg, 'info');
      });
    });

    this.hubConnection.on('ColumnChanged', (data: ColumnNotification) => {
      console.log('[SignalR] ColumnChanged received:', data);
      this.ngZone.run(() => {
        this.lastColumnChanged.set(data);
        this.columnChangedCount.update(c => c + 1);
        this.onColumnChanged.next(data);
        const actionMap: Record<string, string> = {
          created: 'создал колонку',
          updated: 'обновил колонку',
          deleted: 'удалил колонку',
          reordered: 'изменил порядок колонок'
        };
        const actionText = actionMap[data.action] || data.action;
        const titlePart = data.columnTitle ? ' "' + data.columnTitle + '"' : '';
        const msg = data.userName + ' ' + actionText + titlePart;
        this.addToast(msg, 'warning');
      });
    });

    this.hubConnection.on('MemberChanged', (data: MemberNotification) => {
      console.log('[SignalR] MemberChanged received:', data);
      this.ngZone.run(() => {
        this.lastMemberChanged.set(data);
        this.memberChangedCount.update(c => c + 1);
        this.onMemberChanged.next(data);
        if (data.action === 'added') {
          const msg = data.userName + ' добавил участника ' + data.memberName;
          this.addToast(msg, 'success');
        } else {
          const msg = data.userName + ' удалил участника ' + data.memberName;
          this.addToast(msg, 'warning');
        }
      });
    });
  }

  private addToast(text: string, type: 'info' | 'success' | 'warning'): void {
    const id = ++this.toastIdCounter;
    this.toasts.update(t => [...t, { id, text, type, timestamp: new Date() }]);
    setTimeout(() => {
      this.toasts.update(t => t.filter(toast => toast.id !== id));
    }, 5000);
  }

  async joinBoard(boardId: number): Promise<void> {
    console.log(`[SignalR] joinBoard(${boardId}) called, current state:`, this.hubConnection?.state);

    // Запоминаем доску для автоматического переприсоединения
    this.joinedBoards.add(boardId);

    // Если соединение не создано — создаём и запускаем
    if (!this.hubConnection) {
      console.log('[SignalR] No connection, creating new one...');
      this.startConnection();
      // Ждём, пока соединение установится
      try {
        await this.waitForConnection();
        console.log('[SignalR] Connection ready after wait');
      } catch (err) {
        console.error('[SignalR] Connection error:', err);
        return;
      }
    }

    const state = this.hubConnection.state;

    // Если соединение в процессе установки — ждём
    if (state === signalR.HubConnectionState.Connecting ||
        state === signalR.HubConnectionState.Reconnecting) {
      console.log(`[SignalR] Connection in state ${state}, waiting...`);
      try {
        await this.waitForConnection();
        console.log('[SignalR] Connection ready after wait');
      } catch (err) {
        console.error('[SignalR] Connection error:', err);
        return;
      }
    }

    // Если соединение отключено — пробуем перезапустить
    if (this.hubConnection.state === signalR.HubConnectionState.Disconnected) {
      console.log('[SignalR] Connection disconnected, restarting...');
      try {
        await this.hubConnection.start();
        this.ngZone.run(() => this.isConnected.set(true));
        console.log('[SignalR] Connection restarted successfully');
      } catch (err) {
        console.error('[SignalR] Connection restart error:', err);
        return;
      }
    }

    // Теперь соединение точно установлено — присоединяемся к группе
    if (this.hubConnection.state === signalR.HubConnectionState.Connected) {
      console.log(`[SignalR] Invoking JoinBoard(${boardId})...`);
      try {
        await this.hubConnection.invoke('JoinBoard', boardId);
        console.log(`[SignalR] Successfully joined board ${boardId}`);
      } catch (err) {
        console.error(`[SignalR] Join board ${boardId} error:`, err);
      }
    } else {
      console.warn(`[SignalR] Cannot join board ${boardId}, connection state:`, this.hubConnection.state);
    }
  }

  /** Ожидает, пока соединение перейдёт в состояние Connected */
  private waitForConnection(): Promise<void> {
    return new Promise((resolve, reject) => {
      // Проверяем текущее состояние
      if (!this.hubConnection) {
        reject(new Error('Hub connection is not initialized'));
        return;
      }

      const state = this.hubConnection.state;
      if (state === signalR.HubConnectionState.Connected) {
        resolve();
        return;
      }
      if (state === signalR.HubConnectionState.Disconnected) {
        reject(new Error('Connection is disconnected'));
        return;
      }

      // Если состояние Connecting или Reconnecting — опрашиваем состояние с интервалом
      // (SignalR не предоставляет событий для подписки через hubConnection.on)
      const checkInterval = setInterval(() => {
        if (!this.hubConnection) {
          clearInterval(checkInterval);
          reject(new Error('Hub connection destroyed'));
          return;
        }
        const currentState = this.hubConnection.state;
        if (currentState === signalR.HubConnectionState.Connected) {
          clearInterval(checkInterval);
          resolve();
        } else if (currentState === signalR.HubConnectionState.Disconnected) {
          clearInterval(checkInterval);
          reject(new Error('Connection disconnected while waiting'));
        }
      }, 100);

      // Таймаут безопасности — 30 секунд
      setTimeout(() => {
        clearInterval(checkInterval);
        reject(new Error('Connection timeout'));
      }, 30000);
    });
  }

  async leaveBoard(boardId: number): Promise<void> {
    this.joinedBoards.delete(boardId);
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      try {
        await this.hubConnection.invoke('LeaveBoard', boardId);
      } catch (err) {
        console.error(`SignalR leave board ${boardId} error:`, err);
      }
    }
  }

  stopConnection(): void {
    this.hubConnection?.stop();
    this.ngZone.run(() => this.isConnected.set(false));
  }
}