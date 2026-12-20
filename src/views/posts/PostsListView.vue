<template>
  <section>
    <header class="page-heading">
      <p class="eyebrow">항목별 비교 기록</p><h1>게시글</h1>
      <p class="muted">이 브라우저에 저장된 비교 조건과 관찰을 확인하세요.</p>
    </header>
    <div v-if="!posts.length" class="empty-state panel">
      <h2>아직 게시글이 없습니다</h2><p>비교할 항목을 찾아 첫 기록을 남겨보세요.</p>
      <RouterLink class="button" :to="{ name: 'ItemsList' }">항목 찾아보기 →</RouterLink>
    </div>
    <div v-else>
      <h2 class="results-heading">저장된 글 {{ fmtNumber(posts.length) }}개</h2>
      <ul class="post-list">
        <li v-for="post in posts" :key="post.id" class="panel">
          <RouterLink :to="{ name: 'PostDetail', params: { postId: post.id } }">
            <div><p class="muted">{{ names.get(post.itemId) ?? '연결된 항목 정보 없음' }}</p><h3>{{ post.title }}</h3></div>
            <div class="post-list-meta"><time :datetime="post.createdAt">{{ fmtDate(post.createdAt) }}</time><span v-if="post.comments.length">댓글 {{ post.comments.length }}</span><span aria-hidden="true">↗</span></div>
          </RouterLink>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { fmtDate, fmtNumber } from '@/utils/format.js'

const props = defineProps({ posts: { type: Array, required: true }, items: { type: Array, required: true } })
const names = computed(() => new Map(props.items.map((item) => [item.id, item.service_name])))
</script>
