import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  BoardListResponse,
  BoardResponse,
  BoardRequest,
  BoardColumnRequest,
  BoardColumnResponse,
  CardResponse,
  CardRequest,
  CardAssigneeRequest,
  CardMoveRequest,
  CommentResponse,
  CommentPaginatedResponse,
  CommentRequest,
  TagResponse,
  TagRequest,
  BoardMemberResponse,
  AddMemberRequest,
  ActivityLogResponse,
  ActivityLogPaginatedResponse,
  CardSearchRequest,
  CardSearchResponse
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class BoardService {
  private readonly apiUrl = '/api/boards';

  constructor(private http: HttpClient) {}

  // Boards
  getBoards(): Observable<BoardListResponse[]> {
    return this.http.get<BoardListResponse[]>(this.apiUrl);
  }

  getBoard(boardId: number): Observable<BoardResponse> {
    return this.http.get<BoardResponse>(`${this.apiUrl}/${boardId}`);
  }

  createBoard(request: BoardRequest): Observable<BoardResponse> {
    return this.http.post<BoardResponse>(this.apiUrl, request);
  }

  updateBoard(boardId: number, request: BoardRequest): Observable<BoardResponse> {
    return this.http.put<BoardResponse>(`${this.apiUrl}/${boardId}`, request);
  }

  deleteBoard(boardId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${boardId}`);
  }

  // Columns
  createColumn(boardId: number, request: BoardColumnRequest): Observable<BoardColumnResponse> {
    return this.http.post<BoardColumnResponse>(`${this.apiUrl}/${boardId}/columns`, request);
  }

  updateColumn(columnId: number, request: BoardColumnRequest): Observable<BoardColumnResponse> {
    return this.http.put<BoardColumnResponse>(`${this.apiUrl}/columns/${columnId}`, request);
  }

  reorderColumns(boardId: number, request: { columns: { id: number; position: number }[] }): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${boardId}/columns/reorder`, request);
  }

  deleteColumn(columnId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/columns/${columnId}`);
  }

  // Cards
  createCard(request: CardRequest): Observable<CardResponse> {
    return this.http.post<CardResponse>(`${this.apiUrl}/cards`, request);
  }

  getCard(cardId: number): Observable<CardResponse> {
    return this.http.get<CardResponse>(`${this.apiUrl}/cards/${cardId}`);
  }

  updateCard(cardId: number, request: CardRequest): Observable<CardResponse> {
    return this.http.put<CardResponse>(`${this.apiUrl}/cards/${cardId}`, request);
  }

  updateCardAssignee(cardId: number, request: CardAssigneeRequest): Observable<CardResponse> {
    return this.http.patch<CardResponse>(`${this.apiUrl}/cards/${cardId}/assignee`, request);
  }

  moveCard(cardId: number, request: CardMoveRequest): Observable<CardResponse> {
    return this.http.patch<CardResponse>(`${this.apiUrl}/cards/${cardId}/move`, request);
  }

  deleteCard(cardId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/cards/${cardId}`);
  }

  // Comments
  getComments(cardId: number): Observable<CommentResponse[]> {
    return this.http.get<CommentResponse[]>(`${this.apiUrl}/cards/${cardId}/comments`);
  }

  getCommentsPaginated(cardId: number, page: number = 1, pageSize: number = 10): Observable<CommentPaginatedResponse> {
    return this.http.get<CommentPaginatedResponse>(`${this.apiUrl}/cards/${cardId}/comments?page=${page}&pageSize=${pageSize}`);
  }

  addComment(cardId: number, request: CommentRequest): Observable<CommentResponse> {
    return this.http.post<CommentResponse>(`${this.apiUrl}/cards/${cardId}/comments`, request);
  }

  deleteComment(commentId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/comments/${commentId}`);
  }

  // Members
  addMember(boardId: number, request: AddMemberRequest): Observable<BoardMemberResponse> {
    return this.http.post<BoardMemberResponse>(`${this.apiUrl}/${boardId}/members`, request);
  }

  removeMember(boardId: number, memberUserId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${boardId}/members/${memberUserId}`);
  }

  // Tags
  getTags(): Observable<TagResponse[]> {
    return this.http.get<TagResponse[]>(`${this.apiUrl}/tags`);
  }

  createTag(request: TagRequest): Observable<TagResponse> {
    return this.http.post<TagResponse>(`${this.apiUrl}/tags`, request);
  }

  deleteTag(tagId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/tags/${tagId}`);
  }

  // Activity
  getActivityLogs(boardId: number): Observable<ActivityLogResponse[]> {
    return this.http.get<ActivityLogResponse[]>(`${this.apiUrl}/${boardId}/activity`);
  }

  getAllActivityLogs(page: number = 1, pageSize: number = 20): Observable<ActivityLogPaginatedResponse> {
    return this.http.get<ActivityLogPaginatedResponse>(`${this.apiUrl}/activity/all?page=${page}&pageSize=${pageSize}`);
  }

  // Search
  searchCards(boardId: number, request: CardSearchRequest): Observable<CardSearchResponse> {
    return this.http.post<CardSearchResponse>(`${this.apiUrl}/${boardId}/cards/search`, request);
  }
}