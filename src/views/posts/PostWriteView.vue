<template>
  <section v-if="!item" class="empty-state panel">
    <h1>연결할 항목을 찾을 수 없습니다</h1>
    <p>항목을 연 다음 그 항목에서 비교 기록을 작성해 주세요.</p>
    <RouterLink class="button" :to="{ name: 'ItemsList' }">항목 탐색</RouterLink>
  </section>
  <section v-else>
    <RouterLink class="back-link" :to="{ name: 'ItemDetail', params: { itemId: item.id } }">← 항목 상세</RouterLink>
    <header class="page-heading"><p class="eyebrow">항목별 비교 기록</p><h1>게시글 작성</h1><p class="muted">등록한 글은 이 브라우저에 저장됩니다.</p></header>
    <div class="write-layout">
      <div class="write-reference"><h2>참조 항목</h2><ItemCard :item="item" :link="false" /></div>
      <PostForm :key="item.id" :snapshots="snapshots" @submit="save" />
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import ItemCard from '@/components/items/ItemCard.vue'
import PostForm from '@/components/posts/PostForm.vue'

const props = defineProps({
  items: { type: Array, required: true },
  snapshots: { type: Array, required: true },
})
const emit = defineEmits(['create-post'])
const route = useRoute()
const item = computed(() => props.items.find((entry) => entry.id === String(route.params.itemId)))

function save(draft, finish) {
  emit('create-post', { ...draft, itemId: item.value.id }, finish)
}
</script>
