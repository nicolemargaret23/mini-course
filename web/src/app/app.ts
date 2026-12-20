import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Backdrop } from './ui/backdrop/backdrop';
import { Button } from './ui/button/button';
import { Toasts } from './ui/toast/toasts';

@Component({
  imports: [RouterOutlet, Backdrop, Button, Toasts],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly appName = 'Course Catalog';
}
