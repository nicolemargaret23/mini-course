import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeroCarousel } from './hero-carousel';

/**
 * The shared frame for /login and /register: the hero on the left, the form panel on the right. The route carries
 * `data: { bare: true }`, which tells the app shell to hide its header and backdrop. The page itself sits in the outlet.
 */
@Component({
  selector: 'app-auth-layout',
  imports: [HeroCarousel, RouterOutlet],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {}
