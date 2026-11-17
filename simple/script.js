(() => {
  const projects = window.DOBO_PROJECTS || [];
  const creators = window.DOBO_CREATORS || [];
  const $ = (s, c = document) => c.querySelector(s);

  const escapeHTML = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const projectsGrid = $("#projectsGrid");
  if (projectsGrid) {
    projectsGrid.innerHTML = projects
      .map((p) => `
      <a class="pcard" href="${escapeHTML(p.url || "#")}" target="${p.url && p.url !== "#" ? "_blank" : "_self"}" rel="noopener" style="--c1:${p.color1};--c2:${p.color2}">
        <div class="pcard__top">
          <span class="pcard__icon">${p.icon || "✦"}</span>
          <span class="mono pcard__aud">${escapeHTML(p.audience || "")}</span>
        </div>
        <div class="pcard__body">
          <h3>${escapeHTML(p.name)}</h3>
          <p>${escapeHTML(p.tagline)}</p>
          <ul class="pcard__tags">${(p.tags || []).map((t) => `<li>${escapeHTML(t)}</li>`).join("")}</ul>
        </div>
      </a>`)
      .join("");
  }

  const countEl = $("#projectCount");
  if (countEl) countEl.textContent = projects.length;

  const linkedinIcon = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>`;
  const renderCreatorLink = (k, v) => {
    if (k.toLowerCase() === "linkedin") {
      return `<a class="ccard__linkedin" href="${escapeHTML(v)}" target="_blank" rel="noopener">${linkedinIcon}<span>Connect on LinkedIn</span></a>`;
    }
    return `<a href="${escapeHTML(v)}" target="_blank" rel="noopener">${escapeHTML(k)} ↗</a>`;
  };

  const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const creatorsGrid = $("#creatorsGrid");
  if (creatorsGrid) {
    creatorsGrid.innerHTML = creators
      .map((c) => `
      <article class="ccard" style="--c:${c.color || "#c8ff3e"}">
        <div class="ccard__photo">
          ${c.photo ? `<img src="${escapeHTML(c.photo)}" alt="${escapeHTML(c.name)}" loading="lazy" />` : `<div class="ccard__initials">${escapeHTML(initials(c.name))}</div>`}
        </div>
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
  }

  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }
})();

