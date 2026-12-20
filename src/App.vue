<template>
  <NavBar />
  <main id="main-content" class="container">
    <LoadingSpinner v-if="status === 'loading'" message="숙박·서비스 데이터를 불러오는 중입니다." />
    <section v-else-if="status === 'error'" class="empty-state panel" role="alert">
      <h1>데이터를 불러오지 못했습니다</h1>
      <p>{{ error }}</p>
      <button type="button" class="button" @click="load">다시 시도</button>
    </section>
    <template v-else>
      <p v-if="storageError" class="notice warning" role="status">{{ storageError }}</p>
      <p v-if="snapshotStatus && activeRoute.name === 'Insights'" class="notice" role="status">{{ snapshotStatus }}</p>
      <RouterView v-slot="{ Component, route }">
        <component
          :is="Component"
          v-bind="viewBindings(route.name)"
        />
      </RouterView>
    </template>
  </main>
  <footer class="site-footer"><span>StayScope</span> <span>샘플 데이터</span></footer>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import NavBar from '@/components/NavBar.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { loadHospitality } from '@/api/hospitality.js'
import { addPostComment, createStoredPost, readPosts, savePosts, STORAGE_KEY } from '@/utils/posts.js'

const router = useRouter()
const activeRoute = useRoute()
const items = shallowRef([])
const posts = shallowRef([])
const snapshots = shallowRef([])
const status = ref('loading')
const error = ref('')
const storageError = ref('')
const snapshotStatus = ref('')
let snapshotTimer

async function load() {
  status.value = 'loading'
  try {
    const result = await loadHospitality()
    items.value = result.items
    status.value = 'ready'
  } catch (cause) {
    error.value = cause.message
    status.value = 'error'
  }
}

function refreshPosts() {
  try {
    posts.value = readPosts(window.localStorage)
    storageError.value = ''
  } catch (cause) {
    storageError.value = cause.message
  }
}

function syncPosts(event) {
  if (event.key === STORAGE_KEY || event.key === null) refreshPosts()
}

onMounted(() => {
  refreshPosts()
  window.addEventListener('storage', syncPosts)
  load()
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', syncPosts)
  clearTimeout(snapshotTimer)
})

async function commitPosts(change) {
  function commit() {
    const storage = window.localStorage
    const { next, record } = change(readPosts(storage))
    savePosts(storage, next)
    posts.value = next
    storageError.value = ''
    return record
  }

  return navigator.locks?.request(STORAGE_KEY, commit) ?? commit()
}

async function createPost(draft, finish) {
  try {
    if (!items.value.some((item) => item.id === draft.itemId)) throw new Error('연결할 항목을 찾을 수 없습니다.')
    const post = await commitPosts((current) => createStoredPost(current, draft))
    finish()
    await router.push({ name: 'PostDetail', params: { postId: post.id } })
  } catch (cause) {
    finish(cause.message || '게시글 저장에 실패했습니다.')
  }
}

async function addComment(comment, finish) {
  try {
    await commitPosts((current) => addPostComment(current, comment))
    finish()
  } catch (cause) {
    finish(cause.message || '댓글 저장에 실패했습니다.')
  }
}

function saveSnapshot(snapshot) {
  snapshots.value = [snapshot, ...snapshots.value.filter((entry) => entry.id !== snapshot.id)].slice(0, 6)
  snapshotStatus.value = `‘${snapshot.title}’을 글에 첨부할 차트로 보관했습니다.`
  clearTimeout(snapshotTimer)
  snapshotTimer = setTimeout(() => { snapshotStatus.value = '' }, 4500)
}

function viewBindings(name) {
  const articleData = { items: items.value, posts: posts.value }
  if (name === 'PostWrite') return { items: items.value, snapshots: snapshots.value, onCreatePost: createPost }
  if (name === 'PostDetail') return { ...articleData, onAddComment: addComment }
  if (name === 'PostsList') return articleData
  if (name === 'Insights') return { items: items.value, onSaveSnapshot: saveSnapshot }
  if (['Landing', 'ItemsList', 'ItemDetail'].includes(name)) return { items: items.value }
  return {}
}
</script>
