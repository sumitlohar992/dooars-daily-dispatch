import { Route as rootRouteImport } from './routes/__root'
import { Route as IndexRouteImport } from './routes/index'
import { Route as AdminRouteImport } from './routes/admin'
import { Route as AssistantRouteImport } from './routes/assistant'
import { Route as AuthRouteImport } from './routes/auth'
import { Route as CategoriesRouteImport } from './routes/categories'
import { Route as DashboardRouteImport } from './routes/dashboard'
import { Route as DownloadRouteImport } from './routes/download'
import { Route as LiveRouteImport } from './routes/live'
import { Route as ProfileRouteImport } from './routes/profile'
import { Route as ReelsRouteImport } from './routes/reels'
import { Route as SavedRouteImport } from './routes/saved'
import { Route as SearchRouteImport } from './routes/search'
import { Route as SettingsRouteImport } from './routes/settings'
import { Route as TermsRouteImport } from './routes/terms'
import { Route as UploadRouteImport } from './routes/upload'
import { Route as ArticleIdRouteImport } from './routes/article.$id'
import { Route as ApiPublicAiRouteImport } from './routes/api/public/ai'
import { Route as ApiPublicCronGoogleNewsRouteImport } from './routes/api/public/cron/google-news'

const IndexRoute = IndexRouteImport.update({ id: '/', path: '/', getParentRoute: () => rootRouteImport } as any)
const AdminRoute = AdminRouteImport.update({ id: '/admin', path: '/admin', getParentRoute: () => rootRouteImport } as any)
const AssistantRoute = AssistantRouteImport.update({ id: '/assistant', path: '/assistant', getParentRoute: () => rootRouteImport } as any)
const AuthRoute = AuthRouteImport.update({ id: '/auth', path: '/auth', getParentRoute: () => rootRouteImport } as any)
const CategoriesRoute = CategoriesRouteImport.update({ id: '/categories', path: '/categories', getParentRoute: () => rootRouteImport } as any)
const DashboardRoute = DashboardRouteImport.update({ id: '/dashboard', path: '/dashboard', getParentRoute: () => rootRouteImport } as any)
const DownloadRoute = DownloadRouteImport.update({ id: '/download', path: '/download', getParentRoute: () => rootRouteImport } as any)
const LiveRoute = LiveRouteImport.update({ id: '/live', path: '/live', getParentRoute: () => rootRouteImport } as any)
const ProfileRoute = ProfileRouteImport.update({ id: '/profile', path: '/profile', getParentRoute: () => rootRouteImport } as any)
const ReelsRoute = ReelsRouteImport.update({ id: '/reels', path: '/reels', getParentRoute: () => rootRouteImport } as any)
const SavedRoute = SavedRouteImport.update({ id: '/saved', path: '/saved', getParentRoute: () => rootRouteImport } as any)
const SearchRoute = SearchRouteImport.update({ id: '/search', path: '/search', getParentRoute: () => rootRouteImport } as any)
const SettingsRoute = SettingsRouteImport.update({ id: '/settings', path: '/settings', getParentRoute: () => rootRouteImport } as any)
const TermsRoute = TermsRouteImport.update({ id: '/terms', path: '/terms', getParentRoute: () => rootRouteImport } as any)
const UploadRoute = UploadRouteImport.update({ id: '/upload', path: '/upload', getParentRoute: () => rootRouteImport } as any)
const ArticleIdRoute = ArticleIdRouteImport.update({ id: '/article/$id', path: '/article/$id', getParentRoute: () => rootRouteImport } as any)
const ApiPublicAiRoute = ApiPublicAiRouteImport.update({ id: '/api/public/ai', path: '/api/public/ai', getParentRoute: () => rootRouteImport } as any)
const ApiPublicCronGoogleNewsRoute = ApiPublicCronGoogleNewsRouteImport.update({ id: '/api/public/cron/google-news', path: '/api/public/cron/google-news', getParentRoute: () => rootRouteImport } as any)

