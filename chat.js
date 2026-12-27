import { createElement, MessageCircle, Send } from "lucide";
import { roomHTML, roomText } from "./room-labels.js";
import "./chat.css";

export function roomChat(column, post, { room, user }) {
  const panel = document.createElement("section");
  panel.id = "room-chat";
  panel.className = "panel";
  const hint = roomText("सर्वांना संदेश पाठवा", "Message everyone");
  panel.innerHTML = `
    <button class="chat-heading" aria-expanded="true" aria-controls="chat-body">
      ${createElement(MessageCircle).outerHTML}
      ${roomHTML("गप्पा", "Room chat")}<strong hidden></strong><b>−</b>
    </button>
    <div id="chat-body">
      <div class="chat-log" role="log" aria-label="${roomText("गप्पा", "Room chat")}" tabindex="0"></div>
      <form>
        <input type="text" dir="auto" maxlength="300" required autocomplete="off"
          placeholder="${hint}" aria-label="${hint}" enterkeyhint="send">
        <button type="submit" aria-label="${roomText("पाठवा", "Send")}" disabled>
          ${createElement(Send).outerHTML}
        </button>
      </form>
      <div role="alert"></div>
    </div>`;
  column.append(panel);
  const find = (s) => panel.querySelector(s);
  const heading = find(".chat-heading"), badge = find("strong"),
    body = find("#chat-body"), log = find(".chat-log"), form = find("form"),
    input = find("input"), send = find("form button"), error = find("[role=alert]");
  let connected = false, sending = false, unread = 0;
  const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

  function update() {
    send.disabled = !connected || sending || !input.value.trim();
    badge.hidden = !unread;
    badge.textContent = String(unread);
  }
  heading.onclick = () => {
    body.hidden = !body.hidden;
    heading.setAttribute("aria-expanded", String(!body.hidden));
    find("b").textContent = body.hidden ? "+" : "−";
    if (!body.hidden) {
      unread = 0;
      log.scrollTop = log.scrollHeight;
      update();
    }
  };
  function append({ user: sender, text, at }) {
    const bubble = document.createElement("div");
    bubble.className = sender === user ? "mine" : "theirs";
    const meta = document.createElement("div");
    meta.textContent = sender + " · " + clock.format(at);
    const content = document.createElement("div");
    content.dir = "auto";
    content.textContent = text;
    bubble.append(meta, content);
    log.append(bubble);
    if (log.childElementCount > 50) log.firstElementChild.remove();
  }
  input.oninput = update;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (send.disabled) return;
    const draft = input.value;
    sending = true;
    error.textContent = "";
    update();
    input.focus({ preventScroll: true });
    try {
      await post("chat", { code: room, text: draft.trim() });
      if (input.value === draft) input.value = "";
    } catch (err) {
      error.textContent = err.message;
    } finally {
      sending = false;
      update();
    }
  };
  return {
    connect(messages) {
      connected = true;
      log.replaceChildren();
      messages.forEach(append);
      log.scrollTop = log.scrollHeight;
      update();
    },
    disconnect() {
      connected = false;
      update();
    },
    receive(message) {
      const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 32;
      append(message);
      if (body.hidden && message.user !== user) unread++;
      if (follow || message.user === user) log.scrollTop = log.scrollHeight;
      update();
    },
  };
}
