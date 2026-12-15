<script setup lang="ts">
import BrandMark from './BrandMark.vue'

// Il "cancello" di Cardinal: riquadro di vetro con gli angoli del colore di sistema,
// marchio, riga da terminale, titolo e il modulo nello slot. Usato da accesso e registrazione.
defineProps<{ title: string; lead?: string; log: string }>()
</script>

<template>
  <section class="gate">
    <div class="gate-box">
      <span class="corner tl" aria-hidden="true"></span>
      <span class="corner tr" aria-hidden="true"></span>
      <span class="corner bl" aria-hidden="true"></span>
      <span class="corner br" aria-hidden="true"></span>

      <div class="gate-brand">
        <BrandMark />
        <span class="gate-word">WatchNote</span>
      </div>
      <pre class="gate-log mono" aria-hidden="true"><span>system call</span>
<span class="hi cur">{{ log }}</span></pre>

      <header class="gate-head">
        <h1 class="gate-title">{{ title }}</h1>
        <p v-if="lead" class="gate-lead">{{ lead }}</p>
      </header>

      <slot />
    </div>
  </section>
</template>

<style>
/* Non scoped: vale anche per i campi che accesso e registrazione mettono nello slot */
.gate {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: calc(env(safe-area-inset-top) + 16px) 16px calc(env(safe-area-inset-bottom) + 16px);
}

.gate-box {
  position: relative;
  width: min(420px, 100%);
  display: grid;
  gap: 18px;
  padding: 30px 28px 24px;
  background: rgba(14, 15, 32, calc(var(--glass-a) + .05));
  -webkit-backdrop-filter: blur(var(--blur)) saturate(140%);
  backdrop-filter: blur(var(--blur)) saturate(140%);
  border: 1px solid var(--edge-soft);
  box-shadow: 0 30px 80px -30px rgba(0, 0, 0, .8), 0 0 60px -20px color-mix(in srgb, var(--accent) 35%, transparent);
  animation: gate-in .55s cubic-bezier(.2, .8, .2, 1) both;
}

@keyframes gate-in {
  from {
    opacity: 0;
    transform: translateY(10px) scale(.98);
  }
}

.gate .corner {
  position: absolute;
  width: 16px;
  height: 16px;
  border: 0 solid var(--accent);
  filter: drop-shadow(0 0 6px var(--glow));
}
.gate .corner.tl { left: -1px; top: -1px; border-left-width: 2px; border-top-width: 2px; }
.gate .corner.tr { right: -1px; top: -1px; border-right-width: 2px; border-top-width: 2px; }
.gate .corner.bl { left: -1px; bottom: -1px; border-left-width: 2px; border-bottom-width: 2px; }
.gate .corner.br { right: -1px; bottom: -1px; border-right-width: 2px; border-bottom-width: 2px; }

.gate-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.gate-brand .brand-mark {
  width: 36px;
  height: 36px;
}
.gate-word {
  font-weight: 600;
  font-size: 1.6rem;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: var(--ink);
  text-shadow: 0 0 18px var(--glow);
}

.gate-log {
  margin: -6px 0 0;
  font-size: .78rem;
  line-height: 1.7;
  color: var(--dim);
  white-space: pre-wrap;
}
.gate-log .hi {
  color: var(--ink);
}
.gate-log .cur::after {
  content: '▍';
  color: var(--accent);
  animation: gate-blink .8s steps(1) infinite;
}
@keyframes gate-blink {
  50% {
    opacity: 0;
  }
}

.gate-head {
  display: grid;
  gap: 6px;
}
.gate-title {
  margin: 0;
  font-size: 2.2rem;
  font-weight: 600;
  line-height: 1.05;
}
.gate-lead {
  margin: 0;
  color: color-mix(in srgb, var(--ink) 85%, var(--dim));
}

/* ---------- Modulo ---------- */
.gate .form {
  display: grid;
  gap: 14px;
}
.gate .field {
  display: grid;
  gap: 6px;
}
.gate .field-label {
  font-size: .78rem;
  color: var(--dim);
}
.gate .input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 12px;
  background: rgba(10, 11, 26, .45);
  border: 1px solid var(--edge-soft);
  border-radius: 4px;
  transition: border-color .15s, box-shadow .15s;
}
.gate .input-row:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent);
}
.gate .input-row-invalid {
  border-color: color-mix(in srgb, var(--danger) 70%, transparent);
}
.gate .input-row-valid {
  border-color: color-mix(in srgb, var(--ok) 70%, transparent);
}
.gate .input-icon,
.gate .input-check,
.gate .input-toggle svg {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
}
.gate .input-icon {
  color: var(--faint);
}
.gate .input-row:focus-within .input-icon {
  color: var(--accent);
}
.gate .input-check {
  color: var(--ok);
}
.gate .input-el {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 16px; /* niente zoom su iPhone */
}
.gate .input-el::placeholder {
  color: var(--faint);
}
.gate .input-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  margin-right: -6px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--faint);
  cursor: pointer;
}
.gate .input-toggle:hover {
  color: var(--ink);
}
.gate .mismatch {
  color: var(--danger);
  font-size: .78rem;
}
.gate .hint {
  color: var(--faint);
  font-size: .78rem;
}

.gate .forgot-row {
  display: flex;
  justify-content: flex-end;
  margin-top: -6px;
}
.gate .forgot-link {
  padding: 4px 6px;
  margin-right: -6px;
  border-radius: 4px;
  font-size: .875rem;
  color: var(--dim);
  text-decoration: none;
}
.gate .forgot-link:hover {
  color: var(--ink);
  background: rgba(231, 229, 247, .05);
}

.gate .submit-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 48px;
  margin-top: 4px;
  border: 1px solid var(--accent);
  border-radius: 4px;
  background: var(--accent);
  color: var(--on-accent);
  font: inherit;
  font-size: 1.0625rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 0 24px color-mix(in srgb, var(--accent) 35%, transparent);
  transition: filter .15s, transform .1s;
}
.gate .submit-btn:hover:not(:disabled) {
  filter: brightness(1.08);
}
.gate .submit-btn:active:not(:disabled) {
  transform: scale(.98);
}
.gate .submit-btn:disabled {
  opacity: .75;
  cursor: default;
}
.gate .spinner {
  width: 18px;
  height: 18px;
  border: 2px solid color-mix(in srgb, var(--on-accent) 35%, transparent);
  border-top-color: var(--on-accent);
  border-radius: 50%;
  animation: gate-spin .6s linear infinite;
}
@keyframes gate-spin {
  to {
    transform: rotate(360deg);
  }
}

.gate .footer-text {
  margin: 0;
  padding-top: 14px;
  border-top: 1px solid var(--edge-soft);
  text-align: center;
  font-size: .875rem;
  color: var(--dim);
}
.gate .footer-link {
  margin-left: 4px;
  color: var(--accent);
  font-weight: 600;
  text-decoration: none;
}
.gate .footer-link:hover {
  text-decoration: underline;
}

@media (max-width: 400px) {
  .gate-box {
    padding: 26px 20px 20px;
  }
  .gate-title {
    font-size: 2rem;
  }
}
</style>