export interface FileRoutesByFullPath {
  '/': typeof IndexRoute; '/admin': typeof AdminRoute; '/assistant': typeof AssistantRoute; '/auth': typeof AuthRoute; '/categories': typeof CategoriesRoute; '/dashboard': typeof DashboardRoute; '/download': typeof DownloadRoute; '/live': typeof LiveRoute; '/profile': typeof ProfileRoute; '/reels': typeof ReelsRoute; '/saved': typeof SavedRoute; '/search': typeof SearchRoute; '/settings': typeof SettingsRoute; '/terms': typeof TermsRoute; '/upload': typeof UploadRoute; '/article/$id': typeof ArticleIdRoute; '/api/public/ai': typeof ApiPublicAiRoute; '/api/public/cron/google-news': typeof ApiPublicCronGoogleNewsRoute
}
export interface FileRoutesByTo extends FileRoutesByFullPath {}
export interface FileRoutesById {
  __root__: typeof rootRouteImport; '/': typeof IndexRoute; '/admin': typeof AdminRoute; '/assistant': typeof AssistantRoute; '/auth': typeof AuthRoute; '/categories': typeof CategoriesRoute; '/dashboard': typeof DashboardRoute; '/download': typeof DownloadRoute; '/live': typeof LiveRoute; '/profile': typeof ProfileRoute; '/reels': typeof ReelsRoute; '/saved': typeof SavedRoute; '/search': typeof SearchRoute; '/settings': typeof SettingsRoute; '/terms': typeof TermsRoute; '/upload': typeof UploadRoute; '/article/$id': typeof ArticleIdRoute; '/api/public/ai': typeof ApiPublicAiRoute; '/api/public/cron/google-news': typeof ApiPublicCronGoogleNewsRoute
}
export interface FileRouteTypes {
  fileRoutesByFullPath: FileRoutesByFullPath
  fullPaths: keyof FileRoutesByFullPath
  fileRoutesByTo: FileRoutesByTo
  to: keyof FileRoutesByTo
  id: keyof FileRoutesById
  fileRoutesById: FileRoutesById
}
export interface RootRouteChildren {
  IndexRoute: typeof IndexRoute; AdminRoute: typeof AdminRoute; AssistantRoute: typeof AssistantRoute; AuthRoute: typeof AuthRoute; CategoriesRoute: typeof CategoriesRoute; DashboardRoute: typeof DashboardRoute; DownloadRoute: typeof DownloadRoute; LiveRoute: typeof LiveRoute; ProfileRoute: typeof ProfileRoute; ReelsRoute: typeof ReelsRoute; SavedRoute: typeof SavedRoute; SearchRoute: typeof SearchRoute; SettingsRoute: typeof SettingsRoute; TermsRoute: typeof TermsRoute; UploadRoute: typeof UploadRoute; ArticleIdRoute: typeof ArticleIdRoute; ApiPublicAiRoute: typeof ApiPublicAiRoute; ApiPublicCronGoogleNewsRoute: typeof ApiPublicCronGoogleNewsRoute
}
declare module '@tanstack/react-router' {
  interface FileRoutesByPath {
    '/reels': { id: '/reels'; path: '/reels'; fullPath: '/reels'; preLoaderRoute: typeof ReelsRouteImport; parentRoute: typeof rootRouteImport }
  }
}
const rootRouteChildren: RootRouteChildren = {
  IndexRoute, AdminRoute, AssistantRoute, AuthRoute, CategoriesRoute, DashboardRoute, DownloadRoute, LiveRoute, ProfileRoute, ReelsRoute, SavedRoute, SearchRoute, SettingsRoute, TermsRoute, UploadRoute, ArticleIdRoute, ApiPublicAiRoute, ApiPublicCronGoogleNewsRoute,
}
export const routeTree = rootRouteImport._addFileChildren(rootRouteChildren)._addFileTypes<FileRouteTypes>()
import type { getRouter } from './router.tsx'
import type { startInstance } from './start.ts'
declare module '@tanstack/react-start' {
  interface Register { ssr: true; router: Awaited<ReturnType<typeof getRouter>>; config: Awaited<ReturnType<typeof startInstance.getOptions>> }
}
