/**
 * Page UI module
 * Solid nav on scroll, scroll-reveal, gallery buttons, and videos that only
 * load and play while they are on screen.
 */

export function initNav(navId) {
    const nav = document.getElementById(navId);
    if (!nav) return;
    const update = () => nav.classList.toggle('solid', window.scrollY > window.innerHeight * 0.6);
    update();
    window.addEventListener('scroll', update, { passive: true });
}

export function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
        items.forEach(el => el.classList.add('visible'));
        return;
    }
    const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                io.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });
    items.forEach(el => io.observe(el));
}

export function initGalleries() {
    document.querySelectorAll('[data-gallery]').forEach(gallery => {
        const track = gallery.querySelector('.gallery-track');
        const slides = [...track.children];
        const current = () => {
            const left = track.scrollLeft;
            let best = 0;
            slides.forEach((s, i) => {
                if (Math.abs(s.offsetLeft - track.offsetLeft - left) < Math.abs(slides[best].offsetLeft - track.offsetLeft - left)) best = i;
            });
            return best;
        };
        const go = dir => {
            const i = (current() + dir + slides.length) % slides.length;
            track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft });
        };
        gallery.querySelector('.prev').addEventListener('click', () => go(-1));
        gallery.querySelector('.next').addEventListener('click', () => go(1));
        track.addEventListener('keydown', e => {
            if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
        });
    });
}

export function initLazyVideos() {
    const videos = document.querySelectorAll('video[data-autoplay]');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            const v = entry.target;
            if (entry.isIntersecting) {
                if (v.preload === 'none') v.preload = 'auto';
                if (!reduce) v.play().catch(() => {});
            } else {
                v.pause();
            }
        });
    }, { threshold: 0.25 });
    videos.forEach(v => {
        if (reduce) v.controls = true;
        io.observe(v);
    });
}
