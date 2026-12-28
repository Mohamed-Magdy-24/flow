import { useCallback, useRef, useState } from 'react';

/** Setter for one field of a view model; accepts a value or an updater, like a state setter. */
export type ViewModelSetter<T> = (value: T | ((prev: T) => T)) => void;

export interface ViewModelState<S extends object> {
  state: S;
  /** Merge a partial update into the view model in one render. */
  patch: (part: Partial<S>) => void;
  /** Stable setter for a single field, for controlled inputs and child props. */
  setter: <K extends keyof S>(key: K) => ViewModelSetter<S[K]>;
}

/**
 * One typed view-model object per screen/hook instead of a scatter of
 * independent state cells: related fields update atomically via `patch`
 * (pass a factory when the initial view holds mutable collections),
 * and single-field setters keep the exact controlled-input contract.
 */
export function useViewModelState<S extends object>(initial: S | (() => S)): ViewModelState<S> {
  const [state, setState] = useState<S>(() => (typeof initial === 'function' ? (initial as () => S)() : initial));
  const patch = useCallback((part: Partial<S>) => {
    setState((prev) => {
      // Same-value patches keep the previous object, so measured/hover
      // updates that land where they already are do not re-render.
      const keys = Object.keys(part) as (keyof S)[];
      return keys.every((key) => Object.is(prev[key], part[key])) ? prev : { ...prev, ...part };
    });
  }, []);
  const setters = useRef(new Map<keyof S, ViewModelSetter<never>>());
  const setter = useCallback(<K extends keyof S>(key: K): ViewModelSetter<S[K]> => {
    const cached = setters.current.get(key);
    if (cached) return cached as unknown as ViewModelSetter<S[K]>;
    const created: ViewModelSetter<S[K]> = (value) => {
      setState((prev) => {
        const next = typeof value === 'function' ? (value as (prevValue: S[K]) => S[K])(prev[key]) : value;
        return Object.is(next, prev[key]) ? prev : { ...prev, [key]: next };
      });
    };
    setters.current.set(key, created as unknown as ViewModelSetter<never>);
    return created;
  }, []);
  return { state, patch, setter };
}
