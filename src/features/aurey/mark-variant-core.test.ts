import { createMarkVariantStore } from '@/features/aurey/mark-variant-core';
import type { AureyMarkVariant } from '@/types';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

describe('createMarkVariantStore', () => {
  it('shows the stored look once the read answers', async () => {
    const read = deferred<AureyMarkVariant>();
    const store = createMarkVariantStore({
      initial: 'filo',
      read: () => read.promise,
      write: async () => {},
    });
    expect(store.get()).toBe('filo');
    read.resolve('alba');
    await flush();
    expect(store.get()).toBe('alba');
  });

  it('keeps a choice committed before the read answered', async () => {
    const read = deferred<AureyMarkVariant>();
    const write = jest.fn(async () => {});
    const store = createMarkVariantStore({ initial: 'filo', read: () => read.promise, write });
    await store.commit('fumetto');
    read.resolve('alba');
    await flush();
    expect(store.get()).toBe('fumetto');
    expect(write).toHaveBeenCalledWith('fumetto');
  });

  it('stays on the default when the read fails', async () => {
    const store = createMarkVariantStore({
      initial: 'filo',
      read: () => Promise.reject(new Error('storage')),
      write: async () => {},
    });
    await flush();
    expect(store.get()).toBe('filo');
  });

  it('notifies subscribers on a change only', async () => {
    const store = createMarkVariantStore({
      initial: 'filo',
      read: async () => 'filo',
      write: async () => {},
    });
    const listener = jest.fn();
    const off = store.subscribe(listener);
    await store.commit('filo');
    expect(listener).not.toHaveBeenCalled();
    await store.commit('alba');
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    await store.commit('scintilla');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
