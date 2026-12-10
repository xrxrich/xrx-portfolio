'use strict';

/*-----------------------------------*\
  #HELPERS
\*-----------------------------------*/

const $ = function (selector, context) { return (context || document).querySelector(selector); };

const $$ = function (selector, context) {
  return Array.prototype.slice.call((context || document).querySelectorAll(selector));
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/*-----------------------------------*\
  #HEADER SCROLL STATE + SCROLL PROGRESS
\*-----------------------------------*/

(function () {
  const header = $("[data-header]");
  const bar = $("[data-scroll-progress]");
  if (!header && !bar) return;

  let ticking = false;

  const update = function () {
    const y = window.scrollY || document.documentElement.scrollTop;

    if (header) header.classList.toggle("is-scrolled", y > 8);

    if (bar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(y / max, 1) : 0;
      bar.style.transform = "scaleX(" + ratio + ")";
    }
  };

  const onScroll = function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { update(); ticking = false; });
  };

  update();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
})();

/*-----------------------------------*\
  #CURSOR GLOW
\*-----------------------------------*/

(function () {
  const glow = $("[data-cursor-glow]");
  if (!glow || reduceMotion || !canHover) return;

  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;
  let x = targetX;
  let y = targetY;
  let visible = false;

  window.addEventListener("pointermove", function (event) {
    targetX = event.clientX;
    targetY = event.clientY;
    if (!visible) {
      visible = true;
      glow.classList.add("on");
    }
  });

  document.addEventListener("pointerleave", function () {
    visible = false;
    glow.classList.remove("on");
  });

  (function loop() {
    x += (targetX - x) * 0.14;
    y += (targetY - y) * 0.14;
    glow.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
    window.requestAnimationFrame(loop);
  })();
})();

/*-----------------------------------*\
  #MOBILE NAV
\*-----------------------------------*/

(function () {
  const toggle = $("[data-nav-toggle]");
  const nav = $("[data-nav]");
  if (!toggle || !nav) return;

  const setState = function (isOpen) {
    toggle.classList.toggle("open", isOpen);
    nav.classList.toggle("is-open", isOpen);
    document.body.classList.toggle("nav-open", isOpen);
    toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
  };

  const close = function () { setState(false); };

  toggle.addEventListener("click", function () {
    setState(!nav.classList.contains("is-open"));
  });

  $$(".nav-link", nav).forEach(function (link) {
    link.addEventListener("click", close);
  });

  document.addEventListener("click", function (event) {
    if (!nav.classList.contains("is-open")) return;
    if (nav.contains(event.target) || toggle.contains(event.target)) return;
    close();
  });

  window.addEventListener("keydown", function (event) {
    if (event.key === "Escape") close();
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth >= 1024) close();
  });
})();

/*-----------------------------------*\
  #SCROLL SPY
\*-----------------------------------*/

(function () {
  const links = $$(".nav-link");
  if (!links.length) return;

  const map = [];

  links.forEach(function (link) {
    const href = link.getAttribute("href") || "";
    if (href.charAt(0) !== "#") return;
    const section = document.getElementById(href.slice(1));
    if (section) map.push({ link: link, section: section });
  });

  if (!map.length) return;

  let ticking = false;

  const update = function () {
    const pos = window.scrollY + 130;
    let current = map[0];

    for (let i = 0; i < map.length; i++) {
      if (map[i].section.offsetTop <= pos) current = map[i];
    }

    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom) current = map[map.length - 1];

    for (let i = 0; i < links.length; i++) {
      links[i].classList.toggle("active", links[i] === current.link);
    }
  };

  const onScroll = function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { update(); ticking = false; });
  };

  update();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
})();

/*-----------------------------------*\
  #SCROLL REVEAL
\*-----------------------------------*/

