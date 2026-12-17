import type { ComponentType } from 'react'
import { LoadingView } from '@/components/feedback/StateView'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { AppShell } from '@/layouts/app/AppShell'
import { RootLayout } from '@/layouts/RootLayout'
import { StudioShell } from '@/layouts/studio/StudioShell'
import RouteErrorPage from '@/pages/system/RouteErrorPage'
import { DEFAULT_WORKSPACE_ID, paths } from './paths'

/**
 * Loads a page's code only when its route is first visited (smaller first download).
 * Each page file has `export default function SomePage()`.
 */
const page = (load: () => Promise<{ default: ComponentType }>) => ({
  lazy: async () => ({ Component: (await load()).default }),
})

/**
 * Route tree. Nesting = layout nesting:
 *   RootLayout → AppShell → (Home | Explore | …)
 *   RootLayout → StudioShell → (Overview | Content | …)
 * Canonical routes come from docs/spec/Screen_Registry.csv.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    hydrateFallbackElement: <LoadingView />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/connect/join', ...page(() => import('@/features/contributors/Portal')) },
      { path: '/connect/me', ...page(() => import('@/features/contributors/Portal')) },
      { path: paths.root, element: <Navigate to={paths.welcome} replace /> },
      { path: paths.welcome, ...page(() => import('@/pages/auth/WelcomePage')) },

      {
        path: '/app',
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to={paths.app.home} replace /> },
          { path: 'home', ...page(() => import('@/pages/app/HomePage')) },
          { path: 'explore', ...page(() => import('@/pages/app/ExplorePage')) },
          { path: 'ai', ...page(() => import('@/pages/app/AiPage')) },
          { path: 'knowledge', ...page(() => import('@/pages/app/KnowledgePage')) },
          { path: 'profile', ...page(() => import('@/pages/app/ProfilePage')) },
          { path: 'content/:contentId?', ...page(() => import('@/pages/app/ContentDetailsPage')) },
          { path: 'player', ...page(() => import('@/pages/app/PlayerPage')) },
          { path: 'summary/:sessionId', ...page(() => import('@/pages/app/SummaryPage')) },
        ],
      },

      { path: paths.studio.root, element: <Navigate to={paths.studio.section(DEFAULT_WORKSPACE_ID, 'overview')} replace /> },
      {
        path: '/studio/:workspaceId',
        element: <StudioShell />,
        children: [
          { index: true, element: <Navigate to="overview" replace /> },
          { path: 'overview', ...page(() => import('@/pages/studio/StudioOverviewPage')) },
          { path: 'content', ...page(() => import('@/pages/studio/StudioContentPage')) },
          { path: 'production', ...page(() => import('@/pages/studio/StudioProductionPage')) },
          { path: 'connect', ...page(() => import('@/features/studio/connect/Connect')) },
          { path: 'research', ...page(() => import('@/pages/studio/StudioProductionPage')) },
          { path: 'branches', ...page(() => import('@/pages/studio/StudioProductionPage')) },
          { path: 'analytics', ...page(() => import('@/pages/studio/StudioAnalyticsPage')) },
          { path: 'opportunities', ...page(() => import('@/pages/studio/StudioOpportunitiesPage')) },
          { path: 'archive', ...page(() => import('@/pages/studio/StudioArchivePage')) },
          { path: 'settings', ...page(() => import('@/pages/studio/StudioSettingsPage')) },
        ],
      },

      { path: '*', ...page(() => import('@/pages/system/NotFoundPage')) },
    ],
  },
]

export const createAppRouter = () => createBrowserRouter(routes)
