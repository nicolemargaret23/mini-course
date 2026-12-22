import { Component, computed, ElementRef, input, model, signal, viewChild } from '@angular/core';
import { Button } from '../../ui/button/button';
import { LinkInput } from '../post.model';
import { checkLinks, linkHost } from '../post.utils';

/** The "Add link" section: two inputs, the added links with Remove, and the messages. */
@Component({
  selector: 'app-link-editor',
  imports: [Button],
  template: `
    <fieldset class="group" [disabled]="disabled()">
      <legend>Add link</legend>
      <div>
        <label [for]="prefix() + '-url'">URL</label>
        <input
          #urlInput
          type="url"
          autocomplete="off"
          placeholder="https://"
          [id]="prefix() + '-url'"
          [value]="url()"
          (input)="url.set(urlInput.value); addError.set(null)"
          (keydown.enter)="$event.preventDefault(); add()"
        />
      </div>
      <div>
        <label [for]="prefix() + '-label'">Label <span class="meta">(optional)</span></label>
        <input
          #labelInput
          type="text"
          autocomplete="off"
          [id]="prefix() + '-label'"
          [value]="label()"
          (input)="label.set(labelInput.value); addError.set(null)"
          (keydown.enter)="$event.preventDefault(); add()"
        />
      </div>
      <div class="row">
        <button appButton variant="secondary" type="button" class="add-link" (click)="add()">
          Add link
        </button>
      </div>

      @if (links().length) {
        <ul class="items" aria-label="Added links">
          @for (link of links(); track $index) {
            <li class="row">
              <span class="name">
                {{ link.label || link.url }}
                <span class="meta">{{ host(link.url) }}</span>
              </span>
              <button appButton variant="secondary" type="button" (click)="remove($index)">
                Remove <span class="visually-hidden">link {{ link.label || link.url }}</span>
              </button>
            </li>
          }
        </ul>
      }
      <div aria-live="polite">
        @for (message of messages(); track message) {
          <p class="field-error">{{ message }}</p>
        }
      </div>
    </fieldset>
  `,
  styleUrl: './link-editor.scss',
})
export class LinkEditor {
  readonly links = model<readonly LinkInput[]>([]);
  readonly prefix = input.required<string>();
  readonly disabled = input(false);
  readonly serverError = input<string | undefined>(undefined);

  protected readonly url = signal('');
  protected readonly label = signal('');
  protected readonly addError = signal<string | null>(null);
  protected readonly host = linkHost;
  private readonly urlRef = viewChild.required<ElementRef<HTMLInputElement>>('urlInput');

  protected readonly messages = computed(() => {
    const own = this.addError();
    const server = this.serverError();
    return [...new Set([...(own ? [own] : checkLinks(this.links())), ...(server ? [server] : [])])];
  });

  /** Adds what is typed. False (with a message) when it is not a valid link. */
  add(): boolean {
    const next = [
      ...this.links(),
      { url: this.url().trim(), label: this.label().trim() || null },
    ];
    const [problem] = checkLinks(next);
    if (problem) {
      this.addError.set(problem);
      return false;
    }
    this.links.set(next);
    this.reset();
    return true;
  }

  /** Before sending: a link typed but not yet added is added, not silently dropped. */
  flush(): boolean {
    return this.url().trim() || this.label().trim() ? this.add() : true;
  }

  reset(): void {
    this.url.set('');
    this.label.set('');
    this.addError.set(null);
  }

  protected remove(index: number): void {
    this.links.update((all) => all.filter((_, i) => i !== index));
    this.addError.set(null);
    this.urlRef().nativeElement.focus();
  }
}
