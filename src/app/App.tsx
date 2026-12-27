import type { AppContainer } from './container';
import { AppShell } from './AppShell';

export interface AppProps {
  readonly container: AppContainer;
}

export function App({ container }: AppProps) {
  return <AppShell controller={container.appShell} />;
}
