/**
 * Small confetti burst for a completed focus session.
 * Pieces are plain DOM nodes styled by `.confetti-piece` in index.css.
 * They remove themselves after the animation ends.
 */
export function confetti() {
  const colors = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#3b82f6'];
  for (let i = 0; i < 60; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = Math.random() * 100 + 'vw';
    el.style.background = colors[Math.floor(Math.random() * colors.length)];
    el.style.animationDelay = Math.random() * 0.4 + 's';
    el.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }
}
