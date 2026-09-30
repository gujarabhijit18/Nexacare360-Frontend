import type { QueueToken } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const now = new Date();

function minutesAgo(mins: number): string {
  const d = new Date(now.getTime() - mins * 60_000);
  return d.toISOString();
}

export const initialMockTokens: QueueToken[] = [];

let mockTokenStore: QueueToken[] = [...initialMockTokens];

export function getMockTokens(): QueueToken[] {
  return [...mockTokenStore];
}

export function setMockTokens(tokens: QueueToken[]): void {
  mockTokenStore = [...tokens];
}

export function resetMockTokens(): void {
  mockTokenStore = [...initialMockTokens];
}
