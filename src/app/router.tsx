import { createBrowserRouter, type RouteObject } from 'react-router'
import { RootLayout } from '../components/layout/RootLayout'
import { BootScreen } from '../components/layout/BootScreen'
import { RouteError } from '../pages/RouteError'

/** Each page is its own chunk; heavy libraries load only with the page that needs them. */
const page = (loader: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await loader()).default,
})

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: RootLayout,
    ErrorBoundary: RouteError,
    HydrateFallback: BootScreen,
    children: [
      { index: true, lazy: page(() => import('../pages/HomePage')) },
      { path: 'race', lazy: page(() => import('../pages/RacePage')) },
      { path: 'race/moments/:slug', lazy: page(() => import('../pages/MomentPage')) },
      { path: 'race/:stageId', lazy: page(() => import('../pages/RacePage')) },
      { path: 'dossiers', lazy: page(() => import('../pages/DossiersPage')) },
      { path: 'dossiers/:characterId', lazy: page(() => import('../pages/CharacterPage')) },
      { path: 'spin', lazy: page(() => import('../pages/SpinPage')) },
      { path: 'spin/:experimentId', lazy: page(() => import('../pages/ExperimentPage')) },
      { path: 'about', lazy: page(() => import('../pages/AboutPage')) },
      { path: '*', lazy: page(() => import('../pages/NotFoundPage')) },
    ],
  },
]

export function createAppRouter() {
  // import.meta.env.BASE_URL always ends with '/', the router wants it without.
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'
  return createBrowserRouter(routes, { basename })
}
