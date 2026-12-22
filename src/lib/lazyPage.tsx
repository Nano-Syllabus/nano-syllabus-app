import { lazy, useState, type ComponentType } from 'react';

/** A page in its own chunk, like React.lazy, that renders at once (no Suspense gap) when `preload` has finished.
 *  The server preloads the page it renders, and the browser preloads it before hydrating the same HTML. */
export type PageComponent<P extends object> = ComponentType<P> & { preload: () => Promise<void> };

export function lazyPage<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): PageComponent<P> {
  let ready: ComponentType<P> | undefined;
  const Lazy = lazy(load) as unknown as ComponentType<P>;
  // Chosen once per mount: swapping Lazy for the ready component mid-life would remount the page.
  const Page = (props: P) => {
    const [C] = useState<{ C: ComponentType<P> }>(() => ({ C: ready ?? Lazy }));
    return <C.C {...props} />;
  };
  return Object.assign(Page, {
    preload: async () => {
      ready = (await load()).default;
    },
  });
}
