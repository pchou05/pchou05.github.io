/* Shared helpers for all style concepts:
   - videos only play while on screen (saves bandwidth + CPU)
   - simple lightbox for anything with [data-lightbox]
   - reveal-on-scroll for [data-reveal]
   - cursor-follow reveal for .portrait (line art -> photo) */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Play/pause videos based on visibility
const vidObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && !reduceMotion) v.play().catch(() => {});
    else v.pause();
  });
}, { threshold: 0.25 });
document.querySelectorAll('video[data-autoplay]').forEach((v) => {
  v.muted = true; v.loop = true; v.playsInline = true;
  vidObs.observe(v);
});

// Reveal on scroll
const revObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); revObs.unobserve(e.target); }
  });
}, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });
document.querySelectorAll('[data-reveal]').forEach((el, i) => {
  el.style.setProperty('--d', `${(i % 4) * 80}ms`);
  revObs.observe(el);
});

// Lightbox
const lb = document.createElement('div');
lb.className = 'lightbox';
lb.innerHTML = '<button class="lightbox-close" aria-label="Close">&times;</button><img alt=""><p></p>';
document.body.appendChild(lb);
const lbImg = lb.querySelector('img');
const lbCap = lb.querySelector('p');
const closeLb = () => lb.classList.remove('open');
lb.addEventListener('click', closeLb);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLb(); });
document.querySelectorAll('[data-lightbox]').forEach((el) => {
  el.addEventListener('click', () => {
    const img = el.querySelector('img');
    lbImg.src = el.dataset.lightbox || img.src;
    lbImg.alt = img.alt;
    lbCap.textContent = el.dataset.caption || img.alt;
    lb.classList.add('open');
  });
});

// Portrait reveal: a soft circle following the pointer uncovers the photo
document.querySelectorAll('.portrait').forEach((p) => {
  const move = (x, y) => {
    const r = p.getBoundingClientRect();
    p.style.setProperty('--mx', `${x - r.left}px`);
    p.style.setProperty('--my', `${y - r.top}px`);
  };
  p.addEventListener('pointermove', (e) => { move(e.clientX, e.clientY); p.classList.add('revealing'); });
  p.addEventListener('pointerleave', () => p.classList.remove('revealing'));
});

export { reduceMotion };
