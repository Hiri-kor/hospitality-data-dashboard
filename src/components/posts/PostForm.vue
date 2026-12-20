<template>
  <form class="panel write-form" novalidate @submit.prevent="submit">
    <div class="form-heading"><h2>비교 기록</h2><p class="muted">비교 조건, 관찰한 결과, 추가 확인 질문을 남겨보세요.</p></div>
    <label>제목
      <input v-model="title" name="title" required :maxlength="POST_LIMITS.title" :disabled="saving" placeholder="비교 결과가 드러나는 제목" @input="error = ''" />
    </label>
    <label>본문
      <textarea v-model="content" name="content" rows="8" required :maxlength="POST_LIMITS.content" :disabled="saving" placeholder="어떤 조건으로 비교했나요? 어떤 차이를 관찰했나요?" @input="error = ''" />
    </label>
    <p class="char-count">{{ content.length.toLocaleString('ko-KR') }} / {{ POST_LIMITS.content.toLocaleString('ko-KR') }}</p>
    <fieldset class="attachment-picker" :disabled="saving">
      <legend>차트 첨부 <small class="muted">선택 · 1장</small></legend>
      <template v-if="snapshots.length">
        <label class="sr-only" for="chart-attachment">보관한 차트</label>
        <select id="chart-attachment" v-model="attachmentId">
          <option value="">차트 선택</option>
          <option v-for="chart in snapshots" :key="chart.id" :value="chart.id">{{ chart.title }} · {{ chart.filters }} · {{ fmtNumber(chart.sampleSize) }}건 · {{ fmtDate(chart.capturedAt) }}</option>
        </select>
        <figure v-if="attachment" class="attached-chart">
          <img :src="attachment.dataUrl" :alt="attachment.title" />
          <figcaption>{{ attachment.filters }} · {{ fmtNumber(attachment.sampleSize) }}건 · {{ fmtDate(attachment.capturedAt) }}</figcaption>
          <button type="button" class="button button-secondary" @click="attachmentId = ''">차트 제거</button>
        </figure>
      </template>
      <p v-else class="muted">대시보드에서 차트를 보관하면 여기에 첨부할 수 있습니다.</p>
    </fieldset>
    <WritingAssist :title="title" :content="content" @apply="applyDraft" />
    <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
    <div class="form-actions">
      <button class="button" type="submit" :disabled="saving">{{ saving ? '저장 중…' : '게시글 등록' }}</button>
    </div>
  </form>
</template>

<script setup>
import { computed, ref } from 'vue'
import WritingAssist from '@/components/posts/WritingAssist.vue'
import { fmtDate, fmtNumber } from '@/utils/format.js'
import { POST_LIMITS, validateText } from '@/utils/posts.js'

const props = defineProps({ snapshots: { type: Array, required: true } })
const emit = defineEmits(['submit'])
const title = ref('')
const content = ref('')
const attachmentId = ref('')
const saving = ref(false)
const error = ref('')
const attachment = computed(() => props.snapshots.find((entry) => entry.id === attachmentId.value))

function applyDraft(draft) {
  if (saving.value) return
  title.value = draft.title
  content.value = draft.content
  error.value = ''
}

function submit() {
  if (saving.value) return
  try {
    const draft = {
      title: validateText(title.value, '제목', POST_LIMITS.title),
      content: validateText(content.value, '본문', POST_LIMITS.content),
      attachment: attachment.value,
    }
    error.value = ''
    saving.value = true
    emit('submit', draft, (message = '') => {
      saving.value = false
      error.value = message
    })
  } catch (cause) {
    error.value = cause.message
  }
}
</script>
