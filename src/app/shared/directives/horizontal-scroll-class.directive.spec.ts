import '@angular/compiler';
import { ElementRef, NgZone } from '@angular/core';
import { describe, expect, it } from 'vitest';

import { HorizontalScrollClassDirective } from './horizontal-scroll-class.directive';

function createHostWithWidth(scrollWidth: number, clientWidth: number) {
  const hostEl = document.createElement('div');
  const container = document.createElement('div');
  container.className = 'p-datatable-table-container';
  Object.defineProperty(container, 'scrollWidth', { value: scrollWidth, configurable: true });
  Object.defineProperty(container, 'clientWidth', { value: clientWidth, configurable: true });
  hostEl.appendChild(container);

  const directive = Object.create(HorizontalScrollClassDirective.prototype) as HorizontalScrollClassDirective;
  Object.defineProperty(directive, 'hostRef', { value: new ElementRef(hostEl) });
  Object.defineProperty(directive, 'ngZone', {
    value: { runOutsideAngular: (fn: () => void) => fn() } as NgZone,
  });

  return { directive, hostEl };
}

describe('HorizontalScrollClassDirective', () => {
  it('adds is-horizontally-scrollable when scrollWidth exceeds clientWidth', () => {
    const { directive, hostEl } = createHostWithWidth(2000, 1000);
    directive.updateScrollableClass();
    expect(hostEl.classList.contains('is-horizontally-scrollable')).toBe(true);
  });

  it('removes is-horizontally-scrollable when content fits without horizontal overflow', () => {
    const { directive, hostEl } = createHostWithWidth(800, 1000);
    hostEl.classList.add('is-horizontally-scrollable');
    directive.updateScrollableClass();
    expect(hostEl.classList.contains('is-horizontally-scrollable')).toBe(false);
  });
});