(function () {
  const nodes = $$("[data-reveal]");
  if (!nodes.length) return;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    nodes.forEach(function (node) { node.classList.add("in"); });
    return;
  }

  nodes.forEach(function (node) {
    const parent = node.parentElement;
    if (!parent) return;

    const siblings = Array.prototype.filter.call(parent.children, function (child) {
      return child.hasAttribute && child.hasAttribute("data-reveal");
    });

    const index = siblings.indexOf(node);
    if (index > 0) node.style.setProperty("--reveal-delay", Math.min(index, 6) * 0.08 + "s");
  });

  const observer = new IntersectionObserver(function (entries) {
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) {
        entries[i].target.classList.add("in");
        observer.unobserve(entries[i].target);
      }
    }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  nodes.forEach(function (node) { observer.observe(node); });

  // fill the skill bars once the skills block is revealed
  const skillsBlock = $(".skills-block");
  if (skillsBlock) {
    const skillsObserver = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        skillsBlock.classList.add("in");
        skillsObserver.disconnect();
      }
    }, { threshold: 0.25 });
    skillsObserver.observe(skillsBlock);
  }
})();

/*-----------------------------------*\
  #ANIMATED COUNTERS
\*-----------------------------------*/

(function () {
  const counters = $$("[data-count]");
  if (!counters.length) return;

  const run = function (el) {
    const target = parseFloat(el.getAttribute("data-count")) || 0;
    const duration = 1400;
    const start = window.performance.now();

    const step = function (now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased);
      if (progress < 1) window.requestAnimationFrame(step);
      else el.textContent = target;
    };

    window.requestAnimationFrame(step);
  };

  if (reduceMotion || !("IntersectionObserver" in window)) {
    counters.forEach(function (el) { el.textContent = el.getAttribute("data-count"); });
    return;
  }

  const observer = new IntersectionObserver(function (entries) {
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) {
        run(entries[i].target);
        observer.unobserve(entries[i].target);
      }
    }
  }, { threshold: 0.6 });

  counters.forEach(function (el) { observer.observe(el); });
})();

/*-----------------------------------*\
  #TERMINAL TYPING
\*-----------------------------------*/

(function () {
  const el = $("[data-typing]");
  if (!el) return;

  const source = el.textContent;

  const KEYWORDS = /\b(?:local|function|end|if|then|else|elseif|for|while|do|return|true|false|nil|and|or|not|in|break|repeat|until)\b/;
  const BUILTINS = /\b(?:print|pairs|ipairs|tostring|tonumber|type|require|math|table|string|wait|Citizen|SetTimeout|TriggerEvent|AddEventHandler|RegisterNetEvent)\b/;
  const PUNCT = "{}()[]=,.;:+-*/^#<>";

  const tokenize = function (text) {
    const tokens = [];

    const push = function (value, cls) {
      if (!value) return;
      const last = tokens[tokens.length - 1];
      if (last && last.cls === cls) last.text += value;
      else tokens.push({ text: value, cls: cls });
    };

    let i = 0;
    const n = text.length;

    while (i < n) {
      const ch = text.charAt(i);

      if (ch === "'" || ch === '"') {
        let j = i + 1;
        while (j < n && text.charAt(j) !== ch) {
          if (text.charAt(j) === "\\") j++;
          j++;
        }
        j = Math.min(j + 1, n);
        push(text.slice(i, j), "str");
        i = j;
        continue;
      }

      const num = /^\d+(?:\.\d+)?/.exec(text.slice(i));
      if (num) {
        push(num[0], "num");
        i += num[0].length;
        continue;
      }

      const word = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(i));
      if (word) {
        const cls = KEYWORDS.test(word[0]) ? "kw" : (BUILTINS.test(word[0]) ? "fn" : null);
        push(word[0], cls);
        i += word[0].length;
        continue;
      }

      if (PUNCT.indexOf(ch) !== -1) {
        push(ch, "punc");
        i++;
        continue;
      }

      push(ch, null);
      i++;
    }

    return tokens;
  };

  const escapeHtml = function (value) {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  };

  const tokens = tokenize(source);

  const render = function (limit) {
    let html = "";
    let count = 0;

    for (let t = 0; t < tokens.length && count < limit; t++) {
      const token = tokens[t];
      const remaining = limit - count;
      const visible = remaining >= token.text.length ? token.text : token.text.slice(0, remaining);
      count += visible.length;

      const safe = escapeHtml(visible);
      html += token.cls ? '<span class="tk-' + token.cls + '">' + safe + "</span>" : safe;
    }

    el.innerHTML = html;
  };

  const output = $("[data-terminal-output]");
  const body = el.closest(".terminal-body");

  /* slower, more readable typing that loops forever */
  const CHAR_DELAY = 38;    /* ms per character */
  const LINE_DELAY = 220;   /* ms per line break */
  const HOLD_DELAY = 2800;  /* pause on the finished result */
  const RESTART_DELAY = 900;/* pause before typing again */

  let index = 0;

  const reset = function () {
    index = 0;
    el.textContent = "";
    if (body) body.classList.remove("is-done");
    if (output) output.classList.remove("is-visible");
  };

  const type = function () {
    if (index >= source.length) { finish(); return; }
    index++;
    render(index);
    const char = source.charAt(index - 1);
    window.setTimeout(type, char === "\n" ? LINE_DELAY : CHAR_DELAY);
  };

  const finish = function () {
    render(source.length);
    if (body) body.classList.add("is-done");
    if (output) window.setTimeout(function () { output.classList.add("is-visible"); }, 420);
    window.setTimeout(function () {
      reset();
      window.setTimeout(type, RESTART_DELAY);
    }, HOLD_DELAY);
  };

  reset();
  window.setTimeout(type, 600);
})();

