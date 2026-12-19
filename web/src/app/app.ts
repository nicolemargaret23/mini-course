import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Button } from './ui/button/button';

@Component({
  imports: [RouterOutlet, Button],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly appName = 'Course Catalog';
}
