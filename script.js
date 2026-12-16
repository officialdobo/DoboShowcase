/* =========================================================
   DOBO SHOWCASE — interactions & scroll animations
   GSAP + ScrollTrigger + Lenis smooth scroll
   ========================================================= */
(() => {
  const projects = window.DOBO_PROJECTS || [];
  const creators = window.DOBO_CREATORS || [];
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const isTouch = matchMedia("(hover: none)").matches;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- Render content ---------------- */
  const escapeHTML = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const hostOf = (url) => {
    try { return url && url !== "#" ? new URL(url).host : "dobo.site"; } catch { return "dobo.site"; }
  };

  const track = $("#projectsTrack");
  track.innerHTML =
    projects
      .map((p, i) => `
      <a class="pcard" href="${escapeHTML(p.url || "#")}" target="${p.url && p.url !== "#" ? "_blank" : "_self"}" rel="noopener"
         data-cursor="Visit" style="--c1:${p.color1};--c2:${p.color2}">
        <div class="pcard__frame">
          <div class="pcard__chrome"><i></i><i></i><i></i><span>${escapeHTML(hostOf(p.url))}/${escapeHTML((p.name || "").toLowerCase())}</span></div>
          ${p.image ? `<img class="pcard__img" src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)} preview" loading="lazy" />` : `
          <div class="pcard__inner">
            <div class="pcard__icon">${p.icon || "✦"}</div>
            <div class="pcard__mock"><b></b><b></b><b></b></div>
          </div>`}
          <div class="pcard__index">${String(i + 1).padStart(2, "0")}</div>
        </div>
        <div class="pcard__meta">
          <div>
            <h3>${escapeHTML(p.name)}</h3>
            <p>${escapeHTML(p.tagline)}</p>
            <ul class="pcard__tags">${(p.tags || []).map((t) => `<li>${escapeHTML(t)}</li>`).join("")}</ul>
          </div>
          <span class="mono pcard__aud">${escapeHTML(p.audience || "")}</span>
        </div>
      </a>`)
      .join("") +
    `<div class="pcard pcard--end">
       <p class="mono" style="color:var(--accent)">More coming soon</p>
       <h3>Got an idea for a tool?</h3>
       <p>We're always building the next thing. If something slows you down every day, it's probably our next project.</p>
     </div>`;

  const countEl = $("#projectCount");
  if (countEl) { countEl.dataset.to = projects.length; }

  const linkedinIcon = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>`;
  const renderCreatorLink = (k, v) => {
    if (k.toLowerCase() === "linkedin") {
      return `<a class="ccard__linkedin" href="${escapeHTML(v)}" target="_blank" rel="noopener">${linkedinIcon}<span>Connect on LinkedIn</span></a>`;
    }
    return `<a href="${escapeHTML(v)}" target="_blank" rel="noopener">${escapeHTML(k)} ↗</a>`;
  };

  const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  $("#creatorsGrid").innerHTML = creators
    .map((c) => `
    <article class="ccard" style="--c:${c.color || "#c8ff3e"}">
      <div class="ccard__photo">
        ${c.photo ? `<img src="${escapeHTML(c.photo)}" alt="${escapeHTML(c.name)}" loading="lazy" />` : `<div class="ccard__ring"></div><div class="ccard__initials">${escapeHTML(initials(c.name))}</div>`}
      </div>
      <div class="ccard__glare"></div>
      <div class="ccard__body">
        <p class="mono ccard__role">${escapeHTML(c.role)}</p>
        <h3>${escapeHTML(c.name)}</h3>
        <p>${escapeHTML(c.bio)}</p>
        <div class="ccard__links">
          ${Object.entries(c.links || {}).map(([k, v]) => renderCreatorLink(k, v)).join("")}
        </div>
      </div>
    </article>`)
    .join("");

  $("#year").textContent = new Date().getFullYear();

  /* ---------------- Graceful fallback ---------------- */
  const startIntro = () => { window.__doboIntro = true; window.dispatchEvent(new Event("dobo:intro")); };

  if (!window.gsap || !window.ScrollTrigger) {
    startIntro();
    $("#loader")?.remove();
    document.body.classList.remove("is-loading");
    return;
  }
  gsap.registerPlugin(ScrollTrigger);

  /* ---------------- Text splitting helpers ---------------- */
  function splitChars(el) {
    const chars = [];
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          [...child.textContent].forEach((ch) => {
            if (ch === " ") { frag.appendChild(document.createTextNode(" ")); return; }
            const s = document.createElement("span");
            s.className = "char";
            s.textContent = ch;
            frag.appendChild(s);
            chars.push(s);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) walk(child);
      });
    };
    walk(el);
    return chars;
  }

  function splitLines(el) {
    el.innerHTML = el.innerHTML
      .split(/<br\s*\/?>/i)
      .map((l) => `<span class="rl"><span>${l.trim()}</span></span>`)
      .join("");
    return $$(".rl > span", el);
  }

  function splitWords(el, highlight = []) {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words
      .map((w) => {
        const clean = w.toLowerCase().replace(/[^a-z—-]/g, "");
        return `<span class="w${highlight.includes(clean) ? " hl" : ""}">${w}</span>`;
      })
      .join(" ");
    return $$(".w", el);
  }

  /* ---------------- Smooth scroll (Lenis) ---------------- */
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  $$('a[href^="#"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      const target = id === "#top" ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
      else if (target === 0) window.scrollTo({ top: 0, behavior: "smooth" });
      else target.scrollIntoView({ behavior: "smooth" });
    })
  );

  /* ---------------- Prep split elements ---------------- */
  const heroChars = $$(".hero__title .split").flatMap(splitChars);
  const manifestoWords = splitWords($("#manifestoText"), ["subscription", "anyone", "outdone", "free", "paywalls"]);
  $$(".reveal-lines").forEach(splitLines);

  /* ---------------- Preloader -> Hero intro ---------------- */
  document.body.classList.add("is-loading");
  gsap.set(heroChars, { yPercent: 120, rotate: 8 });
  gsap.set([".hero__eyebrow", ".hero__sub", ".hero__bottom .btn", ".hero__scroll"], { autoAlpha: 0, y: 30 });
  gsap.set(".nav", { autoAlpha: 0 });
  gsap.set(".blob", { scale: 0.4, autoAlpha: 0 });

  const counter = { v: 0 };
  const loaderTL = gsap.timeline();
  loaderTL
    .fromTo(".loader__word span", { yPercent: 110 }, { yPercent: 0, duration: 0.9, stagger: 0.08, ease: "expo.out" })
    .to(".loader__bar i", { scaleX: 1, duration: 1.6, ease: "power3.inOut" }, 0.1)
    .to(counter, { v: 100, duration: 1.6, ease: "power3.inOut", onUpdate: () => ($("#loaderCount").textContent = Math.round(counter.v)) }, 0.1)
    .to(".loader__word span", { yPercent: -110, duration: 0.6, stagger: 0.05, ease: "expo.in" }, "+=0.15")
    .to("#loader", { yPercent: -100, duration: 1, ease: "expo.inOut" }, "-=0.2")
    .add(() => {
      $("#loader").remove();
      document.body.classList.remove("is-loading");
      lenis?.start();
      ScrollTrigger.refresh();
      startIntro();
    })
    .to(".blob", { scale: 1, autoAlpha: 0.4, duration: 2, stagger: 0.15, ease: "expo.out" }, "-=0.9")
    .to(heroChars, { yPercent: 0, rotate: 0, duration: 1.3, stagger: 0.035, ease: "expo.out" }, "-=1.9")
    .to(".nav", { autoAlpha: 1, duration: 1 }, "-=1.1")
    .to([".hero__eyebrow", ".hero__sub", ".hero__bottom .btn", ".hero__scroll"], { autoAlpha: 1, y: 0, duration: 1, stagger: 0.08, ease: "expo.out" }, "<");


  /* ---------------- Global: progress bar & nav ---------------- */
  gsap.to("#progressBar", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });

  const nav = $("#nav");
  let lastY = 0;
  ScrollTrigger.create({
    start: 0, end: "max",
    onUpdate: (self) => {
      const y = self.scroll();
      nav.classList.toggle("is-scrolled", y > 40);
      nav.classList.toggle("is-hidden", y > lastY && y > 400);
      lastY = y;
    },
  });

  /* ---------------- Hero scroll-out ---------------- */
  gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } })
    .to(".hero__content", { yPercent: -18, scale: 0.92, autoAlpha: 0.1, filter: "blur(6px)", ease: "none" }, 0)
    .to(".blob--1", { yPercent: 40, xPercent: -20, ease: "none" }, 0)
    .to(".blob--2", { yPercent: -50, xPercent: 30, ease: "none" }, 0)
    .to(".grid-lines", { scale: 1.4, autoAlpha: 0, ease: "none" }, 0);

  // Mouse parallax on blobs
  if (!isTouch) {
    const bx = $$(".blob").map((b) => ({ x: gsap.quickTo(b, "x", { duration: 1.6, ease: "power3" }), y: gsap.quickTo(b, "y", { duration: 1.6, ease: "power3" }) }));
    window.addEventListener("mousemove", (e) => {
      const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
      bx.forEach((b, i) => { const f = (i + 1) * 40; b.x(nx * f); b.y(ny * f); });
    });
  }

  /* ---------------- Marquee (velocity reactive) ---------------- */
  const mq = gsap.to("#marquee1", { xPercent: -50, duration: 22, ease: "none", repeat: -1 });
  gsap.fromTo(".marquee", { rotate: -2.5, scale: 1.05 }, { rotate: 0, scale: 1, ease: "none", scrollTrigger: { trigger: ".marquee", start: "top bottom", end: "bottom top", scrub: true } });
  if (lenis) {
    lenis.on("scroll", ({ velocity }) => {
      const boost = 1 + Math.min(Math.abs(velocity) / 6, 5);
      gsap.to(mq, { timeScale: velocity < 0 ? -boost : boost, duration: 0.3, overwrite: true });
      gsap.to(mq, { timeScale: velocity < 0 ? -1 : 1, duration: 1.2, delay: 0.3 });
    });
  }

  /* ---------------- Eyebrows ---------------- */
  $$(".eyebrow:not(.hero__eyebrow)").forEach((el) =>
    gsap.from(el, { autoAlpha: 0, x: -30, duration: 1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 88%" } })
  );

  /* ---------------- Manifesto word scrub ---------------- */
  gsap.to(manifestoWords, {
    opacity: 1, stagger: 0.1, ease: "none",
    scrollTrigger: { trigger: "#manifestoText", start: "top 80%", end: "bottom 40%", scrub: true },
  });

  /* ---------------- Line reveals ---------------- */
  $$(".reveal-lines").forEach((el) =>
    gsap.from($$(".rl > span", el), {
      yPercent: 110, rotate: 3, duration: 1.3, stagger: 0.1, ease: "expo.out",
      scrollTrigger: { trigger: el, start: "top 85%" },
    })
  );

  /* ---------------- Audience stacking cards ---------------- */
  const cards = $$(".stack__card");
  cards.forEach((card, i) => {
    gsap.from($$(".stack__body > *", card), {
      y: 60, autoAlpha: 0, duration: 1.1, stagger: 0.08, ease: "expo.out",
      scrollTrigger: { trigger: card, start: "top 70%" },
    });
    gsap.from($(".stack__icon", card), {
      scale: 0, rotate: -45, duration: 1.4, ease: "elastic.out(1, 0.5)",
      scrollTrigger: { trigger: card, start: "top 60%" },
    });
    const next = cards[i + 1];
    if (next) {
      gsap.to(card, {
        scale: 0.9 - (cards.length - i) * 0.015, filter: "brightness(0.45)", rotateX: 6, transformPerspective: 1400, ease: "none",
        scrollTrigger: { trigger: next, start: "top bottom", end: "top 12%", scrub: true },
      });
    }
  });

  /* ---------------- Projects: horizontal pinned scroll ---------------- */
  const getDist = () => Math.max(0, track.scrollWidth - innerWidth);
  const hTween = gsap.to(track, {
    x: () => -getDist(), ease: "none",
    scrollTrigger: {
      trigger: "#projects", start: "top top", end: () => "+=" + getDist(),
      pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: (self) => gsap.set("#projectsProgress", { scaleX: self.progress }),
    },
  });

  gsap.from(".projects__head > *", {
    y: 60, autoAlpha: 0, stagger: 0.1, duration: 1.2, ease: "expo.out",
    scrollTrigger: { trigger: "#projects", start: "top 75%" },
  });

  $$(".pcard").forEach((card, i) => {
    const frame = $(".pcard__frame", card) || card;
    if (i > 0) gsap.fromTo(frame,
      { clipPath: "inset(12% 12% 12% 12% round 22px)", scale: 0.85, rotateY: -12 },
      { clipPath: "inset(0% 0% 0% 0% round 22px)", scale: 1, rotateY: 0, ease: "none",
        scrollTrigger: { trigger: card, containerAnimation: hTween, start: "left 105%", end: "left 45%", scrub: true } });
    const icon = $(".pcard__icon", card);
    if (icon) gsap.fromTo(icon, { x: -80 }, { x: 80, ease: "none", scrollTrigger: { trigger: card, containerAnimation: hTween, start: "left right", end: "right left", scrub: true } });
    const meta = $(".pcard__meta", card);
    if (meta && i > 0) gsap.from(meta, { y: 40, autoAlpha: 0, ease: "none", scrollTrigger: { trigger: card, containerAnimation: hTween, start: "left 95%", end: "left 60%", scrub: true } });
  });

  // Cursor-tracked light sheen on project frames
  if (!isTouch) {
    $$(".pcard__frame").forEach((frame) => {
      frame.addEventListener("mousemove", (e) => {
        const r = frame.getBoundingClientRect();
        frame.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
        frame.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
      });
    });
  }

  /* ---------------- Stats counters ---------------- */
  $$(".counter").forEach((el) => {
    const to = +el.dataset.to || 0, pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    const o = { v: 0 };
    el.textContent = pre + "0" + suf;
    gsap.to(o, {
      v: to, duration: 2, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 85%" },
      onUpdate: () => (el.textContent = pre + Math.round(o.v) + suf),
    });
  });
  gsap.from(".stat", { y: 80, autoAlpha: 0, stagger: 0.1, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".stats", start: "top 80%" } });

  /* ---------------- Creators ---------------- */
  const ccards = $$(".ccard");
  gsap.from(ccards, {
    y: 160, rotateX: -35, autoAlpha: 0, transformOrigin: "50% 100%",
    duration: 1.6, stagger: 0.15, ease: "expo.out",
    scrollTrigger: { trigger: "#creatorsGrid", start: "top 80%" },
  });
  ccards.forEach((card) => {
    const photo = $(".ccard__photo", card);
    gsap.fromTo(photo, { clipPath: "inset(100% 0 0 0)" }, {
      clipPath: "inset(0% 0 0 0)", duration: 1.6, ease: "expo.inOut",
      scrollTrigger: { trigger: card, start: "top 80%" },
    });
    const inner = $(".ccard__initials, img", photo);
    if (inner) gsap.fromTo(inner, { yPercent: -12 }, { yPercent: 12, ease: "none", scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: true } });

    if (!isTouch) {
      const rx = gsap.quickTo(card, "rotationX", { duration: 0.6, ease: "power3" });
      const ry = gsap.quickTo(card, "rotationY", { duration: 0.6, ease: "power3" });
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        ry((px - 0.5) * 14); rx((0.5 - py) * 14);
        card.style.setProperty("--gx", px * 100 + "%");
        card.style.setProperty("--gy", py * 100 + "%");
      });
      card.addEventListener("mouseleave", () => { rx(0); ry(0); });
    }
  });

  /* ---------------- CTA & Footer ---------------- */
  gsap.from(".cta .btn", { scale: 0.5, autoAlpha: 0, duration: 1.4, ease: "elastic.out(1, 0.6)", scrollTrigger: { trigger: ".cta .btn", start: "top 90%" } });
  gsap.from("#footerGiant span", {
    yPercent: 100, ease: "none", stagger: 0.08,
    scrollTrigger: { trigger: ".footer", start: "top bottom", end: "bottom bottom", scrub: 1 },
  });

  /* ---------------- Cursor ---------------- */
  if (!isTouch) {
    const cursor = $("#cursor"), label = $("#cursorLabel");
    const cx = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power3" });
    const cy = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power3" });
    window.addEventListener("mousemove", (e) => { cx(e.clientX); cy(e.clientY); });
    document.addEventListener("mouseover", (e) => {
      const t = e.target.closest("a, button, [data-cursor]");
      cursor.classList.toggle("is-hover", !!t);
      const txt = t?.closest("[data-cursor]")?.dataset.cursor;
      cursor.classList.toggle("is-label", !!txt);
      label.textContent = txt || "";
    });

    // Magnetic buttons
    $$(".magnetic").forEach((el) => {
      const mx = gsap.quickTo(el, "x", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
      const my = gsap.quickTo(el, "y", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.35);
        my((e.clientY - r.top - r.height / 2) * 0.35);
      });
      el.addEventListener("mouseleave", () => { mx(0); my(0); });
    });
  }

  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
