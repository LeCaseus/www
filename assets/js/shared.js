export function init_typewriter() {
  const typewriter_el = document.querySelector("[data-typewriter]");
  if (!typewriter_el) return;

  const lines = JSON.parse(typewriter_el.getAttribute("data-typewriter"));

  const text_node = document.createTextNode("");
  const cursor = document.createElement("span");

  cursor.className = "typewriter_cursor";

  typewriter_el.innerHTML = "";
  typewriter_el.appendChild(text_node);
  typewriter_el.appendChild(cursor);

  let line_index = 0;
  let char_index = 0;
  let mode = "typing";
  let hold_ticks = 0;

  const tick = () => {
    const current_line = lines[line_index];

    if (mode === "typing") {
      char_index++;

      if (char_index > current_line.length) {
        mode = "holding";
        hold_ticks = 38;
      }
    } else if (mode === "holding") {
      hold_ticks--;

      if (hold_ticks <= 0) {
        mode = "erasing";
      }
    } else if (mode === "erasing") {
      char_index--;

      if (char_index <= 0) {
        mode = "typing";
        line_index = (line_index + 1) % lines.length;
      }
    }

    text_node.nodeValue = current_line.slice(0, char_index);

    const delay =
      mode === "typing"
        ? 32 + Math.random() * 30
        : mode === "erasing"
          ? 14
          : 60;

    setTimeout(tick, delay);
  };

  tick();
}

export function init_specimen_viewers(
  model_url,
  use_draco,
  selector = "[data-specimen-viewer]",
) {
  const wrappers = document.querySelectorAll(selector);
  if (!wrappers.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(async (entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const { init_specimen_viewer } = await import("./specimen.js");
        init_specimen_viewer(entry.target, model_url, use_draco);
      });
    },
    { rootMargin: "200px" },
  );

  wrappers.forEach((wrapper) => observer.observe(wrapper));
}

export function init_hero_ecg() {
  const ecg_wrap = document.querySelector(".footer_bar .ecg");
  const ecg_svg = ecg_wrap.querySelector("svg");
  const bpm_el = document.querySelector("[data-bpm]");

  const width = 1200;
  const height = 96;
  const baseline_y = height * 0.55;
  const base_speed = 80;

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  ecg_svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  ecg_svg.setAttribute("preserveAspectRatio", "none");
  ecg_svg.appendChild(path);

  const app_main = document.querySelector(".app_main");
  const get_scroll_position = () => window.scrollY + app_main.scrollTop;

  let intensity = 1;
  let pointer_inside = false;
  let stress_until = 0;
  let scroll_energy = 0;
  let last_scroll_y = get_scroll_position();
  let last_scroll_time = performance.now();
  let points = [];
  let cursor_x = 0;
  let scroll_offset = 0;
  let last_frame_time = performance.now();

  let ecg_samples = null;
  let ecg_cursor_index = 0;

  const add_ecg_sample = () => {
    if (!ecg_samples) return;
    const pixels_per_sample = 2.2 / Math.min(1.6, intensity);
    const y =
      baseline_y -
      ecg_samples[ecg_cursor_index] * 30 * Math.min(1.6, intensity);
    points.push([cursor_x, y]);
    cursor_x += pixels_per_sample;
    ecg_cursor_index = (ecg_cursor_index + 1) % ecg_samples.length;
  };

  fetch("/ecg_waveform/ecg_loop.json")
    .then((response) => response.json())
    .then((data) => {
      ecg_samples = data.samples;
      while (cursor_x < width * 1.2) add_ecg_sample();
    })
    .catch(() => {});

  const draw_path = () => {
    let d = "";
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      d +=
        (i === 0 ? "M" : "L") +
        (x - scroll_offset).toFixed(1) +
        " " +
        y.toFixed(1) +
        " ";
    }
    path.setAttribute("d", d);
  };

  const animate = (time) => {
    const delta_seconds = (time - last_frame_time) / 1000;
    last_frame_time = time;

    const target_intensity =
      performance.now() < stress_until
        ? 2.4
        : pointer_inside
          ? 1.6
          : 1 + Math.min(1.2, scroll_energy * 0.012);
    intensity +=
      (target_intensity - intensity) * Math.min(1, delta_seconds * 4);
    scroll_energy *= Math.max(0, 1 - delta_seconds * 2.2);

    const speed_multiplier = 1 + (intensity - 1) * 0.6;
    scroll_offset += base_speed * speed_multiplier * delta_seconds;

    while (points.length > 4 && points[1][0] - scroll_offset < -20)
      points.shift();
    while (ecg_samples && cursor_x - scroll_offset < width * 1.2)
      add_ecg_sample();

    draw_path();
    requestAnimationFrame(animate);
  };

  const on_scroll = () => {
    const now = performance.now();
    const current_scroll_y = get_scroll_position();
    const distance = Math.abs(current_scroll_y - last_scroll_y);
    const elapsed = Math.max(16, now - last_scroll_time);
    scroll_energy = Math.min(
      120,
      scroll_energy * 0.6 + (distance / elapsed) * 60,
    );
    last_scroll_y = current_scroll_y;
    last_scroll_time = now;
  };
  window.addEventListener("scroll", on_scroll, { passive: true });
  app_main.addEventListener("scroll", on_scroll, { passive: true });

  ecg_wrap.addEventListener("pointerenter", () => {
    pointer_inside = true;
  });
  ecg_wrap.addEventListener("pointerleave", () => {
    pointer_inside = false;
  });
  ecg_wrap.addEventListener("pointerdown", () => {
    stress_until = performance.now() + 900;
  });
  ecg_wrap.addEventListener(
    "touchstart",
    () => {
      pointer_inside = true;
      stress_until = performance.now() + 900;
    },
    { passive: true },
  );
  ecg_wrap.addEventListener("touchend", () => {
    pointer_inside = false;
  });

  requestAnimationFrame(animate);

  const update_bpm = () => {
    const base_bpm = 64 + (intensity - 1) * 42;
    const wobble = Math.sin(Date.now() / 4200) * 3 + Math.random() * 2;
    bpm_el.textContent = Math.max(
      58,
      Math.min(168, Math.round(base_bpm + wobble)),
    );
  };
  update_bpm();
  setInterval(update_bpm, 700);
}

