import { apiClient } from './api';
import type { BlockConflicts, BlockInput, SpaceBlock } from '../models/space-block.model';

const privateOptions = (token: string, signal?: AbortSignal) => ({ token, signal, cache: 'no-store' as const });

export function fetchSpaceBlocks(spaceId: number, token: string, signal?: AbortSignal): Promise<SpaceBlock[]> {
  return apiClient(`spaces/${spaceId}/blocks`, privateOptions(token, signal));
}
export function fetchBlockConflicts(
  spaceId: number,
  input: Pick<BlockInput, 'startAt' | 'endAt'>,
  token: string
): Promise<BlockConflicts> {
  const query = new URLSearchParams({ startAt: input.startAt, endAt: input.endAt });
  return apiClient(`spaces/${spaceId}/blocks/conflicts?${query}`, privateOptions(token));
}
export function createSpaceBlock(spaceId: number, input: BlockInput, token: string): Promise<SpaceBlock> {
  return apiClient(`spaces/${spaceId}/blocks`, { method: 'POST', token, body: JSON.stringify(input) });
}
export function deleteSpaceBlock(spaceId: number, blockId: number, token: string): Promise<void> {
  return apiClient(`spaces/${spaceId}/blocks/${blockId}`, { method: 'DELETE', token });
}