/*-----------------------------------*\
  #HERO CARD TILT
\*-----------------------------------*/

(function () {
  const card = $("[data-tilt]");
  if (!card || reduceMotion || !canHover) return;

  const MAX = 8;

  const onMove = function (event) {
    const rect = card.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rotateX = (0.5 - py) * MAX * 2;
    const rotateY = (px - 0.5) * MAX * 2;
    card.style.transition = "transform 0.12s ease-out";
    card.style.transform = "perspective(1000px) rotateX(" + rotateX.toFixed(2) + "deg) rotateY(" + rotateY.toFixed(2) + "deg)";
  };

  const reset = function () {
    card.style.transition = "transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)";
    card.style.transform = "";
  };

  card.addEventListener("pointermove", onMove);
  card.addEventListener("pointerleave", reset);
})();

/*-----------------------------------*\
  #FOOTER YEAR
\*-----------------------------------*/

(function () {
  const el = $("[data-year]");
  if (el) el.textContent = new Date().getFullYear();
})();

/*-----------------------------------*\
  #WORK FILTER
\*-----------------------------------*/

(function () {
  const items = $$("[data-filter-item]");
  if (!items.length) return;

  const buttons = $$("[data-filter-btn]");
  const select = $("[data-select]");
  const selectBox = select ? select.closest(".filter-select-box") : null;
  const selectValue = $("[data-select-value]");
  const selectItems = $$("[data-select-item]");

  const apply = function (value) {
    const target = String(value || "all").toLowerCase().trim();
    items.forEach(function (item) {
      const match = target === "all" || target === item.getAttribute("data-category");
      item.classList.toggle("active", match);
    });
  };

  const syncButtons = function (label) {
    buttons.forEach(function (btn) {
      btn.classList.toggle("active", btn.textContent.trim() === label.trim());
    });
  };

  apply("all");

  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      apply(btn.textContent);
      syncButtons(btn.textContent);
      if (selectValue) selectValue.textContent = btn.textContent;
      if (selectBox) selectBox.classList.remove("is-open");
    });
  });

  if (select && selectBox) {
    select.addEventListener("click", function () {
      selectBox.classList.toggle("is-open");
    });
  }

  selectItems.forEach(function (item) {
    item.addEventListener("click", function () {
      const label = item.textContent;
      if (selectValue) selectValue.textContent = label;
      if (selectBox) selectBox.classList.remove("is-open");
      apply(label);
      syncButtons(label);
    });
  });

  document.addEventListener("click", function (event) {
    if (!selectBox) return;
    if (!selectBox.contains(event.target)) selectBox.classList.remove("is-open");
  });
})();

