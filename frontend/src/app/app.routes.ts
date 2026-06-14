import { Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
import { LoginComponent } from './pages/login/login.component';
import { RegisterComponent } from './pages/register/register.component';
import { BoardsComponent } from './pages/boards/boards.component';
import { BoardDetailComponent } from './pages/board-detail/board-detail.component';
import { ProfileComponent } from './pages/profile/profile.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { UsersComponent } from './pages/users/users.component';
import { ActivityLogPageComponent } from './pages/activity-log/activity-log.component';

export const routes: Routes = [
  { path: '', redirectTo: '/boards', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'boards', component: BoardsComponent, canActivate: [AuthGuard] },
  { path: 'boards/:id', component: BoardDetailComponent, canActivate: [AuthGuard] },
  { path: 'boards/:id/dashboard', component: DashboardComponent, canActivate: [AuthGuard] },
  { path: 'profile', component: ProfileComponent, canActivate: [AuthGuard] },
  { path: 'users', component: UsersComponent, canActivate: [AuthGuard] },
  { path: 'activity', component: ActivityLogPageComponent, canActivate: [AuthGuard] },
  { path: '**', redirectTo: '/boards' }
];
