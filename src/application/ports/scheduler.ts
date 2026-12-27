export interface SchedulerPort {
  every(intervalMs: number, callback: () => void): () => void;
  onPageVisible(callback: () => void): () => void;
}
