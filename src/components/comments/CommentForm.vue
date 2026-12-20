<template>
  <form class="comment-form" novalidate @submit.prevent="submit">
    <label>댓글 내용
      <textarea v-model="content" rows="3" name="comment" required :maxlength="POST_LIMITS.comment" :disabled="saving" placeholder="함께 확인할 질문이나 추가 관찰" />
    </label>
    <p v-if="error" class="notice warning" role="alert">{{ error }}</p>
    <button class="button button-secondary" type="submit" :disabled="saving">{{ saving ? '저장 중…' : '댓글 등록' }}</button>
  </form>
</template>

<script setup>
import { ref } from 'vue'
import { POST_LIMITS, validateText } from '@/utils/posts.js'

const emit = defineEmits(['add'])
const content = ref('')
const saving = ref(false)
const error = ref('')

function submit() {
  if (saving.value) return
  try {
    const text = validateText(content.value, '댓글 내용', POST_LIMITS.comment)
    saving.value = true
    error.value = ''
    emit('add', text, (message = '') => {
      saving.value = false
      error.value = message
      if (!message) content.value = ''
    })
  } catch (cause) {
    error.value = cause.message
  }
}
</script>
