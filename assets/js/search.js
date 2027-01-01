import { init_shell } from "./shared.js";

init_shell();

const input = document.querySelector("[data-search-input]");
const status = document.querySelector("[data-search-status]");
const results = document.querySelector("[data-search-results]");
const archive = document.querySelector("[data-search-archive]");
let entries = [];

function render_result({ url, title }) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = url;
  link.textContent = title;
  item.append(link);
  return item;
}

function search() {
  const term = input.value.trim().toLowerCase();
  archive.hidden = Boolean(term);
  if (!term) {
    results.replaceChildren();
    status.textContent = "";
    return;
  }
  const matches = entries.filter(({ title, text }) =>
    `${title} ${text}`.replace(/\s+/g, " ").toLowerCase().includes(term),
  );
  results.replaceChildren(...matches.map(render_result));
  status.textContent = `${matches.length} found`;
}

async function load_entries() {
  try {
    const response = await fetch("/blog/search.json");
    if (!response.ok) throw new Error("search index request failed");
    entries = await response.json();
    search();
  } catch {
    status.textContent = "Couldn't load search, refresh to try again.";
  }
}

input.addEventListener("input", search);
load_entries();
