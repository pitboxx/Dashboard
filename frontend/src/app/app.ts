import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { AuthService } from './services/auth.service';
import { SignalRService } from './services/signalr.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private signalRService = inject(SignalRService);
  constructor(public authService: AuthService) {}

  ngOnInit(): void {
    // Запускаем SignalR подключение при инициализации приложения, если пользователь авторизован
    if (this.authService.isAuthenticated()) {
      this.signalRService.startConnection();
    }
  }
}
