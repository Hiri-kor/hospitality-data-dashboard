<template>
  <section class="panel chart-panel" :data-testid="testId" :data-chart-count="count">
    <header class="chart-panel-header">
      <div>
        <p class="chart-library">{{ library }}</p>
        <h2>{{ title }}</h2>
        <p class="muted chart-description">{{ description }}</p>
      </div>
      <div v-if="exportable" class="chart-actions">
        <button class="button button-secondary" type="button" @click="$emit('download')">PNG 다운로드</button>
        <button class="button button-secondary" type="button" @click="$emit('save')">글 첨부용 보관</button>
      </div>
    </header>
    <slot />
  </section>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  library: { type: String, required: true },
  description: { type: String, required: true },
  testId: { type: String, required: true },
  count: { type: Number, required: true },
  exportable: Boolean,
})
defineEmits(['download', 'save'])
</script>

<style scoped>
.chart-panel {
  min-width: 0;
  padding: clamp(1rem, 2.3vw, 1.6rem);
}
.chart-panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: .7rem 1rem;
  margin-bottom: 1rem;
}
.chart-library {
  color: #426d5e;
  font-size: .72rem;
  font-weight: 700;
  margin: 0 0 .25rem;
}
.chart-panel h2 {
  font-size: clamp(1.12rem, 2vw, 1.4rem);
  line-height: 1.3;
  margin: 0;
}
.chart-description {
  font-size: .84rem;
  line-height: 1.6;
  margin: .35rem 0 0;
}
.chart-actions {
  display: flex;
  flex-wrap: wrap;
  gap: .35rem;
}
.chart-actions .button {
  min-height: 2.16rem;
  padding: .3rem .58rem;
  font-size: .74rem;
}
</style>
