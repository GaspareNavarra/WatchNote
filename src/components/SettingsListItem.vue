<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    clickable?: boolean
    showChevron?: boolean
    ariaLabel?: string
  }>(),
  {
    clickable: true,
    showChevron: true,
  }
)
</script>

<template>
  <component
    :is="clickable ? 'button' : 'div'"
    :type="clickable ? 'button' : undefined"
    class="settings-row"
    :class="{ clickable }"
    :aria-label="ariaLabel ?? title"
  >
    <div class="icon-box"><slot name="icon" /></div>
    <div class="text">
      <div class="title">{{ title }}</div>
      <div v-if="subtitle" class="subtitle">{{ subtitle }}</div>
    </div>
    <div class="trailing">
      <slot name="trailing">
        <svg
          v-if="showChevron"
          class="chevron-icon"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
      </slot>
    </div>
  </component>
</template>

<style scoped>
.settings-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px 16px;
  min-height: 44px;
  border: none;
  border-bottom: 1px solid var(--hairline-border);
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  margin: 0;
}

.settings-row:last-child {
  border-bottom: none;
}

.settings-row.clickable {
  cursor: pointer;
  transition: background-color .15s;
}

.settings-row.clickable:hover {
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}

.settings-row.clickable:hover .chevron-icon {
  stroke: var(--accent);
  transform: translateX(2px);
}

.icon-box {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
  color: var(--accent);
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--accent) 25%, transparent));
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.text {
  flex: 1;
  min-width: 0;
}

.title {
  font-size: 16px;
  font-weight: 500;
}

.subtitle {
  font-size: 13px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.trailing {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.chevron-icon {
  stroke: var(--dim);
  transition: transform .15s, stroke .15s;
}
</style>
