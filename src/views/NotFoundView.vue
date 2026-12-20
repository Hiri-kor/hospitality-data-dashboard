<template>
  <section class="empty-state panel">
    <h1>페이지를 찾을 수 없습니다</h1>
    <p>주소를 확인하거나 홈에서 탐색을 다시 시작해 주세요.</p>
    <RouterLink class="button" :to="{ name: 'Landing' }">홈으로 이동</RouterLink>
  </section>
</template>

<script setup>
import { RouterLink } from 'vue-router'
</script>
