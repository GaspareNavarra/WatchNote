<script setup lang="ts">
import type { Titolo } from '../lib/titoliUi'
import { categoriaIcon, episodiLabel, progresso, statoColor, statoIcon } from '../lib/titoliUi'

defineProps<{ t: Titolo }>()
</script>

<template>
  <article class="title-card" :style="{ '--sc': statoColor[t.stato] }">
    <div class="poster">
      <img v-if="t.copertina" :src="t.copertina" alt="" class="poster-img" loading="lazy" />
      <div v-else class="poster-fallback">
        <i :class="categoriaIcon[t.categoria]"></i>
      </div>

      <span class="status-badge">
        <i :class="statoIcon[t.stato]"></i>
      </span>

      <div class="poster-overlay">
        <p class="card-title">{{ t.titolo }}</p>
        <p class="card-episodes mono">{{ episodiLabel(t) }}</p>
      </div>
    </div>

    <div class="progress-track">
      <div class="progress-fill" :style="{ width: `${progresso(t)}%` }"></div>
    </div>
  </article>
</template>

<style scoped>
/* Carta olografica: bordo sottile del colore dello stato, alone leggero, riflesso al passaggio */
.title-card {
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--sc) 55%, transparent);
  background: var(--deep);
  box-shadow: 0 0 18px color-mix(in srgb, var(--sc) 16%, transparent);
  overflow: hidden;
  cursor: pointer;
  transition: transform .25s cubic-bezier(.3, 1.3, .5, 1), box-shadow .25s, border-color .25s;
}

.title-card::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(115deg, transparent 35%, rgba(255, 255, 255, .14) 48%, color-mix(in srgb, var(--accent) 18%, transparent) 52%, transparent 65%);
  transform: translateX(-100%);
  transition: transform .7s ease;
}

@media (hover: hover) {
  .title-card:hover {
    transform: translateY(-3px);
    border-color: var(--sc);
    box-shadow: 0 10px 28px rgba(0, 0, 0, .45), 0 0 26px color-mix(in srgb, var(--sc) 35%, transparent);
  }
  .title-card:hover::after {
    transform: translateX(100%);
  }
}

.title-card:active {
  transform: scale(.98);
}

.poster {
  position: relative;
  aspect-ratio: 2 / 3;
  width: 100%;
  background: linear-gradient(160deg, color-mix(in srgb, var(--accent) 22%, var(--deep)), var(--void));
}

.poster-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.poster-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: color-mix(in srgb, var(--accent) 45%, transparent);
  font-size: 2.5rem;
}

.status-badge {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  width: 26px;
  height: 26px;
  border-radius: 999px;
  background: rgba(10, 11, 26, 0.72);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  border: 1px solid var(--sc);
  color: var(--sc);
  box-shadow: 0 0 10px color-mix(in srgb, var(--sc) 40%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.68rem;
}

.poster-overlay {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 1.6rem 0.6rem 0.55rem;
  background: linear-gradient(to top, rgba(10, 11, 26, 0.95) 0%, rgba(10, 11, 26, 0.6) 55%, transparent 100%);
}

.card-title {
  margin: 0;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-episodes {
  margin: 0.2rem 0 0;
  font-size: 0.68rem;
  color: var(--dim);
}

.progress-track {
  height: 3px;
  background: rgba(231, 229, 247, 0.08);
}

.progress-fill {
  height: 100%;
  background: var(--sc);
  box-shadow: 0 0 8px var(--sc);
}
</style>