/*-----------------------------------*\
  #PACKAGE FILTER
\*-----------------------------------*/

(function () {
  const groups = $$("[data-package-group]");
  if (!groups.length) return;

  const buttons = $$("[data-package-filter-btn]");
  const select = $("[data-package-select]");
  const selectBox = select ? select.closest(".filter-select-box") : null;
  const selectValue = $("[data-package-select-value]");
  const selectItems = $$("[data-package-select-item]");

  const apply = function (value) {
    const target = String(value || "").toLowerCase().trim();
    groups.forEach(function (group) {
      group.classList.toggle("active", group.getAttribute("data-package-category") === target);
    });
  };

  const syncButtons = function (label) {
    buttons.forEach(function (btn) {
      btn.classList.toggle("active", btn.textContent.trim() === label.trim());
    });
  };

  apply(buttons.length ? buttons[0].textContent : "Plans");

  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      apply(btn.textContent);
      syncButtons(btn.textContent);
      if (selectValue) selectValue.textContent = btn.textContent;
      if (selectBox) selectBox.classList.remove("is-open");
    });
  });

  if (select && selectBox) {
    select.addEventListener("click", function () {
      selectBox.classList.toggle("is-open");
    });
  }

  selectItems.forEach(function (item) {
    item.addEventListener("click", function () {
      const label = item.textContent;
      if (selectValue) selectValue.textContent = label;
      if (selectBox) selectBox.classList.remove("is-open");
      apply(label);
      syncButtons(label);
    });
  });

  document.addEventListener("click", function (event) {
    if (!selectBox) return;
    if (!selectBox.contains(event.target)) selectBox.classList.remove("is-open");
  });
})();

/*-----------------------------------*\
  #PROJECT MODAL
\*-----------------------------------*/

(function () {
  const modal = $("[data-project-modal]");
  if (!modal) return;

  const overlay = $("[data-project-modal-overlay]");
  const closeBtn = $("[data-project-modal-close]");
  const img = $("[data-project-modal-img]");
  const titleEl = $("[data-project-modal-title]");
  const categoryEl = $("[data-project-modal-category]");
  const descriptionEl = $("[data-project-modal-description]");
  const openers = $$("[data-project-open]");

  const renderDescription = function (text) {
    if (!descriptionEl) return;
    descriptionEl.textContent = "";

    const raw = String(text || "");

    const appendText = function (value) {
      if (!value) return;
      const parts = value.split("\n");
      for (let i = 0; i < parts.length; i++) {
        if (parts[i]) descriptionEl.appendChild(document.createTextNode(parts[i]));
        if (i !== parts.length - 1) descriptionEl.appendChild(document.createElement("br"));
      }
    };

    const urlRegex = /https?:\/\/[^\s]+/g;
    let lastIndex = 0;
    let match;

    while ((match = urlRegex.exec(raw)) !== null) {
      const start = match.index;

      if (start > lastIndex) appendText(raw.slice(lastIndex, start));

      let url = match[0];
      let trailing = "";

      while (url.length && ".,);]".indexOf(url.charAt(url.length - 1)) !== -1) {
        trailing = url.charAt(url.length - 1) + trailing;
        url = url.slice(0, -1);
      }

      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = url;
      descriptionEl.appendChild(link);

      if (trailing) descriptionEl.appendChild(document.createTextNode(trailing));

      lastIndex = urlRegex.lastIndex;
    }

    if (lastIndex < raw.length) appendText(raw.slice(lastIndex));
  };

  const open = function (card) {
    if (!card) return;

    const title = card.getAttribute("data-project-title") || "";
    const category = card.getAttribute("data-project-category") || "";
    const description = card.getAttribute("data-project-description") || "";
    const image = card.getAttribute("data-project-modal-image") || card.getAttribute("data-project-image") || "";
    const alt = card.getAttribute("data-project-alt") || title;

    if (titleEl) titleEl.textContent = title;
    if (categoryEl) categoryEl.textContent = category;
    renderDescription(description);

    if (img && image) {
      img.src = image;
      img.alt = alt;
    }

    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
  };

  const close = function () {
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  };

  openers.forEach(function (btn) {
    btn.addEventListener("click", function (event) {
      event.preventDefault();
      open(btn.closest(".project-card"));
    });
  });

  if (overlay) overlay.addEventListener("click", close);
  if (closeBtn) closeBtn.addEventListener("click", close);

  window.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && modal.classList.contains("active")) close();
  });
})();

