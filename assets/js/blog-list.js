import { matches_tags, init_tag_chips } from "./shared.js";

const search_storage_key = "cv.blogSearch";
const tags_storage_key = "cv.blogActiveTags";

let post_texts = new Map();
let text_index_requested = false;

async function load_post_texts() {
  text_index_requested = true;
  try {
    const response = await fetch("/blog/search.json");
    if (!response.ok) return;
    const entries = await response.json();
    post_texts = new Map(
      entries.map((entry) => [
        entry.url,
        entry.text.replace(/\s+/g, " ").toLowerCase(),
      ]),
    );
  } catch {}
}

function post_matches(item, search_term, active_tags) {
  const href = item.querySelector(".blog_post_item").getAttribute("href");
  return (
    matches_tags(item, active_tags) &&
    (item.dataset.title.toLowerCase().includes(search_term) ||
      post_texts.get(href)?.includes(search_term))
  );
}

function init_search_and_filters() {
  const tag_list = document.querySelector("[data-blog-tag-list]");
  const search_input = document.querySelector("[data-blog-search]");
  const clear_button = document.querySelector("[data-blog-clear-filters]");
  const active_count_el = document.querySelector(
    "[data-blog-tag-active-count]",
  );
  const groups = document.querySelectorAll("[data-blog-year-group]");

  const stored_tags = JSON.parse(
    sessionStorage.getItem(tags_storage_key) || "[]",
  );
  search_input.value = sessionStorage.getItem(search_storage_key) || "";
  tag_list.querySelectorAll(".tag_chip").forEach((chip) => {
    chip.classList.toggle("is_active", stored_tags.includes(chip.dataset.tag));
  });

  const persist_and_apply = () => {
    const active_tags = new Set(
      [...tag_list.querySelectorAll(".tag_chip.is_active")].map(
        (chip) => chip.dataset.tag,
      ),
    );
    const search_term = search_input.value.trim().toLowerCase();

    sessionStorage.setItem(search_storage_key, search_input.value);
    sessionStorage.setItem(tags_storage_key, JSON.stringify([...active_tags]));
    clear_button.hidden = active_tags.size === 0 && !search_input.value;
    active_count_el.textContent = `(${active_tags.size})`;
    active_count_el.hidden = active_tags.size === 0;

    groups.forEach((group) => {
      const items = [...group.querySelectorAll("li[data-tags]")];
      items.forEach((item) => {
        item.hidden = !post_matches(item, search_term, active_tags);
      });
      group.classList.toggle(
        "has_no_match",
        items.every((item) => item.hidden),
      );
    });
  };

  const search_changed = async () => {
    persist_and_apply();
    if (!search_input.value || text_index_requested) return;
    await load_post_texts();
    persist_and_apply();
  };

  search_input.addEventListener("input", search_changed);
  init_tag_chips(tag_list, ".tag_chip", persist_and_apply);

  clear_button.addEventListener("click", () => {
    search_input.value = "";
    tag_list
      .querySelectorAll(".tag_chip.is_active")
      .forEach((chip) => chip.classList.remove("is_active"));
    persist_and_apply();
  });

  search_changed();
}

init_search_and_filters();
