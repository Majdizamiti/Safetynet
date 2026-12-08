import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { RouterOutlet } from "@angular/router";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [CommonModule, RouterOutlet],
  template: `
    <div class="app-layout">
      <router-outlet></router-outlet>
    </div>
  `,
  styles: [
    `
      .app-layout {
        min-height: 100vh;
        background: #0b0f19;
      }
    `,
  ],
})
export class App {}
