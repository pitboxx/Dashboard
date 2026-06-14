import { Component, Input, OnInit, Output, EventEmitter, signal, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { BoardService } from '../../services/board.service';
import { ActivityLogResponse } from '../../models/models';

@Component({
  selector: 'app-activity-log',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="activity-panel">
      <div class="panel-header">
        <h3>Активность</h3>
        <button class="btn-close" (click)="close.emit()">✕</button>
      </div>
      <div class="activity-list">
        @for (log of logs(); track log.id) {
          <div class="activity-item">
            <div class="activity-avatar">{{ getInitials(log.userName) }}</div>
            <div class="activity-content">
              <p>{{ log.action }}</p>
              <span class="activity-time">{{ log.createdAt | date:'dd.MM.yyyy HH:mm' }}</span>
            </div>
          </div>
        } @empty {
          <p class="no-activity">Пока нет активности</p>
        }
      </div>
    </div>
  `,
  styles: [`
    .activity-panel {
      background: white;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.1);
      max-height: 500px;
      display: flex;
      flex-direction: column;
    }
    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.25rem;
      border-bottom: 1px solid #eee;
    }
    .panel-header h3 {
      margin: 0;
      font-size: 1rem;
      color: #1a1a2e;
    }
    .btn-close {
      background: none;
      border: none;
      font-size: 1.1rem;
      cursor: pointer;
      color: #666;
    }
    .activity-list {
      padding: 0.75rem;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .activity-item {
      display: flex;
      gap: 0.75rem;
      padding: 0.5rem;
      border-radius: 8px;
      transition: background 0.2s;
    }
    .activity-item:hover {
      background: #f8f9fa;
    }
    .activity-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: linear-gradient(135deg, #667eea, #764ba2);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.7rem;
      font-weight: 700;
      flex-shrink: 0;
    }
    .activity-content p {
      margin: 0;
      font-size: 0.85rem;
      color: #333;
    }
    .activity-time {
      font-size: 0.75rem;
      color: #aaa;
    }
    .no-activity {
      text-align: center;
      color: #aaa;
      padding: 2rem;
    }
  `]
})
export class ActivityLogComponent implements OnInit {
  @Input({ required: true }) boardId!: number;
  @Output() close = new EventEmitter<void>();

  private boardService = inject(BoardService);
  logs = signal<ActivityLogResponse[]>([]);

  ngOnInit(): void {
    this.boardService.getActivityLogs(this.boardId).subscribe({
      next: (logs) => this.logs.set(logs)
    });
  }

  getInitials(name: string): string {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
}