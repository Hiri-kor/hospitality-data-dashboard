<template>
  <section v-if="!post" class="empty-state panel">
    <h1>게시글을 찾을 수 없습니다</h1><p>이 브라우저에 해당 주소의 게시글이 저장되어 있지 않습니다.</p>
    <RouterLink class="button" :to="{ name: 'PostsList' }">게시글 목록으로</RouterLink>
  </section>
  <section v-else class="article-shell">
    <RouterLink class="back-link" :to="{ name: 'PostsList' }">← 게시글 목록</RouterLink>
    <article class="panel post-detail">
      <p class="eyebrow">항목별 비교 기록</p><h1>{{ post.title }}</h1>
      <time class="muted" :datetime="post.createdAt">{{ fmtDate(post.createdAt) }}</time>
      <div class="post-context">
        <span>연결 항목</span>
        <RouterLink v-if="item" class="text-link" :to="{ name: 'ItemDetail', params: { itemId: item.id } }">{{ item.service_name ?? '이름 정보 없음' }} ↗</RouterLink>
        <span v-else class="muted">항목을 찾을 수 없습니다.</span>
      </div>
      <p class="preserve-text">{{ post.content }}</p>
      <figure v-if="isChartAttachment(post.attachment)" class="attached-chart">
        <img :src="post.attachment.dataUrl" :alt="post.attachment.title || '첨부 차트'" />
        <figcaption>{{ post.attachment.title }} · {{ post.attachment.filters }} · {{ fmtNumber(post.attachment.sampleSize) }}건 · {{ fmtDate(post.attachment.capturedAt) }}</figcaption>
      </figure>
    </article>
    <section class="panel post-detail">
      <h2>댓글 {{ post.comments.length }}개</h2>
      <ul v-if="post.comments.length" class="comment-list">
        <li v-for="comment in post.comments" :key="comment.id"><time class="muted" :datetime="comment.createdAt">{{ fmtDate(comment.createdAt) }}</time><p class="preserve-text">{{ comment.content }}</p></li>
      </ul>
      <CommentForm :key="post.id" @add="submitComment" />
    </section>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import CommentForm from '@/components/comments/CommentForm.vue'
import { fmtDate, fmtNumber } from '@/utils/format.js'
import { isChartAttachment } from '@/utils/posts.js'

const props = defineProps({ posts: { type: Array, required: true }, items: { type: Array, required: true } })
const emit = defineEmits(['add-comment'])
const route = useRoute()
const post = computed(() => props.posts.find((entry) => entry.id === String(route.params.postId)))
const item = computed(() => props.items.find((entry) => entry.id === post.value?.itemId))

function submitComment(content, finish) {
  emit('add-comment', { postId: post.value.id, content }, finish)
}
</script>
