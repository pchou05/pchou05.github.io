/**
 * Main initialization module
 * Imports and initializes all site functionality
 */

import { initTypewriter } from './typewriter.js';
import { initBoidsPortrait } from './boids-portrait.js';
import { initNav, initReveal, initGalleries, initLazyVideos } from './ui.js';

// Hero title
const heroTitle = document.getElementById('hero-title');
initTypewriter(heroTitle, "Hello, I'm Patrick!", 100, 500);

// Boids portrait hero
initBoidsPortrait('boids-canvas', 'assets/boids-points.bin', 'boids-hint');

// Page UI
initNav('site-nav');
initReveal();
initGalleries();
initLazyVideos();
