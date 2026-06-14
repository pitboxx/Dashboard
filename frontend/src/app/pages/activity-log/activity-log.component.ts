import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { BoardService } from '../../services/board.service';
import { ActivityLogResponse } from '../../models/models';

@Component({
  selector: 'app-activity-log-page',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="activity-page">
      <div class="page-header">
        <h1>Журнал активности</h1>
        <p class="subtitle">Все действия пользователей с карточками и колонками</p>
      </div>

      <div class="filters">
        <button
          class="btn-page-size"
          [class.active]="pageSize() === 20"
          (click)="changePageSize(20)"
        >20</button>
        <button
          class="btn-page-size"
          [class.active]="pageSize() === 50"
          (click)="changePageSize(50)"
        >50</button>
        <button
          class="btn-page-size"
          [class.active]="pageSize() === 100"
          (click)="changePageSize(100)"
        >100</button>
      </div>

      <div class="activity-table-wrapper">
        <table class="activity-table">
          <thead>
            <tr>
              <th>Время</th>
              <th>Пользователь</th>
              <th>Действие</th>
              <th>Доска</th>
            </tr>
          </thead>
          <tbody>
            @for (log of logs(); track log.id) {
              <tr>
                <td class="cell-time">{{ log.createdAt | date:'dd.MM.yyyy HH:mm:ss' }}</td>
                <td class="cell-user">
                  <span class="user-avatar">{{ getInitials(log.userName) }}</span>
                  {{ log.userName }}
                </td>
                <td class="cell-action">{{ log.action }}</td>
                <td class="cell-board">Доска #{{ log.boardId }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="no-data">Нет записей активности</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (totalPages() > 1) {
        <div class="pagination">
          <button
            class="btn-page"
            [disabled]="page() <= 1"
            (click)="goToPage(page() - 1)"
          >← Назад</button>

          <div class="page-numbers">
            @for (p of pageNumbers(); track p) {
              <button
                class="btn-page-num"
                [class.active]="p === page()"
                (click)="goToPage(p)"
              >{{ p }}</button>
            }
          </div>

          <button
            class="btn-page"
            [disabled]="page() >= totalPages()"
            (click)="goToPage(page() + 1)"
          >Вперед →</button>
        </div>
      }

      <div class="page-info">
        Страница {{ page() }} из {{ totalPages() }} (всего записей: {{ totalCount() }})
      </div>
    </div>
  `,
  styles: [`
    .activity-page {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem;
    }
    .page-header {
      margin-bottom: 1.5rem;
    }
    .page-header h1 {
      margin: 0 0 0.25rem;
      font-size: 1.5rem;
      color: #1a1a2e;
    }
    .subtitle {
      margin: 0;
      color: #888;
      font-size: 0.9rem;
    }
    .filters {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }
    .btn-page-size {
      padding: 0.35rem 0.75rem;
      border: 1px solid #ddd;
      border-radius: 6px;
      background: white;
      cursor: pointer;
      font-size: 0.8rem;
      color: #555;
      transition: all 0.2s;
    }
    .btn-page-size.active {
      background: #667eea;
      color: white;
      border-color: #667eea;
    }
    .activity-table-wrapper {
      background: white;
      border-radius: 12px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.06);
      overflow-x: auto;
    }
    .activity-table {
      width: 100%;
      border-collapse: collapse;
    }
    .activity-table th {
      text-align: left;
      padding: 0.75rem 1rem;
      font-size: 0.8rem;
      font-weight: 600;
      color: #888;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      background: #f8f9fa;
      border-bottom: 1px solid #eee;
    }
    .activity-table td {
      padding: 0.75rem 1rem;
      font-size: 0.85rem;
      color: #333;
      border-bottom: 1px solid #f0f0f0;
    }
    .activity-table tr:last-child td {
      border-bottom: none;
    }
    .activity-table tr:hover td {
      background: #f8f9fa;
    }
    .cell-time {
      white-space: nowrap;
      color: #888;
      font-size: 0.8rem;
      width: 150px;
    }
    .cell-user {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      white-space: nowrap;
      width: 180px;
    }
    .user-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: linear-gradient(135deg, #667eea, #764ba2);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.65rem;
      font-weight: 700;
      flex-shrink: 0;
    }
    .cell-action {
      min-width: 200px;
    }
    .cell-board {
      white-space: nowrap;
      color: #888;
      width: 100px;
    }
    .no-data {
      text-align: center;
      padding: 3rem !important;
      color: #aaa;
    }
    .pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      margin-top: 1.5rem;
    }
    .btn-page {
      padding: 0.5rem 1rem;
      border: 1px solid #ddd;
      border-radius: 8px;
      background: white;
      cursor: pointer;
      font-size: 0.85rem;
      color: #555;
      transition: all 0.2s;
    }
    .btn-page:hover:not(:disabled) {
      background: #f0f0f0;
    }
    .btn-page:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .page-numbers {
      display: flex;
      gap: 0.25rem;
    }
    .btn-page-num {
      width: 36px;
      height: 36px;
      border: 1px solid #ddd;
      border-radius: 8px;
      background: white;
      cursor: pointer;
      font-size: 0.85rem;
      color: #555;
      transition: all 0.2s;
    }
    .btn-page-num:hover {
      background: #f0f0f0;
    }
    .btn-page-num.active {
      background: #667eea;
      color: white;
      border-color: #667eea;
    }
    .page-info {
      text-align: center;
      margin-top: 0.75rem;
      font-size: 0.8rem;
      color: #aaa;
    }

    /* Адаптация для мобильных */
    @media (max-width: 768px) {
      .activity-page {
        padding: 1.5rem 0.75rem;
      }
      .page-header h1 {
        font-size: 1.2rem;
      }
      .activity-table th,
      .activity-table td {
        padding: 0.6rem 0.6rem;
        font-size: 0.78rem;
      }
      .cell-time {
        width: 110px;
        font-size: 0.75rem;
      }
      .cell-user {
        width: 140px;
      }
      .cell-action {
        min-width: 140px;
      }
    }

    @media (max-width: 480px) {
      .activity-page {
        padding: 1rem 0.5rem;
      }
      .page-header h1 {
        font-size: 1rem;
      }
      .subtitle {
        font-size: 0.8rem;
      }
      .filters {
        gap: 0.3rem;
      }
      .btn-page-size {
        padding: 0.25rem 0.5rem;
        font-size: 0.72rem;
      }
      .activity-table-wrapper {
        border-radius: 8px;
      }
      .activity-table th,
      .activity-table td {
        padding: 0.45rem 0.4rem;
        font-size: 0.72rem;
      }
      .cell-time {
        width: 90px;
        font-size: 0.7rem;
      }
      .cell-user {
        width: 110px;
        gap: 0.3rem;
      }
      .user-avatar {
        width: 22px;
        height: 22px;
        font-size: 0.55rem;
      }
      .cell-action {
        min-width: 110px;
      }
      .cell-board {
        width: 70px;
      }
      .pagination {
        gap: 0.3rem;
        margin-top: 1rem;
      }
      .btn-page {
        padding: 0.35rem 0.6rem;
        font-size: 0.75rem;
      }
      .btn-page-num {
        width: 30px;
        height: 30px;
        font-size: 0.75rem;
      }
    }
  `]
})
export class ActivityLogPageComponent implements OnInit {
  private boardService = inject(BoardService);

  logs = signal<ActivityLogResponse[]>([]);
  page = signal(1);
  pageSize = signal(20);
  totalCount = signal(0);
  totalPages = signal(0);

  pageNumbers = signal<number[]>([]);

  ngOnInit(): void {
    this.loadLogs();
  }

  loadLogs(): void {
    this.boardService.getAllActivityLogs(this.page(), this.pageSize()).subscribe({
      next: (result) => {
        this.logs.set(result.logs);
        this.totalCount.set(result.totalCount);
        this.totalPages.set(result.totalPages);
        this.updatePageNumbers();
      }
    });
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages()) return;
    this.page.set(p);
    this.loadLogs();
  }

  changePageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
    this.loadLogs();
  }

  updatePageNumbers(): void {
    const total = this.totalPages();
    const current = this.page();
    const pages: number[] = [];

    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    this.pageNumbers.set(pages);
  }

  getInitials(name: string): string {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
}