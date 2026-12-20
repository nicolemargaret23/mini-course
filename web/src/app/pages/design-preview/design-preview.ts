import { Component, inject, signal } from '@angular/core';
import { Button } from '../../ui/button/button';
import { CourseCard } from '../../ui/course-card/course-card';
import { Dialog } from '../../ui/dialog/dialog';
import { EmptyState } from '../../ui/empty-state/empty-state';
import { ErrorBanner } from '../../ui/error-banner/error-banner';
import { LoadingState } from '../../ui/loading-state/loading-state';
import { ToastService } from '../../ui/toast/toast.service';

interface FakeCourse {
  id: number;
  title: string;
  description: string | null;
}

/** Temporary page to judge the look. Fake data only, no HTTP. */
@Component({
  selector: 'app-design-preview',
  imports: [Button, CourseCard, Dialog, EmptyState, ErrorBanner, LoadingState],
  templateUrl: './design-preview.html',
  styleUrl: './design-preview.scss',
})
export class DesignPreview {
  protected readonly courses: FakeCourse[] = [
    {
      id: 1,
      title: 'Intro to Databases',
      description: 'Tables, keys, joins and basic SQL on SQL Server Express.',
    },
    {
      id: 2,
      title: 'Human-Computer Interaction',
      description:
        'How people use interfaces: usability, accessibility, prototyping and testing designs with real users before writing any code at all.',
    },
    {
      id: 3,
      title: 'Network Administration',
      description: 'Subnets, VLANs and routing in Packet Tracer.',
    },
    { id: 4, title: 'Capstone Project Seminar', description: null },
    {
      id: 5,
      title: 'Systems Integration and Architecture: Designing Services That Talk to Each Other',
      description: 'A deliberately long title to check wrapping in a narrow card.',
    },
    {
      id: 6,
      title: 'Web Development with Angular',
      description: 'Standalone components, signals and reactive forms.',
    },
  ];

  protected readonly toasts = inject(ToastService);
  protected readonly deleteOpen = signal(false);
  protected readonly pendingDelete = signal<FakeCourse | null>(null);

  protected askDelete(course: FakeCourse): void {
    this.pendingDelete.set(course);
    this.deleteOpen.set(true);
  }
}
