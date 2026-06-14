import { Component, OnInit, signal, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BoardService } from '../../services/board.service';
import { BoardResponse, CardResponse } from '../../models/models';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  template: `
    <div class="dashboard-page">
      <div class="dashboard-header">
        <button class="btn-back" (click)="router.navigate(['/boards', boardId])">← К доске</button>
        <h1>Аналитика: {{ board()?.title }}</h1>
      </div>

      @if (loading()) {
        <div class="loading">Загрузка...</div>
      } @else {
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">{{ totalCards }}</div>
            <div class="stat-label">Всего карточек</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{{ cardsByPriority['urgent'] }}</div>
            <div class="stat-label">Срочных</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{{ cardsByPriority['high'] }}</div>
            <div class="stat-label">Высокий приоритет</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{{ overdueCount }}</div>
            <div class="stat-label">Просрочено</div>
          </div>
        </div>

        <div class="charts-grid">
          <div class="chart-card">
            <h3>По колонкам</h3>
            <div class="chart-container">
              <canvas id="columnChart"></canvas>
            </div>
          </div>
          <div class="chart-card">
            <h3>По приоритетам</h3>
            <div class="chart-container">
              <canvas id="priorityChart"></canvas>
            </div>
          </div>
        </div>

        <div class="charts-grid">
          <div class="chart-card full-width">
            <h3>Распределение по датам создания</h3>
            <div class="chart-container">
              <canvas id="timelineChart"></canvas>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard-page {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem 1rem;
    }
    .dashboard-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 2rem;
    }
    .dashboard-header h1 {
      margin: 0;
      font-size: 1.5rem;
      color: #1a1a2e;
    }
    .btn-back {
      background: none;
      border: none;
      color: #4a3aff;
      font-size: 1rem;
      cursor: pointer;
      padding: 0.5rem;
      border-radius: 8px;
    }
    .btn-back:hover {
      background: #f0f0ff;
    }
    .loading {
      text-align: center;
      padding: 3rem;
      color: #666;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }
    .stat-card {
      background: white;
      border-radius: 12px;
      padding: 1.5rem;
      text-align: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }
    .stat-value {
      font-size: 2.5rem;
      font-weight: 700;
      color: #4a3aff;
    }
    .stat-label {
      color: #888;
      font-size: 0.9rem;
      margin-top: 0.25rem;
    }
    .charts-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .chart-card {
      background: white;
      border-radius: 12px;
      padding: 1.25rem;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }
    .chart-card.full-width {
      grid-column: 1 / -1;
    }
    .chart-card h3 {
      margin: 0 0 1rem;
      font-size: 1rem;
      color: #1a1a2e;
    }
    .chart-container {
      position: relative;
      height: 250px;
    }
    .chart-card.full-width .chart-container {
      height: 300px;
    }

    /* Адаптация для мобильных */
    @media (max-width: 768px) {
      .dashboard-page {
        padding: 1.5rem 0.75rem;
      }
      .dashboard-header h1 {
        font-size: 1.2rem;
      }
      .stats-grid {
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 0.75rem;
      }
      .stat-value {
        font-size: 2rem;
      }
      .charts-grid {
        grid-template-columns: 1fr;
        gap: 0.75rem;
      }
      .chart-container {
        height: 200px;
      }
      .chart-card.full-width .chart-container {
        height: 220px;
      }
    }

    @media (max-width: 480px) {
      .dashboard-page {
        padding: 1rem 0.6rem;
      }
      .dashboard-header {
        gap: 0.5rem;
        margin-bottom: 1rem;
      }
      .dashboard-header h1 {
        font-size: 1rem;
      }
      .btn-back {
        font-size: 0.85rem;
        padding: 0.35rem;
      }
      .stats-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 0.5rem;
      }
      .stat-card {
        padding: 1rem;
      }
      .stat-value {
        font-size: 1.6rem;
      }
      .stat-label {
        font-size: 0.75rem;
      }
      .chart-card {
        padding: 0.85rem;
      }
      .chart-card h3 {
        font-size: 0.85rem;
        margin-bottom: 0.5rem;
      }
      .chart-container {
        height: 180px;
      }
      .chart-card.full-width .chart-container {
        height: 200px;
      }
    }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private boardService = inject(BoardService);
  protected router = inject(Router);

  boardId = 0;
  board = signal<BoardResponse | null>(null);
  loading = signal(true);

  totalCards = 0;
  overdueCount = 0;
  cardsByPriority: Record<string, number> = { low: 0, medium: 0, high: 0, urgent: 0 };

  private columnChart: Chart | null = null;
  private priorityChart: Chart | null = null;
  private timelineChart: Chart | null = null;

  ngOnInit(): void {
    this.boardId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadBoard();
  }

  ngOnDestroy(): void {
    this.columnChart?.destroy();
    this.priorityChart?.destroy();
    this.timelineChart?.destroy();
  }

  loadBoard(): void {
    this.boardService.getBoard(this.boardId).subscribe({
      next: (board) => {
        this.board.set(board);
        this.loading.set(false);
        this.calculateStats(board);
        setTimeout(() => this.createCharts(board), 100);
      },
      error: () => this.loading.set(false)
    });
  }

  private calculateStats(board: BoardResponse): void {
    const allCards: CardResponse[] = board.columns.flatMap(c => c.cards);
    this.totalCards = allCards.length;

    this.cardsByPriority = { low: 0, medium: 0, high: 0, urgent: 0 };
    this.overdueCount = 0;

    for (const card of allCards) {
      this.cardsByPriority[card.priority] = (this.cardsByPriority[card.priority] || 0) + 1;
      if (card.dueDate && new Date(card.dueDate) < new Date()) {
        this.overdueCount++;
      }
    }
  }

  private createCharts(board: BoardResponse): void {
    this.createColumnChart(board);
    this.createPriorityChart();
    this.createTimelineChart(board);
  }

  private createColumnChart(board: BoardResponse): void {
    const canvas = document.getElementById('columnChart') as HTMLCanvasElement;
    if (!canvas) return;

    this.columnChart?.destroy();
    this.columnChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: board.columns.map(c => c.title),
        datasets: [{
          label: 'Карточки',
          data: board.columns.map(c => c.cards.length),
          backgroundColor: ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#43e97b'],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 }
          }
        }
      }
    });
  }

  private createPriorityChart(): void {
    const canvas = document.getElementById('priorityChart') as HTMLCanvasElement;
    if (!canvas) return;

    this.priorityChart?.destroy();
    this.priorityChart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Низкий', 'Средний', 'Высокий', 'Срочный'],
        datasets: [{
          data: [
            this.cardsByPriority['low'],
            this.cardsByPriority['medium'],
            this.cardsByPriority['high'],
            this.cardsByPriority['urgent']
          ],
          backgroundColor: ['#4caf50', '#ff9800', '#f44336', '#9c27b0'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { padding: 15, usePointStyle: true }
          }
        }
      }
    });
  }

  private createTimelineChart(board: BoardResponse): void {
    const canvas = document.getElementById('timelineChart') as HTMLCanvasElement;
    if (!canvas) return;

    const allCards: CardResponse[] = board.columns.flatMap(c => c.cards);

    // Группировка по датам
    const dateMap = new Map<string, number>();
    for (const card of allCards) {
      const date = card.createdAt.split('T')[0];
      dateMap.set(date, (dateMap.get(date) || 0) + 1);
    }

    const sortedDates = Array.from(dateMap.keys()).sort();
    const labels = sortedDates.map(d => {
      const [y, m, day] = d.split('-');
      return `${day}.${m}`;
    });
    const data = sortedDates.map(d => dateMap.get(d) || 0);

    this.timelineChart?.destroy();
    this.timelineChart = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Создано карточек',
          data,
          borderColor: '#667eea',
          backgroundColor: 'rgba(102, 126, 234, 0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#667eea',
          pointRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 }
          }
        }
      }
    });
  }
}