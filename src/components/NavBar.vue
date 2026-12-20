<template>
  <a class="skip-link" href="#main-content">본문으로 이동</a>
  <header class="site-header">
    <nav class="navbar" aria-label="주 메뉴">
      <RouterLink class="brand" :to="{ name: 'Landing' }"><span class="brand-mark" aria-hidden="true">S</span>StayScope</RouterLink>
      <div class="nav-links">
        <RouterLink :to="{ name: 'Landing' }">홈</RouterLink>
        <RouterLink :to="{ name: 'ItemsList' }">항목 탐색</RouterLink>
        <RouterLink :to="{ name: 'Insights' }">대시보드</RouterLink>
        <RouterLink :to="{ name: 'PostsList' }">게시글</RouterLink>
      </div>
    </nav>
  </header>
</template>

<script setup>
import { RouterLink } from 'vue-router'
</script>
