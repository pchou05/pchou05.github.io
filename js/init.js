/**
 * Main initialization module
 * Imports and initializes all site functionality
 */

import { initTypewriter } from './typewriter.js';
import { initBoidsPortrait } from './boids-portrait.js';
import { initScrollAnimation } from './scroll-animation.js';

// Initialize typewriter effect
const heroTitle = document.getElementById('hero-title');
const titleText = "Hello, I'm Patrick!";
initTypewriter(heroTitle, titleText, 100, 500);

// Initialize boids portrait hero
initBoidsPortrait('boids-canvas', 'assets/boids-points.bin', 'boids-hint');

// Initialize scroll animation
initScrollAnimation();
