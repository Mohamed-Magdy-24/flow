import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useViewModelState } from './useViewModelState';

interface FormView { name: string; count: number; open: boolean }

describe('useViewModelState', () => {
  it('patches several fields atomically and leaves the rest untouched', () => {
    const { result } = renderHook(() => useViewModelState<FormView>({ name: '', count: 0, open: false }));
    act(() => result.current.patch({ name: 'paper', open: true }));
    expect(result.current.state).toEqual({ name: 'paper', count: 0, open: true });
  });

  it('field setters accept a value and an updater', () => {
    const { result } = renderHook(() => useViewModelState<FormView>({ name: '', count: 1, open: false }));
    act(() => result.current.setter('name')('invoice'));
    act(() => result.current.setter('count')((prev) => prev + 2));
    expect(result.current.state).toEqual({ name: 'invoice', count: 3, open: false });
  });

  it('keeps the previous object when a patch or setter lands on the same values', () => {
    const { result } = renderHook(() => useViewModelState<FormView>({ name: 'paper', count: 1, open: false }));
    const before = result.current.state;
    act(() => result.current.patch({ name: 'paper', count: 1 }));
    expect(result.current.state).toBe(before);
    act(() => result.current.setter('count')((prev) => prev));
    expect(result.current.state).toBe(before);
  });

  it('keeps patch and setter identities stable across renders', () => {
    const { result, rerender } = renderHook(() => useViewModelState<FormView>({ name: '', count: 0, open: false }));
    const { patch, setter } = result.current;
    act(() => patch({ count: 5 }));
    rerender();
    expect(result.current.patch).toBe(patch);
    expect(result.current.setter).toBe(setter);
  });
});
