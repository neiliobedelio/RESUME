/*
  Claude chat widget — drop-in, no dependencies.
  Usage:
    <script src="chat-widget.js"
            data-endpoint="https://portfolio-chat.YOURNAME.workers.dev"
            data-title="Ask about Neil's work"
            data-greeting="Hi! Ask me about Neil's projects, services, or how to get in touch."
            data-accent="#E8552D" defer></script>
*/
(() => {
  const s = document.currentScript;
  const cfg = {
    endpoint: s.dataset.endpoint,
    title: s.dataset.title || "Ask me anything",
    greeting: s.dataset.greeting || "Hi! How can I help?",
    accent: s.dataset.accent || "#E8552D",
    suggestions: (s.dataset.suggestions || "What does Neil do?|Is he available for freelance?|How do I contact him?").split("|"),
  };
  const history = [];

  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" }); // styles can't clash with your site
  root.innerHTML = `
  <style>
    :host { --accent:${cfg.accent}; --ink:#151515; --paper:#FBF8F3; --line:#E4DED4;
      font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
    * { box-sizing:border-box; }
    .fab { position:fixed; right:20px; bottom:20px; z-index:2147483000; width:56px; height:56px;
      border-radius:50%; border:0; background:var(--ink); color:#fff; cursor:pointer;
      box-shadow:0 6px 20px rgba(0,0,0,.22); display:grid; place-items:center;
      transition:transform .2s cubic-bezier(.2,.8,.2,1); }
    .fab:hover { transform:scale(1.06); }
    .fab::after { content:""; position:absolute; top:6px; right:6px; width:10px; height:10px;
      border-radius:50%; background:var(--accent); border:2px solid var(--ink); }
    .panel { position:fixed; right:20px; bottom:88px; z-index:2147483000; width:min(380px, calc(100vw - 32px));
      height:min(560px, calc(100vh - 120px)); background:var(--paper); color:var(--ink);
      border:1px solid var(--line); border-radius:18px; box-shadow:0 18px 50px rgba(0,0,0,.18);
      display:flex; flex-direction:column; overflow:hidden;
      opacity:0; transform:translateY(12px) scale(.98); pointer-events:none;
      transition:opacity .2s, transform .25s cubic-bezier(.2,.8,.2,1); }
    .panel.open { opacity:1; transform:none; pointer-events:auto; }
    header { padding:16px 18px; border-bottom:1px solid var(--line); display:flex; align-items:center; gap:10px; }
    header b { font-size:15px; letter-spacing:-.01em; flex:1; }
    header .dot { width:8px; height:8px; border-radius:50%; background:var(--accent); }
    header button { border:0; background:none; font-size:20px; cursor:pointer; color:#777; line-height:1; }
    .log { flex:1; overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:10px; }
    .msg { max-width:85%; padding:10px 13px; border-radius:14px; font-size:14px; line-height:1.45; white-space:pre-wrap; }
    .bot { background:#fff; border:1px solid var(--line); align-self:flex-start; border-bottom-left-radius:4px; }
    .me { background:var(--ink); color:#fff; align-self:flex-end; border-bottom-right-radius:4px; }
    .typing span { display:inline-block; width:6px; height:6px; margin:0 2px; border-radius:50%; background:#aaa;
      animation:b 1s infinite; } .typing span:nth-child(2){animation-delay:.15s} .typing span:nth-child(3){animation-delay:.3s}
    @keyframes b { 0%,60%,100%{opacity:.3;transform:none} 30%{opacity:1;transform:translateY(-3px)} }
    .chips { display:flex; flex-wrap:wrap; gap:6px; }
    .chips button { border:1px solid var(--line); background:#fff; border-radius:999px; padding:6px 11px;
      font:inherit; font-size:12.5px; cursor:pointer; color:var(--ink); }
    .chips button:hover { border-color:var(--accent); color:var(--accent); }
    form { display:flex; gap:8px; padding:12px; border-top:1px solid var(--line); }
    input { flex:1; border:1px solid var(--line); border-radius:12px; padding:11px 13px; font:inherit; font-size:14px;
      background:#fff; outline:none; } input:focus { border-color:var(--accent); }
    form button { border:0; border-radius:12px; padding:0 15px; background:var(--accent); color:#fff; font:inherit;
      font-weight:600; cursor:pointer; } form button:disabled { opacity:.5; cursor:default; }
    small { display:block; text-align:center; font-size:10.5px; color:#999; padding:0 0 8px; }
    @media (prefers-reduced-motion: reduce) { * { transition:none !important; animation:none !important; } }
  </style>
  <button class="fab" aria-label="Open chat">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>
  </button>
  <section class="panel" role="dialog" aria-label="${cfg.title}">
    <header><span class="dot"></span><b>${cfg.title}</b><button class="close" aria-label="Close">×</button></header>
    <div class="log" aria-live="polite"></div>
    <form><input placeholder="Type a question…" maxlength="1000" aria-label="Message" /><button>Send</button></form>
    <small>AI assistant · answers may be imperfect</small>
  </section>`;
  document.body.appendChild(host);

  const $ = q => root.querySelector(q);
  const panel = $(".panel"), log = $(".log"), form = $("form"), input = $("input"), send = $("form button");

  const add = (text, who) => {
    const el = document.createElement("div");
    el.className = `msg ${who}`;
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  };

  add(cfg.greeting, "bot");
  const chips = document.createElement("div");
  chips.className = "chips";
  cfg.suggestions.forEach(q => {
    const b = document.createElement("button");
    b.textContent = q;
    b.onclick = () => ask(q);
    chips.appendChild(b);
  });
  log.appendChild(chips);

  const toggle = open => {
    panel.classList.toggle("open", open);
    if (open) setTimeout(() => input.focus(), 150);
  };
  $(".fab").onclick = () => toggle(!panel.classList.contains("open"));
  $(".close").onclick = () => toggle(false);
  document.addEventListener("keydown", e => e.key === "Escape" && toggle(false));

  async function ask(text) {
    text = text.trim();
    if (!text || send.disabled) return;
    chips.remove();
    add(text, "me");
    history.push({ role: "user", content: text });
    input.value = "";
    send.disabled = true;
    const typing = add("", "bot typing");
    typing.innerHTML = "<span></span><span></span><span></span>";
    try {
      const r = await fetch(cfg.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      typing.remove();
      add(data.reply, "bot");
      history.push({ role: "assistant", content: data.reply });
    } catch (e) {
      typing.remove();
      add("Sorry — I couldn't reach the assistant. Please try again in a moment.", "bot");
      history.pop();
    } finally {
      send.disabled = false;
      input.focus();
    }
  }
  form.onsubmit = e => { e.preventDefault(); ask(input.value); };
})();