/*-----------------------------------*\
  #CONTACT FORM
\*-----------------------------------*/

(function () {
  const form = $("[data-form]");
  if (!form) return;

  const inputs = $$("[data-form-input]", form);
  const btn = $("[data-form-btn]", form);

  const update = function () {
    if (!btn) return;
    if (form.checkValidity()) btn.removeAttribute("disabled");
    else btn.setAttribute("disabled", "");
  };

  inputs.forEach(function (input) {
    input.addEventListener("input", update);
  });

  update();

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    form.reset();
    update();
  });
})();

/*-----------------------------------*\
  #BOOT PRELOADER
\*-----------------------------------*/

(function () {
  const boot = $("[data-boot]");
  if (!boot) return;

  const bar = $("[data-boot-bar]", boot);
  const status = $("[data-boot-status]", boot);

  const steps = [
    "Booting XRX-SCRIPTS",
    "Loading resources",
    "Optimizing performance",
    "Systems online"
  ];

  const finish = function () {
    if (boot.classList.contains("is-done")) return;
    boot.classList.add("is-done");
    window.setTimeout(function () {
      if (boot.parentNode) boot.parentNode.removeChild(boot);
    }, 700);
  };

  if (reduceMotion) { finish(); return; }

  let step = 0;

  const tick = function () {
    step++;
    if (bar) bar.style.width = Math.min(step / steps.length, 1) * 100 + "%";
    if (status) status.textContent = steps[Math.min(step - 1, steps.length - 1)];
    if (step < steps.length) window.setTimeout(tick, 240);
    else window.setTimeout(finish, 360);
  };

  window.setTimeout(tick, 160);
})();

/*-----------------------------------*\
  #TEXT SCRAMBLE
\*-----------------------------------*/

(function () {
  const nodes = $$("[data-scramble]");
  if (!nodes.length || reduceMotion) return;

  const CHARS = "!<>-_\\/[]{}=+*^?#";

  const scramble = function (el) {
    const final = el.getAttribute("data-scramble") || el.textContent;
    const length = final.length;
    const speed = 3;
    const total = length * speed;

    let frame = 0;

    const step = function () {
      let out = "";
      for (let i = 0; i < length; i++) {
        if (frame >= (i + 1) * speed) out += final.charAt(i);
        else out += CHARS.charAt(Math.floor(Math.random() * CHARS.length));
      }
      el.textContent = out;
      frame++;
      if (frame <= total) window.requestAnimationFrame(step);
      else el.textContent = final;
    };

    step();
  };

  window.setTimeout(function () { nodes.forEach(scramble); }, 1500);
})();

/*-----------------------------------*\
  #MAGNETIC BUTTONS
\*-----------------------------------*/

(function () {
  const nodes = $$("[data-magnetic]");
  if (!nodes.length || reduceMotion || !canHover) return;

  const STRENGTH = 0.3;
  const MAX = 9;

  nodes.forEach(function (node) {
    const onMove = function (event) {
      const rect = node.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) * STRENGTH;
      const dy = (event.clientY - (rect.top + rect.height / 2)) * STRENGTH;
      const x = Math.max(-MAX, Math.min(MAX, dx));
      const y = Math.max(-MAX, Math.min(MAX, dy));
      node.style.transform = "translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px)";
    };

    const reset = function () { node.style.transform = ""; };

    node.addEventListener("pointermove", onMove);
    node.addEventListener("pointerleave", reset);
  });
})();

