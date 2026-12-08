---
title: "Molten Garage"
seoTitle: "Molten Garage | Unroot Design"
seoDescription: "Molten Garage · Our own product · Modular 3D printable toy trucks"
slug: molten-garage
liveUrl: "https://moltengarage.com/"
next: "dreamie"
client: "Our own product"
year: "2026"
order: 99
tags: ["product-design", "3d-design", "website-design", "website-development"]
cardDescription: "Our own product: one truck, 8 swappable modules, 256 trucks you print at home."
fullPage: true
video: "/cms/mg-gen2-360.mp4"
cover: "/cms/mg-site-poster.webp"
ogImage: "/images/og-molten-garage.jpg"
coverAlt: "Molten Garage website: build your truck, print it at home"
---
<p style="display:inline-block;padding:6px 12px;background:#efeaff;color:#5b3fd6;font-size:.9rem;margin:0 0 8px">Our own product</p>

**One truck, 8 swappable modules, 256 trucks you print at home.** Toy truck files that print on any 3D printer, with no supports, glue or screws, and a website that explains them to beginners.

<video src="/cms/mg-2.mp4" poster="/cms/mg-2-poster.webp" muted loop playsinline autoplay preload="metadata"></video>

*The first screen of moltengarage.com*

- **256** different trucks from 8 modules today (65,536 planned with options C and D)
- **24** parts, all printed flat: no supports
- **Under 9 h** print time, about 208 g PLA, 3 batches (one per color)

Role: product design, 3D, configurator, website design and development · Timeline: about 3 months · A side project

## The challenge

Most toy files you print at home need supports, glue, a multi-color printer or a lot of patience. Kids break the toy, and the print is over.

Adam started Molten Garage as a side project to make something AI can't copy yet: a real toy kids play with offline. Putting the truck together, taking it apart and snapping it back trains their fine motor skills. Instead of buying a truck in a store, parents download the files, pick the modules and colors, and print it at home, so every truck is their own. When a part breaks, they print it again.

The truck had to print on any printer, even a small one, go together by hand and survive a kid.

## Decision 1: 8 modules that swap

Cab, bed, hood, front and rear bumpers, tires, rims and chassis. Each comes in options A and B, so one set of files makes 256 trucks. Swap one module, get a different truck. Options C and D are planned.

<video src="/cms/mg-4.mp4" poster="/cms/mg-4.webp" muted loop playsinline autoplay preload="metadata"></video>

*Step 1 on moltengarage.com: pick option A or B for each module, then the colors*

## Decision 2: every part prints flat

All 24 parts lie flat on the printer bed. No supports to break off, and each part is one color, so no AMS. A beginner with an A1 mini gets the same truck as someone with a big multi-color setup.

<video src="/cms/mg-1.mp4" poster="/cms/mg-1.webp" muted loop playsinline autoplay preload="metadata"></video>

*Step 2: the files hold all 24 parts, grouped by color and printed in one batch per color*

## Decision 3: drop it, snap it back

Parts press in and hold on their own: a press fit, no glue or screws. When the truck falls, it comes apart at the joints instead of breaking. You snap it back. If a part breaks, you print it again.

<video src="/cms/mg-9.mp4" poster="/cms/mg-9.webp" muted loop playsinline autoplay preload="metadata"></video>

*On impact the truck comes apart at the joints, by design*

<video src="/cms/mg-10.mp4" poster="/cms/mg-10.webp" muted loop playsinline autoplay preload="metadata"></video>

*A tire pressed onto a rim: no glue, no screws*

## Decision 4: from low-poly Gen 1 to Gen 2

Gen 1 was a free configurator with low-poly trucks. Gen 2 keeps the same modular system and makes the trucks rounder and more detailed. Every part was printed and tested again and again on the desk.

<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
<video src="/cms/mg-gen1.mp4" poster="/cms/mg-gen1.webp" muted loop playsinline autoplay preload="metadata" style="margin:0"></video>
<video src="/cms/mg-gen2-360.mp4" poster="/cms/mg-gen2-360.webp" muted loop playsinline autoplay preload="metadata" style="margin:0"></video>
</div>

*Gen 1 configurator, low-poly (left), and Gen 2 (right)*

<img src="https://moltengarage.com/media/prototypes.webp" alt="The desk with printed truck prototypes" loading="lazy" />

*The desk with prototypes*

## Decision 5: a website that explains printing to beginners

The website answers what a beginner asks before buying: will it fit my printer, do I need supports, how much filament, how long, will it survive my kid. Every term is explained the first time (supports, AMS, press fit, PLA). The 3D truck turns in the browser. Until the files are out, the website collects emails.

<video src="/cms/mg-site-scroll.mp4" poster="/cms/mg-site-poster.webp" muted loop playsinline autoplay preload="metadata"></video>

*The full page on desktop. See it live: [moltengarage.com](https://moltengarage.com/)*

<div style="display:grid;place-items:center;padding:clamp(32px,6vw,64px) 16px;background:#f3f1ee">
<video style="margin:0;width:min(300px,72%);border:6px solid #111;border-radius:30px;background:#111;box-shadow:0 24px 60px rgba(0,0,0,.18)" src="/cms/mg-site-scroll-mobile.mp4" poster="/cms/mg-site-poster-mobile.webp" muted loop playsinline autoplay preload="metadata"></video>
</div>

*The same page on a phone.*

## Scope, timeline, before and after

- **Scope:** product design of the trucks and modules, 3D models and print files, configurator (Gen 1 and Gen 2), logo and brand, website design and development, email signup.
- **Timeline:** about 3 months, from the first 3D models to the website. The website was designed and built in 4 days.
- **Before and after:** Gen 1 low-poly truck → Gen 2 truck.

<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
<video src="/cms/mg-gen1.mp4" poster="/cms/mg-gen1.webp" muted loop playsinline autoplay preload="metadata" style="margin:0"></video>
<video src="/cms/mg-gen2-360.mp4" poster="/cms/mg-gen2-360.webp" muted loop playsinline autoplay preload="metadata" style="margin:0"></video>
</div>

*Gen 1 configurator, low-poly (left), and Gen 2 (right)*

- **Built with:** Plasticity for the 3D models. The configurator was built with Claude (Vite + Three.js). The website: Vite, vanilla JavaScript, Three.js (the 3D truck turns in the browser), Lenis smooth scroll, on Cloudflare.

