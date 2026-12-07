import { Component, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import RootLayout from '@/app/layout';
import { usePersona } from '@/components/persona-provider';
import { APP_NAME } from '@/lib/constants';
import { personaAllowsHref } from '@/lib/personas';
import { workspaceHref } from '@/lib/workspace-navigation';
import { NavigationContext, BASE, currentRoute, installPracticeNavigation, navigate } from './navigation';
import { resolvePracticePage } from './pages';
import { installLocalApi } from './api';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  render() {
    if (!this.state.error) return this.props.children;
    return <section className="panel p-5" role="alert"><h1>Unable to open this view</h1><button onClick={() => this.setState({ error: false })}>Try again</button></section>;
  }
}

function subscribeNavigation(change: () => void) {
  window.addEventListener('hashchange', change);
  return () => window.removeEventListener('hashchange', change);
}

function subscribeLocation(change: () => void) {
  const unsubscribe = subscribeNavigation(change);
  window.addEventListener('practice:shallow-navigation', change);
  return () => {
    unsubscribe();
    window.removeEventListener('practice:shallow-navigation', change);
  };
}

function BrowserRouter({ children }: { children: ReactNode }) {
  const route = useSyncExternalStore(subscribeLocation, currentRoute);
  return <NavigationContext.Provider value={route}>{children}</NavigationContext.Provider>;
}

function PersonaWorkspace() {
  const route = useContext(NavigationContext);
  const { activePersona, settings, loading } = usePersona();
  const denied = settings && !personaAllowsHref(settings, activePersona, route);
  useEffect(() => {
    if (denied) navigate(workspaceHref('/', new URL(route, BASE).searchParams), true);
  }, [denied, route]);
  if (denied || (!settings && (loading || activePersona))) return null;
  return <RouteContent />;
}

function RouteContent() {
  // Native history edits update filters and tabs on the mounted page. Only a
  // full navigation requests a new source page and replaces its React tree.
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => subscribeNavigation(() => setRoute(currentRoute())), []);
  const [result, setResult] = useState<{ route: string; view: ReactNode } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const url = new URL(route, BASE);
    const searchParams: Record<string, string | string[]> = {};
    for (const key of new Set(url.searchParams.keys())) {
      const values = url.searchParams.getAll(key);
      searchParams[key] = values.length === 1 ? values[0] : values;
    }
    async function load() {
      let view: ReactNode;
      try {
        view = await resolvePracticePage(url, searchParams);
      } catch (error) {
        console.error(error);
        view = <section className="panel p-5" role="alert"><h1>Unable to load this view</h1><button onClick={() => setAttempt(value => value + 1)}>Try again</button></section>;
      }
      if (!cancelled) setResult({ route, view });
    }
    void load();
    return () => { cancelled = true; };
  }, [route, attempt]);
  if (result?.route !== route) return null;
  return <ErrorBoundary key={route}>{result.view}</ErrorBoundary>;
}
function validLaunch() {
  try {
    const marker = document.getElementById('practice-launch');
    if (!(marker instanceof HTMLScriptElement) || marker.type !== 'application/json') return false;
    const launch = JSON.parse(marker.textContent || 'null');
    if (!launch || typeof launch !== 'object' || Array.isArray(launch)) return false;
    if (typeof launch.windowToken !== 'string' || !/^[a-f0-9]{32}$/.test(launch.windowToken)) return false;
    return window.name.split(':', 2).join(':') === 'tsaat-practice:' + launch.windowToken;
  } catch { return false; }
}
function BlockedLaunch() {
  return <main className="practice-blocked"><section aria-labelledby="practice-blocked-title">
    <p className="practice-blocked-label">TSAAT practice lab</p>
    <h1 id="practice-blocked-title">Open the lab from the user guide</h1>
    <p>Return to the user guide's Practice lab section and use the launch button to open a new practice window.</p>
  </section></main>;
}
async function start() {
  if (!validLaunch()) {
    createRoot(document.getElementById('practice-root')!).render(<BlockedLaunch />);
    return;
  }
  installLocalApi();
  installPracticeNavigation();
  const layout = RootLayout({ children: <PersonaWorkspace /> });
  const body = layout.props.children;
  document.documentElement.lang = layout.props.lang;
  document.body.className = body.props.className;
  document.title = APP_NAME;
  const root = createRoot(document.getElementById('practice-root')!);
  let documentVersion = 0;
  const mountDocument = () => {
    root.render(<BrowserRouter key={++documentVersion}>{body.props.children}</BrowserRouter>);
  };
  window.addEventListener('practice:document-navigation', mountDocument);
  mountDocument();
}
start().catch(error => { document.getElementById('practice-root')!.textContent = 'The bundled practice data could not be loaded. Reopen the guide and try again. ' + error.message; });
