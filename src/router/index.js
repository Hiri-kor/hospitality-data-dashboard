import { createRouter, createWebHistory } from 'vue-router'
import LandingView from '@/views/LandingView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'Landing', component: LandingView },
    { path: '/items', name: 'ItemsList', component: () => import('@/views/items/ItemsListView.vue') },
    { path: '/items/:itemId', name: 'ItemDetail', component: () => import('@/views/items/ItemDetailView.vue') },
    { path: '/posts', name: 'PostsList', component: () => import('@/views/posts/PostsListView.vue') },
    { path: '/posts/:postId', name: 'PostDetail', component: () => import('@/views/posts/PostDetailView.vue') },
    { path: '/posts/:itemId/write', name: 'PostWrite', component: () => import('@/views/posts/PostWriteView.vue') },
    { path: '/insights', name: 'Insights', component: () => import('@/views/InsightsView.vue') },
    { path: '/:pathMatch(.*)*', name: 'NotFound', component: () => import('@/views/NotFoundView.vue') },
  ],
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? (_to.path === _from.path ? false : { top: 0 })
  },
})

export default router
