import type { AppContainer } from './container';
import { AppShell } from './AppShell';
import { DocumentTitleSync } from './DocumentTitleSync';
import { GlobalAlertOverlay } from './GlobalAlertOverlay';

export interface AppProps {
  readonly container: AppContainer;
}

export function App({ container }: AppProps) {
  return (
    <>
      <DocumentTitleSync
        appShell={container.appShell}
        timer={container.timer}
        pomodoro={container.pomodoro}
        alarm={container.alarm}
      />
      <AppShell container={container} />
      <GlobalAlertOverlay container={container} />
    </>
  );
}
