(() => {
  "use strict";
  const c = window.BIRTHDAY_BOOK;
  if (!c) return;
  const e = s => String(s ?? "").replace(/[&<>"']/g, x => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
  const text = String(c.heroTitle || "Happy birthday, beautiful.").trim();
  const words = text.split(/\s+/);
  const pivot = Math.max(2, Math.floor(words.length * .58));
  document.querySelector("#hero-title").innerHTML = words.length < 5 ? e(text) : `${e(words.slice(0,pivot).join(" "))}<br><em>${e(words.slice(pivot).join(" "))}</em>`;
  document.querySelector("#hero-description").textContent = c.heroDescription || "A collection of little moments.";
  document.querySelector("#hero-recipient").textContent = c.recipientName || "you";
  document.querySelector("#hero-cover-age").textContent = Number(c.age) || 26;
  document.querySelector("#closing-credit").textContent = `made with love · ${c.fromName || "someone special"}`;
  document.title = `Happy ${Number(c.age) || 26}th Birthday, ${c.recipientName || "You"} · A Little Book of You`;
})();
