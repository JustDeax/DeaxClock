import { describe, expect, it } from 'vitest';
import { moveIdByDelta, moveIdToEdge, reorderIds } from '../useGridReorder';

describe('ui/useGridReorder pure helpers', () => {
  it('reorders IDs by moving dragged ID to target index without mutating source array', () => {
    const ids = ['a', 'b', 'c', 'd'] as const;

    expect(reorderIds(ids, 'a', 'c')).toEqual(['b', 'c', 'a', 'd']);
    expect(reorderIds(ids, 'd', 'b')).toEqual(['a', 'd', 'b', 'c']);
    expect(ids).toEqual(['a', 'b', 'c', 'd']);

    // Same ID or missing ID returns original reference
    expect(reorderIds(ids, 'b', 'b')).toBe(ids);
    expect(reorderIds(ids, 'x', 'b')).toBe(ids);
    expect(reorderIds(ids, 'b', 'x')).toBe(ids);
  });

  it('moves IDs by keyboard delta and to start/end edges safely', () => {
    const ids = ['a', 'b', 'c'] as const;

    expect(moveIdByDelta(ids, 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveIdByDelta(ids, 'b', 1)).toEqual(['a', 'c', 'b']);
    expect(moveIdByDelta(ids, 'a', -1)).toBe(ids);
    expect(moveIdByDelta(ids, 'c', 1)).toBe(ids);

    expect(moveIdToEdge(ids, 'c', 'start')).toEqual(['c', 'a', 'b']);
    expect(moveIdToEdge(ids, 'a', 'end')).toEqual(['b', 'c', 'a']);
    expect(moveIdToEdge(ids, 'a', 'start')).toBe(ids);
    expect(moveIdToEdge(ids, 'c', 'end')).toBe(ids);
  });
});
