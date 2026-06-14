import { Component, Input, Output, EventEmitter, OnInit, signal, inject, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BoardService } from '../../services/board.service';
import { TagResponse, CardSearchRequest } from '../../models/models';

@Component({
  selector: 'app-search-filter',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="search-filter">
      <div class="search-row">
        <input
          type="text"
          [(ngModel)]="searchText"
          (input)="onSearch()"
          placeholder="Поиск карточек..."
          class="search-input"
        />
        <button class="btn-filter" (click)="showFilters.set(!showFilters())">
          Фильтры {{ hasActiveFilters() ? '✓' : '' }}
        </button>
        @if (hasActiveFilters()) {
          <button class="btn-clear" (click)="clearFilters()">Сбросить</button>
        }
      </div>

      @if (showFilters()) {
        <div class="filters-row">
          <select [(ngModel)]="filterPriority" (change)="applyFilters()">
            <option value="">Все приоритеты</option>
            <option value="low">Низкий</option>
            <option value="medium">Средний</option>
            <option value="high">Высокий</option>
            <option value="urgent">Срочный</option>
          </select>

          <select [(ngModel)]="filterColumnId" (change)="applyFilters()">
            <option [value]="0">Все колонки</option>
            @for (col of columns; track col.id) {
              <option [value]="col.id">{{ col.title }}</option>
            }
          </select>

          @if (tags().length > 0) {
            <div class="tags-filter">
              @for (tag of tags(); track tag.id) {
                <button
                  class="tag-btn"
                  [class.active]="selectedTagIds().includes(tag.id)"
                  [style.background]="selectedTagIds().includes(tag.id) ? tag.color + '30' : 'transparent'"
                  [style.color]="tag.color"
                  [style.borderColor]="tag.color"
                  (click)="toggleTag(tag.id)"
                >
                  {{ tag.name }}
                </button>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .search-filter {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .search-row {
      display: flex;
      gap: 0.5rem;
    }
    .search-input {
      flex: 1;
      padding: 0.6rem 0.75rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 0.9rem;
      outline: none;
    }
    .search-input:focus {
      border-color: #4a3aff;
    }
    .btn-filter {
      padding: 0.6rem 1rem;
      background: #f0f0ff;
      color: #4a3aff;
      border: 1px solid #d0d0ff;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 500;
      white-space: nowrap;
    }
    .btn-clear {
      padding: 0.6rem 1rem;
      background: #fff0f0;
      color: #d32f2f;
      border: 1px solid #ffcdd2;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.85rem;
      white-space: nowrap;
    }
    .filters-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding: 0.75rem;
      background: #f8f9fa;
      border-radius: 10px;
    }
    .filters-row select {
      padding: 0.5rem 0.75rem;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 0.85rem;
      outline: none;
      background: white;
    }
    .tags-filter {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .tag-btn {
      padding: 0.3rem 0.6rem;
      border-radius: 20px;
      font-size: 0.8rem;
      cursor: pointer;
      border: 1px solid;
      font-weight: 500;
      transition: all 0.2s;
    }
    .tag-btn.active {
      font-weight: 700;
    }

    /* Адаптация для мобильных */
    @media (max-width: 480px) {
      .search-input {
        padding: 0.5rem 0.6rem;
        font-size: 16px; /* Предотвращает зум на iOS */
      }
      .btn-filter, .btn-clear {
        padding: 0.5rem 0.6rem;
        font-size: 0.78rem;
      }
      .filters-row {
        padding: 0.5rem;
        gap: 0.4rem;
      }
      .filters-row select {
        padding: 0.4rem 0.5rem;
        font-size: 0.78rem;
        flex: 1;
        min-width: 0;
      }
      .tag-btn {
        padding: 0.25rem 0.5rem;
        font-size: 0.72rem;
      }
    }
  `]
})
export class SearchFilterComponent implements OnInit {
  @Input({ required: true }) boardId!: number;
  @Input() columns: { id: number; title: string }[] = [];
  @Output() search = new EventEmitter<CardSearchRequest>();

  private boardService = inject(BoardService);

  tags = signal<TagResponse[]>([]);
  showFilters = signal(false);
  searchText = '';
  filterPriority = '';
  filterColumnId = 0;
  selectedTagIds = signal<number[]>([]);

  private searchTimeout: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.loadTags();
  }

  loadTags(): void {
    this.boardService.getTags().subscribe({
      next: (tags) => this.tags.set(tags)
    });
  }

  onSearch(): void {
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => this.applyFilters(), 300);
  }

  toggleTag(tagId: number): void {
    this.selectedTagIds.update(ids =>
      ids.includes(tagId) ? ids.filter(id => id !== tagId) : [...ids, tagId]
    );
    this.applyFilters();
  }

  applyFilters(): void {
    const request: CardSearchRequest = {
      boardId: this.boardId,
      searchText: this.searchText || undefined,
      priority: this.filterPriority || undefined,
      columnId: this.filterColumnId > 0 ? this.filterColumnId : undefined,
      tagIds: this.selectedTagIds().length > 0 ? this.selectedTagIds() : undefined
    };
    this.search.emit(request);
  }

  clearFilters(): void {
    this.searchText = '';
    this.filterPriority = '';
    this.filterColumnId = 0;
    this.selectedTagIds.set([]);
    this.applyFilters();
  }

  hasActiveFilters(): boolean {
    return !!(this.searchText || this.filterPriority || this.filterColumnId > 0 || this.selectedTagIds().length > 0);
  }
}