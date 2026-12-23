import { escape_html, render_link } from "./shared.js";
import {
  fetch_messages,
  init_message_form,
  parse_server_timestamp,
  render_reply,
} from "./messages.js";

const section = document.querySelector("[data-discussion]");
const page = section.dataset.page;
const list_element = section.querySelector("[data-discussion-list]");
const entry_count_element = section.querySelector(
  "[data-discussion-entry-count]",
);

const webmention_labels = {
  like: { level: "like", text: "liked:" },
  repost: { level: "quote", text: "reposted:" },
  reply: { level: "reply", text: "replied" },
  mention: { level: "note", text: "mentioned this post" },
};

async function fetch_webmentions(target_url) {
  const response = await fetch(
    `/api/webmentions?target=${encodeURIComponent(target_url)}`,
  );
  if (!response.ok) throw new Error("webmentions request failed");
  return response.json();
}

function format_stamp(server_timestamp) {
  const date = parse_server_timestamp(server_timestamp);
  if (Number.isNaN(date.getTime())) return server_timestamp;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function render_avatar(photo_url) {
  const trimmed_url = (photo_url || "").trim();
  if (!/^https:\/\//i.test(trimmed_url)) return "";
  return `<img class="message_entry_avatar" src="${escape_html(trimmed_url)}" alt="" width="20" height="20" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
}

function render_entry(created_at, name_html, body_html, extra_html = "") {
  return `
    <li class="message_entry">
      <div class="message_entry_header">
        <span class="message_entry_time">[${escape_html(format_stamp(created_at))}]</span>
        <span class="message_entry_name">${name_html}:</span>
      </div>
      ${body_html}
      ${extra_html}
    </li>
  `;
}

function render_comment(message) {
  const name = message.name?.trim() || "anonymous";
  const name_html = render_link(message.website, name) || escape_html(name);
  return render_entry(
    message.created_at,
    name_html,
    `<p class="message_entry_text">${escape_html(message.message)}</p>`,
    render_reply(message),
  );
}

function reacji_of(mention) {
  if (mention.type !== "like") return "";
  const content = (mention.content || "").trim();
  const is_single_emoji =
    /^\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*$/u.test(
      content,
    );
  return is_single_emoji ? content : "";
}

function render_mention(mention) {
  const name = mention.author_name?.trim() || "someone";
  const name_html =
    render_link(mention.author_url || mention.source, name) ||
    escape_html(name);

  if (mention.type === "reply" && mention.content) {
    const read_more_html = ` | <span class="level_badge" data-lvl="reply">read more:</span> ${render_link(mention.source, mention.source)}`;
    return render_entry(
      mention.created_at,
      name_html,
      `<p class="message_entry_text">${escape_html(mention.content)}${read_more_html}</p>`,
    );
  }

  const { level, text: label_text } =
    webmention_labels[mention.type] ?? webmention_labels.mention;
  const reacji = reacji_of(mention);
  const text = reacji ? `reacted ${reacji}:` : label_text;
  const badge = `<span class="level_badge" data-lvl="${level}">${text}</span>`;
  const source_html = render_link(mention.source, mention.source);
  const is_like_or_repost =
    mention.type === "like" || mention.type === "repost";
  const lead = is_like_or_repost
    ? `${render_avatar(mention.author_photo)}${badge} originally posted at`
    : `${badge} at`;
  return render_entry(
    mention.created_at,
    name_html,
    `<p class="message_entry_text">${lead} ${source_html}</p>`,
  );
}

async function load_discussion() {
  const [messages_result, mentions_result] = await Promise.allSettled([
    page ? fetch_messages(page) : [],
    fetch_webmentions(section.dataset.targetUrl),
  ]);

  const nothing_loaded =
    mentions_result.status === "rejected" &&
    (!page || messages_result.status === "rejected");
  if (nothing_loaded) {
    entry_count_element.textContent = "—";
    list_element.innerHTML =
      '<li class="empty_message">couldn\'t load the log, refresh to try again.</li>';
    return;
  }

  const items = [
    ...(messages_result.value ?? []).map((message) => ({
      created_at: parse_server_timestamp(message.created_at),
      html: render_comment(message),
    })),
    ...(mentions_result.value ?? []).map((mention) => ({
      created_at: parse_server_timestamp(mention.created_at),
      html: render_mention(mention),
    })),
  ].sort((first, second) => first.created_at - second.created_at);

  entry_count_element.textContent = items.length;
  list_element.innerHTML = items.length
    ? items.map((item) => item.html).join("")
    : '<li class="empty_message">nothing logged yet.</li>';
}

function init_jump_to_form(form) {
  const dock = document.querySelector("[data-jump-dock]");
  dock.querySelector("[data-jump-form]").addEventListener("click", () => {
    form.scrollIntoView({ behavior: "smooth", block: "center" });
    form.elements.message.focus({ preventScroll: true });
  });
  new IntersectionObserver(([entry]) => {
    dock.hidden = entry.isIntersecting;
  }).observe(form);
}

list_element.addEventListener(
  "error",
  (event) => {
    if (event.target.matches(".message_entry_avatar")) event.target.remove();
  },
  true,
);

const form = section.querySelector("[data-discussion-form]");
if (form) {
  init_message_form({
    page,
    form,
    published_text: "posted, thanks for reading.",
    held_text:
      "sent, but it was held for review. it will appear once i've read it.",
    on_published: load_discussion,
  });
  init_jump_to_form(form);
}

load_discussion();
