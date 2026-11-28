import { simulateDay } from './cityEngine';
import type { CityState } from '../game/types';

interface SimulationWorkerScope {
  onmessage: ((event: MessageEvent<{ id: number; city: CityState }>) => void) | null;
  postMessage: (message: { id: number; city: CityState }) => void;
}

const workerScope = self as unknown as SimulationWorkerScope;
workerScope.onmessage = (event) => {
  const { id, city } = event.data;
  const next = simulateDay(city);
  workerScope.postMessage({ id, city: next });
};
