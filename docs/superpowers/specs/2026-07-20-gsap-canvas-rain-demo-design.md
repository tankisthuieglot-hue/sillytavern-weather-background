# GSAP Canvas Rain Demo Design

## Goal

Create an isolated visual prototype of a higher-quality rain effect before changing the SillyTavern extension. The prototype must demonstrate convincing, non-repetitive rainfall at a constant moderate intensity while keeping browser work independent from chat DOM updates.

## Scope

The first prototype contains only rain. It does not include clouds, lightning, interface controls, SillyTavern integration, or changing intensity. A later iteration may add a smooth weak-to-strong-to-weak cycle lasting approximately 45–70 seconds.

## Files and Runtime

The demo lives under `prototype/rain-canvas/` and consists of one HTML page, one stylesheet, and focused JavaScript modules for the particle model, Canvas renderer, and page entry point. It uses a single full-viewport `<canvas>` and loads GSAP Core from a public CDN for this prototype only. Production dependency packaging will be decided separately when the effect is integrated into the extension.

## Rendering Architecture

- One Canvas 2D context renders the entire rain scene.
- A fixed particle pool is allocated when the scene starts or the viewport size changes.
- GSAP's ticker drives a single render loop. Individual drops do not create DOM elements or independent browser animation loops.
- Each frame advances drop positions using elapsed time, clears the canvas, and redraws the pool.
- A drop that leaves the viewport is recycled above the canvas with newly randomized geometry. Recycling changes only JavaScript objects and never the page DOM.
- Canvas dimensions account for `devicePixelRatio`, capped at 2 to retain sharp lines without excessive fill cost on very dense mobile displays.

## Visual Model

Rain is divided into three depth layers:

1. Far rain uses many short, thin, dim drops moving relatively slowly.
2. Mid rain forms the main readable stream with broader variation in length and speed.
3. Near rain uses a small number of long, brighter, thicker streaks moving quickly past the viewer.

Every recycled drop receives randomized horizontal position, vertical start, length, width, opacity, speed, and a small deviation around the scene's shared wind angle. Lines use a restrained blue-gray tint and rounded ends. The background is a neutral near-black gradient so the rain can be judged without UI distractions.

The initial scene has a constant moderate intensity. Its density does not pulse or transition in this iteration.

## Lifecycle and Accessibility

- The canvas resizes with the viewport and rebuilds its particle pool for the new area.
- The page pauses rendering while hidden and resumes when visible.
- When `prefers-reduced-motion: reduce` is active, the scene renders one static frame and does not start the GSAP ticker.
- Cleanup removes the ticker callback and resize/visibility listeners.

## Performance Constraints

- Animation changes only Canvas pixels and in-memory particle data.
- No per-frame DOM writes, layout reads, filters, shadows, or particle element creation are allowed.
- Particle count scales with viewport area inside conservative minimum and maximum bounds; visual depth distribution remains the same at every size.
- Frame movement is time-based so the rain speed remains stable if frames are skipped.

## Verification

Automated tests cover deterministic particle construction, layer distribution, recycling bounds, viewport-based density, and reduced-motion behavior. A lightweight demo check verifies that the page loads, Canvas receives particles, resize works, and no particle DOM nodes are created. Visual acceptance is based on the user's inspection of the isolated demo before any extension integration begins.
