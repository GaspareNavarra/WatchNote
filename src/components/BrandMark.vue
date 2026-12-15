<template>
  <!-- Marchio di WatchNote in stile Cardinal: uno schermo con il play, del colore di sistema -->
  <svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="3.5" y="6" width="25" height="16.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5" />
    <path d="M13.5 10.6v7.2l6-3.6z" fill="currentColor" />
    <path d="M11 27h10M16 22.5V27" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
  </svg>
</template>

<style scoped>
.brand-mark {
  width: 30px;
  height: 30px;
  color: var(--accent);
  filter: drop-shadow(0 0 8px var(--glow));
}
</style>
