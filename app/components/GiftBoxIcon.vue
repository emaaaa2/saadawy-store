<template>
  <!-- A gift box: every few seconds it shakes, its lid opens, a star comes out, and it closes.
       --gift-fill is the color behind it (so the lid and box hide what is behind them), --gift-star the star's. -->
  <svg
    viewBox="0 0 24 24"
    class="gift overflow-visible"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path class="gift-face" d="M4.6 11.3h14.8v7.6a1.6 1.6 0 0 1-1.6 1.6H6.2a1.6 1.6 0 0 1-1.6-1.6ZM12 11.3v9.2" />
    <g class="gift-lid">
      <rect class="gift-face" x="3" y="7.5" width="18" height="3.8" rx="1" />
      <path d="M12 7.5c-3 0-5-1.2-4.7-2.9.3-1.7 3.2-1.6 4.7 2.9 1.5-4.5 4.4-4.6 4.7-2.9.3 1.7-1.7 2.9-4.7 2.9Z" />
    </g>
    <path
      class="gift-star"
      stroke="none"
      d="m10 5.2 1.3 2.9 3.2.3-2.4 2.1.7 3.1-2.8-1.6-2.8 1.6.7-3.1-2.4-2.1 3.2-.3Z"
    />
  </svg>
</template>

<style scoped>
.gift-face {
  fill: var(--gift-fill, none);
}
.gift-star {
  fill: var(--gift-star, currentColor);
}

/* One 5-second round shared by the box, its lid and the star. Keep the name inside "animation":
   the build's CSS minifier turns a nameless one into "animation: none". */
.gift {
  transform-origin: 50% 85%;
  animation: gift-shake 5s ease-in-out 1.5s infinite both;
}
.gift-lid {
  transform-origin: 21px 11.3px;
  animation: gift-lid 5s ease-in-out 1.5s infinite both;
}
.gift-star {
  transform-origin: 10px 9.5px;
  animation: gift-star 5s ease-in-out 1.5s infinite both;
}
@keyframes gift-shake {
  0%, 12%, 100% { transform: rotate(0); }
  3% { transform: rotate(-9deg); }
  6% { transform: rotate(8deg); }
  9% { transform: rotate(-5deg); }
}
@keyframes gift-lid {
  0%, 12%, 56%, 100% { transform: rotate(0); }
  20% { transform: translate(2px, -1px) rotate(38deg); }
  24%, 46% { transform: translate(2px, -1px) rotate(32deg); }
}
@keyframes gift-star {
  0%, 17% { transform: translateY(1px) scale(0.2); opacity: 0; }
  26%, 40% { transform: translate(-4.5px, -5.5px) scale(1); opacity: 1; }
  49%, 100% { transform: translateY(1px) scale(0.2); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .gift,
  .gift-lid {
    animation: none;
  }
  .gift-star {
    display: none;
  }
}
</style>
