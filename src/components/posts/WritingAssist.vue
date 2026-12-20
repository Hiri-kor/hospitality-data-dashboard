<template>
  <section class="writing-assist" aria-label="AI 글쓰기 지원">
    <div class="assist-header">
      <div>
        <h2>AI 글쓰기 지원</h2>
        <p>비교 조건과 관찰 결과가 잘 드러나는지 초안을 점검합니다.</p>
      </div>
      <span v-if="availability?.mode === 'mock'" class="assist-badge">모의 응답</span>
    </div>

    <p v-if="availability?.mode === 'disabled'" class="assist-status">GMS 키를 설정하면 AI 글쓰기 지원을 사용할 수 있습니다.</p>
    <p v-else-if="statusError" class="assist-status">AI 기능 상태를 확인할 수 없습니다.</p>
    <p v-else class="assist-status">요청 시 제목과 본문이 AI에 전달됩니다.</p>
    <button
      type="button"
      class="button button-secondary"
      :disabled="!validDraft || sending || availability?.mode === 'disabled'"
      @click="suggest"
    >{{ sending ? '제안을 받는 중…' : 'AI 글쓰기 제안 요청' }}</button>

    <p v-if="error" class="assist-error" role="alert">{{ error }}</p>
    <div v-if="suggestion" class="suggestion" data-testid="writing-suggestion" aria-live="polite">
      <h3>작성 피드백</h3>
      <ul><li v-for="(line, index) in suggestion.feedback" :key="index">{{ line }}</li></ul>
      <p v-if="stale" class="assist-error">요청한 뒤 초안이 바뀌었습니다. 현재 초안으로 다시 요청해 주세요.</p>

      <h3>전후 비교</h3>
      <p class="diff-legend"><del>삭제</del> <ins>추가</ins></p>
      <div v-for="entry in comparedFields" :key="entry.label" class="diff-field">
        <h4>{{ entry.label }}</h4>
        <div class="diff-text">
          <template v-for="(part, index) in entry.parts" :key="index">
            <ins v-if="part.added">{{ part.value }}</ins><del v-else-if="part.removed">{{ part.value }}</del><span v-else>{{ part.value }}</span>
          </template>
        </div>
      </div>
      <button type="button" class="button" :disabled="stale || !changed" @click="apply">수정안 적용</button>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { diffWordsWithSpace } from 'diff'
import { getGmsStatus, requestWritingSuggestion, WRITING_LIMITS } from '@/api/gms.js'

const props = defineProps({
  title: { type: String, default: '' },
  content: { type: String, default: '' },
})
const emit = defineEmits(['apply'])
const availability = ref(null)
const statusError = ref(false)
const sending = ref(false)
const error = ref('')
const suggestion = ref(null)
const original = ref(null)
const originalInput = ref(null)
const lifecycle = new AbortController()

const draft = computed(() => ({ title: props.title.trim(), content: props.content.trim() }))
const validDraft = computed(() => Object.keys(WRITING_LIMITS).every((field) => (
  draft.value[field].length > 0 && draft.value[field].length <= WRITING_LIMITS[field]
)))
const stale = computed(() => originalInput.value && (
  originalInput.value.title !== props.title || originalInput.value.content !== props.content
))
const changed = computed(() => suggestion.value && original.value && (
  original.value.title !== suggestion.value.title || original.value.content !== suggestion.value.content
))
const comparedFields = computed(() => suggestion.value ? [
  { label: '제목', parts: diffWordsWithSpace(original.value.title, suggestion.value.title) },
  { label: '본문', parts: diffWordsWithSpace(original.value.content, suggestion.value.content) },
] : [])

onMounted(async () => {
  try {
    availability.value = await getGmsStatus({ signal: lifecycle.signal })
  } catch {
    if (!lifecycle.signal.aborted) statusError.value = true
  }
})
onBeforeUnmount(() => lifecycle.abort())

async function suggest() {
  if (!validDraft.value || sending.value || availability.value?.mode === 'disabled') return
  original.value = draft.value
  originalInput.value = { title: props.title, content: props.content }
  sending.value = true
  suggestion.value = null
  error.value = ''
  try {
    suggestion.value = await requestWritingSuggestion(original.value, { signal: lifecycle.signal })
  } catch (cause) {
    if (!lifecycle.signal.aborted) error.value = cause.message
  } finally {
    sending.value = false
  }
}

function apply() {
  if (!suggestion.value || stale.value || !changed.value) return
  emit('apply', { title: suggestion.value.title, content: suggestion.value.content })
  suggestion.value = null
  original.value = null
  originalInput.value = null
}
</script>

<style scoped>
.writing-assist { border: 1px solid #dbe5dd; border-radius: 1rem; padding: 1rem 1.15rem; background: #f6f9f3; }
.assist-header { display: flex; align-items: start; justify-content: space-between; gap: .75rem; }
.assist-header h2, .suggestion h3, .diff-field h4 { margin: 0 0 .35rem; font-size: 1rem; }
.assist-header p, .assist-status { margin: 0 0 .65rem; color: #4d6258; font-size: .88rem; }
.assist-badge { padding: .2rem .5rem; border-radius: 1rem; background: #d8ed98; color: #234134; font-size: .76rem; white-space: nowrap; }
.assist-error { margin-block: .65rem; color: #8d2424; }
.suggestion { display: grid; gap: .65rem; margin-top: 1rem; }
.suggestion ul { margin: 0; padding-inline-start: 1.2rem; }
.suggestion .button { justify-self: start; }
.diff-legend { display: flex; gap: .65rem; margin: 0; font-size: .82rem; }
.diff-field { padding: .75rem; background: white; border: 1px solid #dbe5dd; border-radius: .6rem; }
.diff-text { white-space: pre-wrap; overflow-wrap: anywhere; }
ins { background: #d9eee0; color: #17472b; text-decoration: underline; }
del { background: #fae4e2; color: #8b262d; }
</style>
