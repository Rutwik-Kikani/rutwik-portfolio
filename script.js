/* =========================================================
   RUTWIK KIKANI — script.js
   Vanilla JS + GSAP/ScrollTrigger + Lenis. See BUILD-PLAN.md §19–23
   ========================================================= */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const isMobile = () => innerWidth < 900;

  /* ---------- Rolling-text buttons: duplicate the label for the hover roll ---------- */
  $$(".roll > span[data-text]").forEach(sp => {
    const t = sp.dataset.text;
    sp.innerHTML = `<span class="roll__in"><span>${t}</span><span aria-hidden="true">${t}</span></span>`;
  });

  /* ---------- Safety net: if the CDN fails, show a static page ---------- */
  function staticFallback() {
    document.body.classList.remove("is-loading");
    const p = $(".preloader"); if (p) p.classList.add("is-done");
    $$(".mission__text .w").forEach(w => (w.style.opacity = 1));
  }
  if (!window.gsap || !window.ScrollTrigger) { staticFallback(); utilities(); return; }

  gsap.registerPlugin(ScrollTrigger);

  /* =========================================================
     TEXT SPLITTING (keeps inline elements like <i>, <em>, <span.ul>)
     ========================================================= */
  function splitWords(root, { chars = false } = {}) {
    root.setAttribute("aria-label", root.textContent.replace(/\s+/g, " ").trim());
    const walk = node => {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(tok => {
            if (!tok) return;
            if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span");
            w.className = "w"; w.setAttribute("aria-hidden", "true");
            w.style.display = "inline-block";
            if (chars) {
              [...tok].forEach(ch => { const c = document.createElement("span"); c.className = "c"; c.textContent = ch; w.appendChild(c); });
            } else {
              const wi = document.createElement("span"); wi.className = "wi"; wi.style.display = "inline-block"; wi.textContent = tok; w.appendChild(wi);
            }
            frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) walk(child);
      });
    };
    walk(root);
    return root;
  }

  /* =========================================================
     LENIS
     ========================================================= */
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, syncTouch: false });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
    window.lenis = lenis;
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
    const id = a.getAttribute("href"); if (id.length < 2 && id !== "#top") return;
    const el = id === "#top" ? document.body : $(id); if (!el) return;
    e.preventDefault();
    lenis ? lenis.scrollTo(el, { duration: 1.6 }) : el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }));

  /* =========================================================
     BACKGROUND CLIPS
     Each .clip video loads when its section is near and plays while
     on screen: run from data-from to data-to, rest on the last frame,
     fade, repeat. Phones (or browsers that cannot play the 4K file)
     use data-src-sm. Reduced motion shows a still picture.
     ========================================================= */
  const Clips = (() => {
    const REST = 4000, FADE = 900;
    function setup(box) {
      const v = $("video", box), from = +v.dataset.from || 0;
      const small = v.dataset.srcSm, main = v.dataset.src;
      const first = box.classList.contains("clip--hero"); // the opening clip never waits
      let visible = first, loaded = false, resting = false, done;
      const ready = new Promise(r => (done = r));
      v.muted = true;
      const end = () => Math.min(+v.dataset.to || Infinity, (v.duration || Infinity) - .04);
      const play = () => { if (visible && loaded && !resting) v.play().catch(() => {}); };

      function rest() { // hold the final frame, then fade and start over
        if (resting) return;
        resting = true; v.pause();
        setTimeout(() => {
          box.classList.remove("is-on");
          setTimeout(() => { v.currentTime = from; resting = false; box.classList.add("is-on"); play(); }, FADE);
        }, REST);
      }
      v.addEventListener("timeupdate", () => { if (loaded && !resting && v.currentTime >= end()) rest(); });
      v.addEventListener("ended", rest);

      async function use(src) {
        const fail = () => { if (src !== small && small) use(small); else { box.classList.add("is-still"); done(); } };
        let url = src;
        // clips that start part-way are fetched whole, so jumping works on any host
        if (from) { try { url = URL.createObjectURL(await (await fetch(src)).blob()); } catch { return fail(); } }
        v.onloadeddata = () => {
          v.onloadeddata = null;
          if (!v.videoWidth) return fail(); // no picture: codec not supported
          if (from) v.currentTime = from;
          loaded = true; box.classList.add("is-on"); play(); done();
        };
        v.onerror = () => { v.onerror = null; fail(); };
        v.preload = "auto"; v.src = url; v.load();
      }

      if (reduced) { box.classList.add("is-still"); done(); return ready; }
      const load = () => use(isMobile() && small ? small : main);
      if (first) load();
      const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); if (!first) load(); } }, { rootMargin: "100% 0px" });
      near.observe(box);
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? play() : v.pause(); }, { threshold: .15 }).observe(box);
      return ready;
    }
    const all = $$(".clip").map(setup);
    return { heroReady: Promise.race([all[0], new Promise(r => setTimeout(r, 3500))]) };
  })();

  /* =========================================================
     PRELOADER → INTRO
     ========================================================= */
  const countEl = $(".js-count");
  const counter = { v: 0, target: 0 };
  const countTick = () => { counter.v = lerp(counter.v, counter.target, 0.12); countEl.textContent = String(Math.round(counter.v)).padStart(3, "0"); };
  gsap.ticker.add(countTick);
  gsap.to(".preloader__mark text", { strokeDashoffset: 0, duration: 1.4, ease: "power2.inOut" });
  gsap.to(".preloader__mark text", { fill: "#F4F1EA", duration: .5, delay: 1.1 });

  const minTime = new Promise(r => setTimeout(r, reduced ? 0 : 1400));
  counter.target = 70;
  Promise.all([minTime, Clips.heroReady, document.fonts ? document.fonts.ready : null]).then(() => {
    counter.target = 100;
    setTimeout(start, reduced ? 0 : 250);
  });

  function start() {
    gsap.ticker.remove(countTick); countEl.textContent = "100";
    document.body.classList.remove("is-loading");
    const tl = gsap.timeline({ onComplete: () => $(".preloader").classList.add("is-done") });
    tl.to(".preloader__inner", { opacity: 0, y: -20, duration: .4 })
      .to(".preloader__panel--top", { yPercent: -100, duration: 1.1, ease: "expo.inOut" }, "<.1")
      .to(".preloader__panel--bottom", { yPercent: 100, duration: 1.1, ease: "expo.inOut" }, "<")
      .add(heroIntro(), "-=.55");
    lenis && lenis.start();
    initScroll();
    ScrollTrigger.refresh();
  }

  /* =========================================================
     HERO
     ========================================================= */
  const heroTitle = $(".hero__title");
  function heroIntro() {
    const tl = gsap.timeline();
    tl.from(".hero__title .line__in", { yPercent: 115, duration: 1.4, stagger: .09, ease: "expo.out" })
      .fromTo(".hero__title .ul", { "--ul": 0 }, { "--ul": 1, duration: 1, ease: "expo.inOut" }, "-=.7")
      .from(".hero .eyebrow, .hero__sub, .hero__ctas, .hero__foot", { opacity: 0, y: 24, duration: 1, stagger: .08, ease: "expo.out" }, "<-.6")
      .from(".clip--hero", { opacity: 0, duration: 1.6, ease: "power2.out" }, 0);
    return tl;
  }

  /* =========================================================
     SCROLL SCENES
     ========================================================= */
  function initScroll() {
    if (reduced) { utilities(); simpleReveals(); return; }
    /* --- hero kinetic exit --- */
    const chars = [];
    $$(".hero__title .line__in").forEach(l => {
      const ul = $(".ul", l);
      splitWords(ul || l, { chars: true });
      chars.push(...$$(".c", l));
    });
    heroTitle.setAttribute("aria-label", "Software that has to work.");
    const htl = gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom bottom", scrub: 1 } });
    htl.to(chars, {
      y: () => gsap.utils.random(-260, 260), x: () => gsap.utils.random(-80, 80), rotate: () => gsap.utils.random(-40, 40),
      opacity: 0, filter: "blur(10px)", ease: "power2.in", stagger: { each: .006, from: "random" }, duration: 1
    }, .15)
      .to(".hero .eyebrow, .hero__sub, .hero__ctas", { opacity: 0, y: -40, duration: .5 }, .1)
      .to(".clip--hero", { yPercent: -8, opacity: .25, duration: 1, ease: "power2.in" }, .2)
      .to(".hero__monogram", { opacity: .06, yPercent: -18, duration: 1 }, .3)
      .to(".hero__foot", { opacity: 0, duration: .3 }, .5);

    /* --- stats odometers --- */
    $$(".odo").forEach(el => {
      const val = String(el.dataset.value), pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
      el.setAttribute("aria-label", pre + val + suf);
      el.innerHTML = (pre ? `<span aria-hidden="true">${pre}</span>` : "") +
        [...val].map(d => `<span class="odo__col" aria-hidden="true"><span>${"0123456789".split("").map(n => `<b>${n}</b>`).join("")}</span></span>`).join("") +
        (suf ? `<span aria-hidden="true">${suf}</span>` : "");
      const cols = $$(".odo__col > span", el);
      gsap.set(cols, { yPercent: 0 });
      ScrollTrigger.create({
        trigger: el, start: "top 85%", once: true,
        onEnter: () => cols.forEach((c, i) => gsap.to(c, { yPercent: -10 * +val[i], duration: 2 + i * .3, ease: "expo.out", delay: i * .08 }))
      });
    });
    gsap.from(".stats__list li", { opacity: 0, y: 30, stagger: .08, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".stats", start: "top 85%" } });

    /* --- mission word scrub --- */
    const mission = splitWords($(".mission__text"));
    gsap.to($$(".w", mission), { opacity: 1, stagger: .1, ease: "none", scrollTrigger: { trigger: ".mission", start: "top 45%", end: "65% bottom", scrub: true } });

    /* --- headings: masked word rise --- */
    $$(".js-lines").forEach(h => {
      splitWords(h);
      $$(".w", h).forEach(w => (w.style.overflow = "hidden", w.style.verticalAlign = "top", w.style.paddingBottom = ".08em", w.style.marginBottom = "-.08em"));
      gsap.from($$(".wi", h), { yPercent: 110, duration: 1.3, stagger: .05, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 85%" } });
    });

    /* --- shared clip: ease back a little as the cards arrive --- */
    gsap.to(".clip--scene", { opacity: .45, ease: "none", scrollTrigger: { trigger: ".pillars", start: "top 80%", end: "top 10%", scrub: true } });
    gsap.from(".pillars__track", { opacity: 0, y: 60, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".pillars__track", start: "top 85%" } });
    gsap.from(".viz--tree .viz__nodes rect", { opacity: 0, scale: .4, transformOrigin: "center", stagger: .08, duration: .8, ease: "back.out(2)", scrollTrigger: { trigger: ".pillars__track", start: "top 60%" } });
    gsap.from(".viz--tree .viz__lines path", { strokeDasharray: 600, strokeDashoffset: 600, duration: 1.6, ease: "power2.inOut", scrollTrigger: { trigger: ".pillars__track", start: "top 60%" } });

    /* --- story --- */
    $$(".timeline").forEach(t => gsap.to($(".timeline__line span", t), { scaleY: 1, ease: "none", scrollTrigger: { trigger: t, start: "top 60%", end: "bottom 60%", scrub: true } }));
    $$(".tl").forEach(tl => {
      ScrollTrigger.create({ trigger: tl, start: "top 60%", onEnter: () => tl.classList.add("is-active"), onLeaveBack: () => tl.classList.remove("is-active") });
      gsap.from(tl.children, { opacity: 0, y: 30, stagger: .06, duration: 1, ease: "expo.out", scrollTrigger: { trigger: tl, start: "top 85%" } });
    });
    gsap.from(".story__portrait", { opacity: 0, y: 30, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".story__portrait", start: "top 85%" } });
    gsap.from(".story__close", { opacity: 0, y: 40, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".story__close", start: "top 90%" } });

    /* --- services --- */
    gsap.fromTo(".process", { "--p": 0 }, { "--p": 1, ease: "none", scrollTrigger: { trigger: ".process", start: "top 85%", end: "top 40%", scrub: true } });
    gsap.from(".process li", { opacity: 0, y: 30, stagger: .12, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".process", start: "top 80%" } });
    gsap.from(".engage .card", { opacity: 0, y: 60, stagger: .1, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".engage", start: "top 85%" } });

    /* --- work cards --- */
    $$(".project").forEach(p => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: p, start: "top 80%" } });
      tl.from($(".mock", p), { clipPath: "inset(12% 12% 12% 12%)", scale: 1.12, duration: 1.6, ease: "expo.out" })
        .from($(".project__info", p).children, { opacity: 0, y: 30, stagger: .07, duration: 1, ease: "expo.out" }, .2);
      gsap.to($(".mock", p), { yPercent: -6, ease: "none", scrollTrigger: { trigger: p, start: "top bottom", end: "bottom top", scrub: true } });
    });
    gsap.from(".more__list li", { opacity: 0, y: 30, stagger: .06, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".more", start: "top 80%" } });

    /* --- CTA kinetic title --- */
    const cta = splitWords($(".cta__title"), { chars: true });
    gsap.from($$(".c", cta), { yPercent: 100, opacity: 0, rotate: 8, duration: 1.2, stagger: .02, ease: "expo.out", scrollTrigger: { trigger: cta, start: "top 80%" } });
    gsap.fromTo(".cta__title .ul", { "--ul": 0 }, { "--ul": 1, duration: 1.2, ease: "expo.inOut", delay: .6, scrollTrigger: { trigger: cta, start: "top 80%" } });
    gsap.from(".cta__sub, .cta__big, .cta__row", { opacity: 0, y: 30, stagger: .1, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".cta__sub", start: "top 90%" } });

    /* --- footer wordmark fill --- */
    gsap.fromTo(".footer__word", { "--fill": "0%" }, { "--fill": "100%", ease: "none", scrollTrigger: { trigger: ".footer", start: "top 80%", end: "bottom bottom", scrub: true } });

    /* --- velocity skew on big headings --- */
    const skewEls = $$(".h2, .cta__title");
    const skewSet = skewEls.map(el => gsap.quickTo(el, "skewY", { duration: .6, ease: "power3" }));
    if (lenis) lenis.on("scroll", ({ velocity }) => { const s = clamp(velocity * -0.08, -4, 4); skewSet.forEach(f => f(s)); });

    marquees();
    utilities();
  }

  /* =========================================================
     PILLARS CAROUSEL
     Moves by itself, independent of page scroll. The active dot fills up
     and its end starts the next card. Holds while hovered, focused,
     dragged or off screen. Swipe, drag, dots and arrow keys all work.
     ========================================================= */
  function carousel() {
    const sec = $(".pillars"), track = $(".pillars__track"), cards = $$(".pillar", track);
    const nav = $(".pillars__nav"), dots = $$(".pillars__dot", nav), pause = $(".pillars__pause", nav);
    const hold = new Set(["away"]);
    let cur = -1;
    const left = c => c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2;
    const setHold = (why, on) => { on ? hold.add(why) : hold.delete(why); sec.classList.toggle("is-held", hold.size > 0); };
    const go = i => track.scrollTo({ left: left(cards[(i + cards.length) % cards.length]), behavior: reduced ? "auto" : "smooth" });

    function activate(i) {
      if (i === cur) return;
      cur = i;
      cards.forEach((c, n) => c.classList.toggle("is-active", n === i));
      dots.forEach((d, n) => { d.classList.toggle("is-on", n === i); n === i ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current"); });
      if (reduced || !window.gsap) return;
      const bars = $$(".viz--bars rect", cards[i]), heights = [.45, .7, .55, .95, .65, .8];
      if (bars.length) gsap.fromTo(bars, { scaleY: .05 }, { scaleY: n => heights[n], stagger: .08, duration: 1.2, delay: .3, ease: "expo.out", overwrite: true });
      $$(".viz--pipe circle").forEach((c, n) => { clearTimeout(c._t); c.classList.remove("is-on"); if (cards[i].contains(c)) c._t = setTimeout(() => c.classList.add("is-on"), 500 + 350 * n); });
    }
    const nearest = () => cards.reduce((best, c, n) => Math.abs(left(c) - track.scrollLeft) < Math.abs(left(cards[best]) - track.scrollLeft) ? n : best, 0);

    nav.hidden = false;
    sec.classList.add("has-carousel", "is-held");
    track.addEventListener("scroll", () => activate(nearest()), { passive: true });
    activate(0);
    dots.forEach((d, i) => {
      d.addEventListener("click", () => go(i));
      d.addEventListener("animationend", () => go(cur + 1));
    });
    track.addEventListener("keydown", e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { e.preventDefault(); go(clamp(cur + step, 0, cards.length - 1)); }
    });

    if (reduced) pause.hidden = true; // no auto movement: dots, swipe and keys only
    else sec.classList.add("is-auto");
    pause.addEventListener("click", () => {
      const on = !hold.has("user"); setHold("user", on);
      pause.textContent = on ? "Play" : "Pause"; pause.setAttribute("aria-pressed", on);
    });
    new IntersectionObserver(([e]) => setHold("away", !e.isIntersecting), { threshold: .4 }).observe(track);
    track.addEventListener("pointerenter", e => e.pointerType === "mouse" && setHold("hover", true));
    track.addEventListener("pointerleave", () => setHold("hover", false));
    track.addEventListener("touchstart", () => setHold("touch", true), { passive: true });
    ["touchend", "touchcancel"].forEach(t => track.addEventListener(t, () => setHold("touch", false)));
    track.addEventListener("focus", () => setHold("focus", track.matches(":focus-visible")));
    track.addEventListener("blur", () => setHold("focus", false));

    /* mouse drag */
    let drag = null;
    track.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0) drag = { x: e.clientX, from: track.scrollLeft, card: cur }; });
    addEventListener("pointermove", e => { if (!drag) return; track.classList.add("is-drag"); track.scrollLeft = drag.from - (e.clientX - drag.x); });
    const drop = e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, target = Math.abs(dx) > 60 ? clamp(drag.card - Math.sign(dx), 0, cards.length - 1) : drag.card;
      drag = null; go(target);
      setTimeout(() => track.classList.remove("is-drag"), 700); // snap again once the glide is over
    };
    addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
    addEventListener("resize", () => track.scrollTo({ left: left(cards[cur]), behavior: "auto" }));
  }

  function marquees() {
    const items = [...$$(".marquee__track").map(t => ({ t, speed: 40 })), ...$$(".ticker__track").map(t => ({ t, speed: 60 }))];
    items.forEach(it => {
      it.x = 0; it.dir = 1; it.half = it.t.scrollWidth / 2;
      if (it.t.classList.contains("marquee__track")) it.half = it.t.scrollWidth / it.t.children.length * Math.floor(it.t.children.length / 2);
      it.visible = false;
      new IntersectionObserver(([e]) => (it.visible = e.isIntersecting)).observe(it.t.parentElement);
    });
    let boost = 0;
    if (lenis) lenis.on("scroll", ({ velocity, direction }) => { boost = Math.min(Math.abs(velocity) * 6, 400); items.forEach(i => direction && (i.dir = direction)); });
    gsap.ticker.add((_, dt) => {
      boost *= .92;
      items.forEach(it => {
        if (!it.visible || !it.half) return;
        it.x -= (it.speed + boost) * it.dir * dt / 1000;
        if (it.x <= -it.half) it.x += it.half; if (it.x > 0) it.x -= it.half;
        it.t.style.transform = `translate3d(${it.x}px,0,0)`;
      });
    });
  }

  function simpleReveals() {
    $$(".mission__text .w").forEach(w => (w.style.opacity = 1));
    $$(".odo").forEach(el => el.textContent = (el.dataset.prefix || "") + el.dataset.value + (el.dataset.suffix || ""));
    $$(".tl").forEach(t => t.classList.add("is-active"));
    $$(".viz--pipe circle").forEach(c => c.classList.add("is-on"));
    $$(".timeline__line span").forEach(l => (l.style.transform = "scaleY(1)"));
    $(".process").style.setProperty("--p", 1);
    $(".footer__word").style.setProperty("--fill", "100%");
  }

  /* =========================================================
     UTILITIES: nav, rail, cursor, magnetic, copy
     ========================================================= */
  let utilsDone = false;
  function utilities() {
    if (utilsDone) return; utilsDone = true;
    carousel();

    /* nav hide / show + solid */
    const nav = $(".nav"), mob = $(".mobile-cta");
    let lastY = scrollY;
    const onScroll = () => {
      const y = scrollY;
      nav.classList.toggle("is-solid", y > innerHeight * .6);
      nav.classList.toggle("is-hidden", y > lastY && y > 200);
      mob && mob.classList.toggle("is-on", y > innerHeight * .8 && y < document.body.scrollHeight - innerHeight * 1.6);
      lastY = y;
      const fill = $(".rail__fill"); if (fill) fill.style.transform = `scaleY(${y / (document.body.scrollHeight - innerHeight)})`;
    };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();

    /* rail labels */
    const label = $(".rail__label");
    $$("[data-label]").forEach(sec => {
      new IntersectionObserver(([e]) => { if (e.isIntersecting && label) label.textContent = sec.dataset.label; }, { rootMargin: "-50% 0px -50% 0px" }).observe(sec);
    });

    /* cursor */
    if (finePointer && !reduced && window.gsap) {
      document.documentElement.classList.add("has-cursor");
      addEventListener("pointermove", () => $(".cursor").classList.add("is-live"), { once: true });
      const cur = $(".cursor"), dot = $(".cursor__dot"), ring = $(".cursor__ring"), lbl = $(".cursor__label");
      const dx = gsap.quickTo(dot, "x", { duration: .1 }), dy = gsap.quickTo(dot, "y", { duration: .1 });
      const rx = gsap.quickTo(ring, "x", { duration: .5, ease: "power3" }), ry = gsap.quickTo(ring, "y", { duration: .5, ease: "power3" });
      addEventListener("pointermove", e => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); });
      $$("[data-cursor]").forEach(el => {
        el.addEventListener("pointerenter", () => { lbl.textContent = el.dataset.cursor; cur.classList.add("is-big"); });
        el.addEventListener("pointerleave", () => cur.classList.remove("is-big"));
      });
    }

    /* magnetic */
    if (finePointer && !reduced && window.gsap) {
      $$(".magnetic").forEach(el => {
        const xTo = gsap.quickTo(el, "x", { duration: .6, ease: "power3" }), yTo = gsap.quickTo(el, "y", { duration: .6, ease: "power3" });
        el.addEventListener("pointermove", e => { const r = el.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * .35); yTo((e.clientY - r.top - r.height / 2) * .35); });
        el.addEventListener("pointerleave", () => { gsap.to(el, { x: 0, y: 0, duration: 1, ease: "elastic.out(1,.4)" }); });
      });
    }

    /* copy email */
    const toast = $(".toast");
    $$("[data-copy]").forEach(b => b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); toast.textContent = "Copied ✓  " + b.dataset.copy; }
      catch { toast.textContent = b.dataset.copy; }
      toast.classList.add("is-on"); setTimeout(() => toast.classList.remove("is-on"), 2200);
    }));

  }
})();
