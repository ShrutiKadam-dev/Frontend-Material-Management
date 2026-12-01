import {
  AfterViewInit,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  NgZone,
} from '@angular/core';

/**
 * Toggles `is-horizontally-scrollable` on the host element whenever its inner
 * PrimeNG `.p-datatable-table-container` overflows horizontally.
 */
@Directive({
  selector: '[appHorizontalScrollClass]',
})
export class HorizontalScrollClassDirective implements AfterViewInit {
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  private resizeObserver: ResizeObserver | null = null;
  private mutationObserver: MutationObserver | null = null;
  private readonly observedElements = new WeakSet<Element>();
  private rafId: number | null = null;

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') {
      return;
    }

    const hostEl = this.hostRef.nativeElement;

    this.ngZone.runOutsideAngular(() => {
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.scheduleUpdate());
        this.observeTarget(hostEl);
        this.observeChildTargets(hostEl);
      }

      if (typeof MutationObserver !== 'undefined') {
        this.mutationObserver = new MutationObserver(() => {
          this.observeChildTargets(hostEl);
          this.scheduleUpdate();
        });
        this.mutationObserver.observe(hostEl, { childList: true, subtree: true });
      }

      this.scheduleUpdate();
    });

    this.destroyRef.onDestroy(() => {
      this.resizeObserver?.disconnect();
      this.mutationObserver?.disconnect();
      if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this.rafId);
      }
    });
  }

  private observeTarget(el: Element | null): void {
    if (!el || !this.resizeObserver || this.observedElements.has(el)) {
      return;
    }
    this.observedElements.add(el);
    this.resizeObserver.observe(el);
  }

  private observeChildTargets(hostEl: HTMLElement): void {
    this.observeTarget(hostEl.querySelector('.p-datatable-table-container'));
    this.observeTarget(hostEl.querySelector('table'));
  }

  private scheduleUpdate(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
    }
    if (typeof requestAnimationFrame !== 'undefined') {
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        this.updateScrollableClass();
      });
    } else {
      this.updateScrollableClass();
    }
  }

  updateScrollableClass(): void {
    const hostEl = this.hostRef.nativeElement;
    const container =
      (hostEl.querySelector('.p-datatable-table-container') as HTMLElement) || hostEl;
    const isScrollable = container.scrollWidth > container.clientWidth + 1;
    const wasScrollable = hostEl.classList.contains('is-horizontally-scrollable');

    if (wasScrollable !== isScrollable) {
      hostEl.classList.toggle('is-horizontally-scrollable', isScrollable);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('resize'));
      }
    }
  }
}