/*-----------------------------------*\
  #CLICK RIPPLE
\*-----------------------------------*/

(function () {
  const targets = $$(".btn, .form-btn");
  if (!targets.length || reduceMotion) return;

  targets.forEach(function (el) {
    el.addEventListener("pointerdown", function (event) {
      const rect = el.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;

      const ripple = document.createElement("span");
      ripple.className = "ripple";
      ripple.style.width = size + "px";
      ripple.style.height = size + "px";
      ripple.style.left = event.clientX - rect.left + "px";
      ripple.style.top = event.clientY - rect.top + "px";

      el.appendChild(ripple);
      window.setTimeout(function () {
        if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
      }, 650);
    });
  });
})();

/*-----------------------------------*\
  #BACK TO TOP
\*-----------------------------------*/

(function () {
  const btn = $("[data-to-top]");
  if (!btn) return;

  const ring = $("[data-to-top-ring]");
  const CIRC = 113.1;

  if (ring) {
    ring.style.strokeDasharray = CIRC;
    ring.style.strokeDashoffset = CIRC;
  }

  let ticking = false;

  const update = function () {
    const y = window.scrollY || document.documentElement.scrollTop;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(y / max, 1) : 0;

    btn.classList.toggle("show", y > 500);
    if (ring) ring.style.strokeDashoffset = (CIRC * (1 - ratio)).toFixed(2);
  };

  const onScroll = function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { update(); ticking = false; });
  };

  btn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });

  update();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
})();

/*-----------------------------------*\
  #HERO PARALLAX
\*-----------------------------------*/

(function () {
  if (reduceMotion) return;

  const orbs = $$(".orb");
  if (!orbs.length) return;

  const factors = [0.07, -0.05, 0.1];
  let ticking = false;

  const update = function () {
    const y = window.scrollY || 0;
    for (let i = 0; i < orbs.length; i++) {
      orbs[i].style.setProperty("--py", (y * factors[i % factors.length]).toFixed(1) + "px");
    }
  };

  const onScroll = function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { update(); ticking = false; });
  };

  update();
  window.addEventListener("scroll", onScroll, { passive: true });
})();

/*-----------------------------------*\
  #MARQUEE
\*-----------------------------------*/

(function () {
  const marquee = $(".marquee");
  if (!marquee) return;

  const track = $(".marquee-track", marquee);
  const group = $(".marquee-group", marquee);
  if (!track || !group) return;

  const SPEED = 55;

  let width = 0;
  let offset = 0;
  let paused = false;
  let last = 0;

  const measure = function () { width = group.getBoundingClientRect().width; };

  const loop = function (now) {
    if (!last) last = now;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    if (!paused && width > 0) {
      offset -= SPEED * dt;
      if (offset <= -width) offset += width;
      track.style.transform = "translate3d(" + offset.toFixed(2) + "px, 0, 0)";
    }

    window.requestAnimationFrame(loop);
  };

  track.style.animation = "none";
  measure();

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  marquee.addEventListener("pointerenter", function () { paused = true; });
  marquee.addEventListener("pointerleave", function () { paused = false; });

  window.addEventListener("resize", measure);

  window.requestAnimationFrame(loop);
})();

/*-----------------------------------*\
  #COPY TO CLIPBOARD
\*-----------------------------------*/

(function () {
  const buttons = $$("[data-copy]");
  if (!buttons.length) return;

  const toast = $("[data-toast]");
  let timer = null;

  const showToast = function (message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(function () { toast.classList.remove("show"); }, 1800);
  };

  const copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }

    return new Promise(function (resolve) {
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      try { document.execCommand("copy"); } catch (error) { /* noop */ }
      document.body.removeChild(field);
      resolve();
    });
  };

  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const text = btn.getAttribute("data-copy") || "";
      if (!text) return;

      copy(text).then(function () {
        btn.classList.add("copied");
        showToast("Copied to clipboard");
        window.setTimeout(function () { btn.classList.remove("copied"); }, 1600);
      });
    });
  });
})();
