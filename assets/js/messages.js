import { escape_html, render_link } from "./shared.js";

const messages_endpoint = "/api/messages";

let message_token = "";

async function refresh_message_token() {
  try {
    const response = await fetch(`${messages_endpoint}/token`, {
      cache: "no-store",
    });
    if (response.ok) message_token = (await response.json()).token ?? "";
  } catch {}
}

export function parse_server_timestamp(server_timestamp) {
  return new Date(`${server_timestamp.replace(" ", "T")}Z`);
}

export function format_message_date(server_timestamp) {
  const date = parse_server_timestamp(server_timestamp);
  if (Number.isNaN(date.getTime())) return server_timestamp;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function render_reply(entry) {
  if (!entry.reply_message) return "";
  return `
    <div class="message_entry_reply">
      <span class="message_entry_reply_label">↳ reply</span>
      <p>${escape_html(entry.reply_message)}</p>
    </div>`;
}

export function render_message(entry) {
  const display_name = entry.name?.trim()
    ? escape_html(entry.name.trim())
    : "anonymous";
  const website_html = render_link(entry.website);
  const reply_html = render_reply(entry);
  return `
    <li class="message_entry">
      <div class="message_entry_header">
        <span class="message_entry_name">${display_name}</span>
        ${website_html ? `<span class="message_entry_website">${website_html}</span>` : ""}
        <span class="message_entry_date">${format_message_date(entry.created_at)}</span>
      </div>
      <p class="message_entry_text">${escape_html(entry.message)}</p>
      ${reply_html}
    </li>
  `;
}

export async function fetch_messages(page) {
  const response = await fetch(
    `${messages_endpoint}?page=${encodeURIComponent(page)}`,
  );
  if (!response.ok) throw new Error("messages request failed");
  return response.json();
}

export function init_message_form({
  page,
  form,
  published_text,
  held_text,
  on_published,
}) {
  const message_input = form.elements.message;
  const submit_button = form.querySelector('[type="submit"]');
  const status_element = form.querySelector('[role="status"]');
  const count_box = form.querySelector(".message_form_char_count");
  const count_element = count_box.querySelector("span");

  const field_value = (field_name) => form.elements[field_name].value.trim();

  const update_count = () => {
    const length = message_input.value.length;
    count_element.textContent = length;
    count_box.classList.toggle("message_form_char_count_warning", length > 900);
  };

  const set_status = (text, kind) => {
    status_element.textContent = text;
    status_element.classList.toggle("message_form_status_ok", kind === "ok");
    status_element.classList.toggle(
      "message_form_status_error",
      kind === "err",
    );
  };

  message_input.addEventListener("input", update_count);
  refresh_message_token();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = field_value("message");
    if (!message) {
      set_status("message can't be empty.", "err");
      return;
    }

    const payload = {
      name: field_value("name") || undefined,
      website: field_value("website") || undefined,
      message,
      page,
      token: message_token || undefined,
      fax: form.elements.fax.value,
    };

    submit_button.disabled = true;
    set_status("sending…");

    try {
      const response = await fetch(messages_endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 429) {
        set_status("hourly limit reached — try again later.", "err");
        return;
      }

      if (!response.ok) {
        if (response.status === 400) refresh_message_token();
        const error_body = await response.json().catch(() => null);
        set_status(
          error_body?.message || "something didn't go through — try again.",
          "err",
        );
        return;
      }

      const { status } = await response.json();
      form.reset();
      update_count();
      if (status === "approved") {
        set_status(published_text, "ok");
        on_published();
        return;
      }
      set_status(held_text, "ok");
    } catch {
      set_status("couldn't reach the server — try again in a bit.", "err");
    } finally {
      submit_button.disabled = false;
    }
  });
}
