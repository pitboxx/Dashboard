// Модели данных, соответствующие DTO бэкенда

export interface AuthResponse {
  token: string;
  fullName: string;
  email: string;
  role: string;
  userId: number;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UserInfo {
  userId: string;
  email: string;
  fullName: string;
  role: string;
}

export interface UserSearchResponse {
  userId: number;
  fullName: string;
  email: string;
}

export interface UserAdminResponse {
  id: number;
  fullName: string;
  email: string;
  role: string;
  createdAt: string;
  boardCount: number;
  cardCount: number;
}

export interface UserAdminPaginatedResponse {
  users: UserAdminResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface BoardListResponse {
  id: number;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  columnCount: number;
  memberCount: number;
}

export interface BoardResponse {
  id: number;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  columns: BoardColumnResponse[];
  members: BoardMemberResponse[];
}

export interface BoardRequest {
  title: string;
  description: string | null;
}

export interface BoardColumnResponse {
  id: number;
  title: string;
  position: number;
  boardId: number;
  cards: CardResponse[];
}

export interface BoardColumnRequest {
  title: string;
  position: number;
}

export interface CardResponse {
  id: number;
  title: string;
  description: string | null;
  priority: string;
  dueDate: string | null;
  position: number;
  boardColumnId: number;
  assigneeId: number | null;
  assigneeName: string | null;
  createdAt: string;
  updatedAt: string;
  tags: TagResponse[];
  commentCount: number;
}

export interface CardRequest {
  title: string;
  description: string | null;
  priority: string;
  dueDate: string | null;
  position: number;
  boardColumnId: number;
  assigneeId?: number | null;
  tagIds: number[];
}

export interface CardAssigneeRequest {
  assigneeId: number | null;
}

export interface CardMoveRequest {
  boardColumnId: number;
  position: number;
}

export interface CommentResponse {
  id: number;
  content: string;
  cardId: number;
  userId: number;
  userName: string;
  createdAt: string;
}

export interface CommentPaginatedResponse {
  comments: CommentResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CommentRequest {
  content: string;
}

export interface TagResponse {
  id: number;
  name: string;
  color: string;
}

export interface TagRequest {
  name: string;
  color: string;
}

export interface BoardMemberResponse {
  userId: number;
  fullName: string;
  email: string;
  joinedAt: string;
}

export interface AddMemberRequest {
  email: string;
}

export interface ActivityLogResponse {
  id: number;
  action: string;
  boardId: number;
  userId: number;
  userName: string;
  cardId: number | null;
  createdAt: string;
}

export interface ActivityLogPaginatedResponse {
  logs: ActivityLogResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CardSearchRequest {
  searchText?: string;
  priority?: string;
  assigneeId?: number;
  tagIds?: number[];
  columnId?: number;
  boardId: number;
  sortBy?: string;
  sortDirection?: string;
  page?: number;
  pageSize?: number;
}

export interface CardSearchResponse {
  cards: CardResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// SignalR уведомления
export interface CardMovedNotification {
  cardId: number;
  cardTitle: string;
  fromColumnId: number;
  fromColumnTitle: string;
  toColumnId: number;
  toColumnTitle: string;
  newPosition: number;
  userId: number;
  userName: string;
  boardId: number;
  timestamp: string;
}

export interface CommentAddedNotification {
  commentId: number;
  content: string;
  cardId: number;
  cardTitle: string;
  userId: number;
  userName: string;
  boardId: number;
  timestamp: string;
}

export interface CardAssigneeChangedNotification {
  cardId: number;
  cardTitle: string;
  oldAssigneeId: number | null;
  oldAssigneeName: string | null;
  newAssigneeId: number | null;
  newAssigneeName: string | null;
  boardId: number;
  userId: number;
  userName: string;
  timestamp: string;
}

export interface CardUpdatedNotification {
  cardId: number;
  cardTitle: string;
  action: string;
  boardId: number;
  userId: number;
  userName: string;
  timestamp: string;
}

export interface ColumnNotification {
  columnId: number;
  columnTitle: string;
  action: string;
  boardId: number;
  userId: number;
  userName: string;
  timestamp: string;
}

export interface MemberNotification {
  memberUserId: number;
  memberName: string;
  memberEmail: string;
  action: string;
  boardId: number;
  userId: number;
  userName: string;
  timestamp: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  type: 'info' | 'success' | 'warning';
  timestamp: Date;
}