export function init_eeg_trace() {
  const eeg_svg = document.querySelector(".ecg_framed svg");
  if (!eeg_svg) return;

  const width = 400;
  const baseline_y = 42;
  const amplitude = 34;
  const units_per_sample = 1.5;
  const scroll_speed = 60;

  const path = eeg_svg.querySelector("path");
  let samples = null;
  let scroll_offset = 0;
  let last_frame_time = 0;

  const draw_path = () => {
    const first_index = Math.floor(scroll_offset / units_per_sample);
    const shift = scroll_offset % units_per_sample;
    let d = "";
    for (
      let x = -shift, i = first_index;
      x <= width;
      x += units_per_sample, i++
    ) {
      const y = baseline_y - samples[i % samples.length] * amplitude;
      d += `${d ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    path.setAttribute("d", d);
  };

  const animate = (time) => {
    scroll_offset += (scroll_speed * (time - last_frame_time)) / 1000;
    last_frame_time = time;
    draw_path();
    requestAnimationFrame(animate);
  };

  fetch("/eeg_waveform/eeg_loop.json")
    .then((response) => response.json())
    .then((data) => {
      samples = data.samples;
      last_frame_time = performance.now();
      requestAnimationFrame(animate);
    })
    .catch(() => {});
}

export function init_shell_toggle() {
  const checkbox = document.querySelector("[data-shell-toggle]");
  const root = document.documentElement;
  checkbox.checked = root.hasAttribute("data-maximal");
  checkbox.addEventListener("change", () => {
    root.toggleAttribute("data-maximal", checkbox.checked);
    localStorage.setItem("cv.shell", checkbox.checked ? "on" : "off");
  });
}

export function start_clock() {
  const pad = (number) => String(number).padStart(2, "0");
  const tick = () => {
    const now = new Date();
    const formatted = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;
    document
      .querySelectorAll("[data-clock]")
      .forEach((el) => (el.textContent = formatted));
  };
  tick();
  setInterval(tick, 1000);
}

export function init_mobile_nav() {
  const toggle = document.getElementById("mobile-nav-check");
  document.querySelectorAll(".nav_panel .nav_link").forEach((link) => {
    link.addEventListener("click", () => {
      toggle.checked = false;
    });
  });
}

function format_relative_time(iso_string) {
  const then = new Date(iso_string).getTime();
  const diff_seconds = Math.floor((Date.now() - then) / 1000);

  if (diff_seconds < 60) return "just now";
  const diff_minutes = Math.floor(diff_seconds / 60);
  if (diff_minutes < 60) return `${diff_minutes}m ago`;
  const diff_hours = Math.floor(diff_minutes / 60);
  if (diff_hours < 24) return `${diff_hours}h ago`;
  const diff_days = Math.floor(diff_hours / 24);
  if (diff_days < 7) return `${diff_days}d ago`;

  return new Date(iso_string).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function init_relative_timestamps() {
  document.querySelectorAll("[data-iso]").forEach((el) => {
    el.textContent = format_relative_time(el.dataset.iso);
  });
}

export function escape_html(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

function init_back_to_top() {
  const dock = document.querySelector("[data-top-dock]");
  dock.querySelector("[data-back-to-top]").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    document
      .querySelector(".app_main")
      .scrollTo({ top: 0, behavior: "smooth" });
  });
  new IntersectionObserver(([entry]) => {
    dock.hidden = entry.isIntersecting;
  }).observe(document.querySelector("[data-top-sentinel]"));
}

function init_copy_link() {
  document.querySelectorAll("[data-copy-link]").forEach((element) => {
    const original_label = element.textContent;
    element.addEventListener("click", async (event) => {
      event.preventDefault();
      try {
        await navigator.clipboard.writeText(
          element.dataset.permalink || element.href,
        );
        element.textContent = "Copied!";
      } catch {
        element.textContent = "Failed";
      }
      setTimeout(() => {
        element.textContent = original_label;
      }, 1500);
    });
  });
}

export function init_shell() {
  init_back_to_top();
  init_hero_ecg();
  init_shell_toggle();
  start_clock();
  init_mobile_nav();
  init_copy_link();
}

export function matches_tags(el, active_tags) {
  if (active_tags.size === 0) return true;
  const el_tags = el.dataset.tags ? el.dataset.tags.split("||") : [];
  return [...active_tags].some((tag) => el_tags.includes(tag));
}

export function init_tag_chips(tag_list, chip_selector, on_change) {
  tag_list.addEventListener("click", (event) => {
    const chip = event.target.closest(chip_selector);
    if (!chip) return;
    chip.classList.toggle("is_active");
    on_change();
  });
}

export function render_link(url, label) {
  const trimmed_url = (url || "").trim();
  if (!/^https?:\/\//i.test(trimmed_url)) return "";
  const text = label ?? trimmed_url.replace(/^https?:\/\//i, "");
  return `<a href="${escape_html(trimmed_url)}" target="_blank" rel="nofollow ugc noopener">${escape_html(text)}</a>`;
}
