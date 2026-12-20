<template>
  <p class="empty-state panel" role="status">{{ message }}</p>
</template>

<script setup>
defineProps({ message: { type: String, default: '불러오는 중...' } })
</script>
