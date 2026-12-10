/** `IntersectionObserver` falso: las pruebas disparan la intersección a mano con `intersectAll()`. */
export class FakeIntersectionObserver {
  static instances = new Set<FakeIntersectionObserver>();

  private readonly targets = new Set<Element>();

  constructor(private readonly callback: IntersectionObserverCallback) {
    FakeIntersectionObserver.instances.add(this);
  }

  observe(target: Element): void {
    this.targets.add(target);
  }
  unobserve(target: Element): void {
    this.targets.delete(target);
  }
  disconnect(): void {
    this.targets.clear();
    FakeIntersectionObserver.instances.delete(this);
  }
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  /** Avisa que todo lo observado está a la vista (el final de la grilla). */
  static intersectAll(): void {
    for (const observer of [...FakeIntersectionObserver.instances]) {
      const entries = [...observer.targets].map(
        (target) => ({ isIntersecting: true, target }) as IntersectionObserverEntry,
      );
      if (entries.length) observer.callback(entries, observer as unknown as IntersectionObserver);
    }
  }
}
