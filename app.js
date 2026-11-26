(() => {
  "use strict";
  const config = window.BIRTHDAY_BOOK;
  if (!config) { document.body.insertAdjacentHTML("afterbegin", "<p>Missing content.js. Keep it next to index.html.</p>"); return; }

  const $ = (selector) => document.querySelector(selector);
  const book = $("#book");
  const bookLeft = $("#book-left");
  const bookRight = $("#book-right");
  const prevButton = $("#prev-page");
  const nextButton = $("#next-page");
  const pageCounter = $("#page-counter");
  const progressFill = $("#progress-fill");
  const chapterSelect = $("#chapter-select");
  const mobileQuery = window.matchMedia("(max-width: 760px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const escapeHTML = (s = "") => String(s ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[ch]));
  const e = escapeHTML;
  const pad = n => String(n).padStart(2, "0");
  const age = Number(config.age) || 26;
  const audioType = src => {
    const clean = String(src || "").split(/[?#]/,1)[0].toLowerCase();
    if (clean.endsWith(".aac")) return "audio/aac";
    if (clean.endsWith(".m4a") || clean.endsWith(".mp4")) return "audio/mp4";
    if (clean.endsWith(".mp3")) return "audio/mpeg";
    if (clean.endsWith(".ogg") || clean.endsWith(".oga")) return "audio/ogg";
    if (clean.endsWith(".wav")) return "audio/wav";
    return "";
  };
  const audioSource = src => `<source src="${e(src)}"${audioType(src) ? ` type="${audioType(src)}"` : ""}>`;
  const safeFilePath = src => /^(?:\.\/?|assets\/)[^<>"']+$/i.test(String(src || ""));
  // Accept ordinary YouTube links and convert them to safe iframe embed URLs.
  const youtubeEmbedURL = value => {
    const input = String(value || "").trim();
    let id = /^[a-zA-Z0-9_-]{11}$/.test(input) ? input : "";
    if (!id) {
      let url;
      try { url = new URL(input); } catch (_) { return ""; }
      if (!['https:', 'http:'].includes(url.protocol)) return "";
      const host = url.hostname.toLowerCase().replace(/^www\./, "");
      if (host === "youtu.be") {
        id = url.pathname.split("/")[1] || "";
      } else if (["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(host)) {
        if (url.pathname === "/watch") id = url.searchParams.get("v") || "";
        else if (/^\/(embed|shorts|live|v)\//.test(url.pathname)) id = url.pathname.split("/")[2] || "";
      }
    }
    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) return "";
    return `https://www.youtube.com/embed/${id}?rel=0&playsinline=1`;
  };
  let position = 0;
  let turning = false;
  let madeWish = false;
  let pendingTimer = null;

  const photos = Array.isArray(config.photos) ? config.photos : [];
  const covers = Array.isArray(config.covers) ? config.covers.slice(0, 1) : [];
  const photoPages = photos.map((photo, i) => ({kind: "photo", photo, photoIndex: i, label: photo.title || `Memory ${i+1}`}));
  // Keep each chapter aligned on facing pages even when an odd number of photos is added.
  if (photoPages.length % 2) photoPages.push({kind: "photo-pause", label: "The little moments"});
  const pages = [
    {kind: "cover", label: "The cover"},
    {kind: "birthday-card", label: "Open your birthday card"},
    {kind: "dedication", label: "A note for you"},
    {kind: "photo-intro", label: "Our favorite memories"},
    ...photoPages,
    {kind: "music-intro", label: "One little song"},
    {kind: "audio", label: "Happy Birthday song"},
    {kind: "video-intro", label: "Something to say"},
    {kind: "video", label: "A video from me"},
    {kind: "letter-prelude", label: "One last chapter"},
    {kind: "envelope", label: "For your eyes only"},
    {kind: "letter", label: "My birthday letter"},
    {kind: "wish", label: "Make a wish"},
    {kind: "back", label: "The end (for now)"},
    {kind: "endpaper", label: "Made with love"}
  ];
  const isMobile = () => mobileQuery.matches;
  const lastIndex = () => isMobile() ? pages.length - 1 : Math.max(0, pages.length - 2);
  const pageFooter = n => `<div class="page__footer"><span>A LITTLE BOOK OF YOU</span><span>${pad(n+1)} / ${pad(pages.length)}</span></div>`;

  document.title = `Happy ${age}th Birthday, ${config.recipientName || "You"} · A Little Book of You`;
  function renderPage(page, n) {
    if (!page) return `<div class="page page--blank"></div>`;
    switch (page.kind) {
      case "cover":
        return `<div class="page page--cover"><div class="cover-content"><div class="cover-content__border">
          <div class="cover-content__top">A VERY SPECIAL EDITION</div><div class="cover-content__ornament">❦</div>
          <div class="cover-content__age">${e(age)}</div><div class="cover-content__word">lovely years<br>of you</div>
          <div class="cover-content__line"></div><div class="cover-content__name">FOR ${e(config.recipientFullName || config.recipientName)}</div>
          <div class="cover-content__bottom">MADE WITH LOVE · CHAPTER ${e(age)}</div>
          </div></div></div>`;
      case "dedication":
        return `<div class="page page--dedication"><div class="dedication">
          <div class="dedication__mini">A NOTE BEFORE WE BEGIN</div>
          <div class="dedication__flower" aria-hidden="true">❦</div>
          <h2>Happy <em>${e(age)}th</em><br>birthday, ${e(config.recipientName || "beautiful")}.</h2>
          <p class="dedication__paragraph">${e(config.dedication)}</p>
          <p class="dedication__note">${e(config.dedicationNote)}</p>
          ${pageFooter(n)}
          </div></div>`;
      case "photo": {
        const p = page.photo;
        return `<div class="page page--photo"><div class="photo-head"><div class="page__eyebrow">${e(p.date || "A FAVORITE MEMORY")}</div><span class="photo-head__index">no. ${pad(page.photoIndex + 1)}</span></div>
          <h2 class="page__title">${e(p.title || "A lovely little moment")}</h2>
          <figure class="photo-polaroid"><button class="photo-trigger" type="button" data-photo="${page.photoIndex}" aria-label="Enlarge photo: ${e(p.caption || p.title)}"><img src="${e(p.src || "assets/photos/moment-01.svg")}" alt="${e(p.caption || "Our memory")}" loading="lazy"></button><figcaption>${e(p.caption || "A memory worth keeping")}</figcaption></figure>
          <div class="photo-note"><b>A LITTLE NOTE</b>${e(p.note || "Write your favorite detail here.")}</div>
          ${pageFooter(n)}
        </div>`;
      }
      case "photo-pause":
        return `<div class="page page--interlude"><div class="page__eyebrow">ALL THESE BEAUTIFUL LITTLE MOMENTS</div>
          <div class="interlude-illustration"><div class="interlude-illustration__icon" aria-hidden="true">❦</div></div>
          <h2 class="page__title">There's so much more<br><em>to remember.</em></h2>
          <p class="interlude-copy">The loveliest memories are often the smallest ones.</p>${pageFooter(n)}</div>`;
      case "birthday-card":
        return `<div class="page page--birthday-card"><div class="page__eyebrow">YOUR FIRST LITTLE SURPRISE</div>
          <h2 class="page__title">A card, <em>just for you.</em></h2>
          <p class="birthday-card__copy">I tucked something special into this little envelope. Tap it to see your card.</p>
          <button type="button" class="birthday-card-envelope" data-open-birthday-card aria-label="Open the birthday card">
            <span class="birthday-card-envelope__flap"></span><span class="birthday-card-envelope__letter"></span>
            <span class="birthday-card-envelope__fold"></span><span class="birthday-card-envelope__seal">♡</span>
          </button>
          <button type="button" class="birthday-card__open" data-open-birthday-card>OPEN YOUR BIRTHDAY CARD ↗</button>
          <p class="birthday-card__foot">A little something made with love.</p>${pageFooter(n)}</div>`;
      case "photo-intro":
        return `<div class="page page--interlude"><div class="page__eyebrow">CHAPTER ONE · OUR LITTLE MEMORIES</div>
          <div class="interlude-illustration"><div class="interlude-illustration__icon" aria-hidden="true">✿</div></div>
          <h2 class="page__title">The moments<br><em>worth keeping.</em></h2>
          <p class="interlude-copy">Some memories deserve their own little corner of the world. Here are a few of mine.</p>${pageFooter(n)}</div>`;
      case "music-intro":
        return `<div class="page page--interlude"><div class="page__eyebrow">CHAPTER TWO · A LITTLE SERENADE</div>
          <div class="interlude-illustration"><div class="interlude-illustration__icon" aria-hidden="true">♫</div></div>
          <h2 class="page__title">Birthday song<br>for you and<em> only you.</em></h2>
          <p class="interlude-copy">${e(config.musicNote)}</p>${pageFooter(n)}</div>`;
      case "audio":
        return `<div class="page page--audio"><div class="page__eyebrow">RECORDED WITH LOVE · BY MATT</div><h2 class="page__title">A song, <em>for Francine.</em></h2>
          <p class="audio-intro">One little birthday song, sung by me. Press play and watch the record turn.</p>
          <div class="track-list">${covers.map((t,i) => {
            const hasAudio = Boolean(t.src);
            const fileName = `Happy-Birthday-from-Matt.${String(t.src || "mp3").split(/[?#]/,1)[0].split(".").pop().replace(/[^a-z0-9]/gi, "") || "mp3"}`;
            return `<div class="track track--vinyl"><div class="vinyl-stage" aria-hidden="true"><div class="vinyl-disc"><div class="vinyl-disc__label"><span>FOR FRANCINE</span><strong>26</strong><small>LOVE, MATT</small></div></div><span class="vinyl-stage__spark vinyl-stage__spark--one">✧</span><span class="vinyl-stage__spark vinyl-stage__spark--two">✦</span></div>
              <div class="track__header"><span class="track__number">${pad(i+1)}</span><div><div class="track__title">${e(t.title)}</div><div class="track__subtitle">${e(t.subtitle)}</div></div></div>
              ${hasAudio ? `<audio controls preload="metadata" playsinline aria-label="Listen to ${e(t.title)}">${audioSource(t.src)}${t.fallbackSrc ? audioSource(t.fallbackSrc) : ""}Your browser doesn't support this recording.</audio>
                ${safeFilePath(t.src) ? `<a class="track__download" href="${e(t.src)}" download="${e(fileName)}" aria-label="Download Matt's birthday song"><span aria-hidden="true">↓</span> DOWNLOAD MY BIRTHDAY SONG</a>` : `<span class="track__download track__download--unavailable">DOWNLOAD AVAILABLE FOR LOCAL AUDIO FILES</span>`}` : `<div class="track__empty"><span>♪</span> Add your birthday recording in the editor to play and download it here.</div>`}
            </div>`;
          }).join("")}</div>
          ${pageFooter(n)}</div>`;
      case "video-intro":
        return `<div class="page page--interlude"><div class="page__eyebrow">CHAPTER THREE · A FEW WORDS</div><div class="interlude-illustration"><div class="interlude-illustration__icon" aria-hidden="true">♡</div></div>
          <h2 class="page__title">I have something<br><em>to tell you.</em></h2><p class="interlude-copy">${e(config.videoNote)}</p>${pageFooter(n)}</div>`;
      case "video": {
        // Hardcoded birthday greeting for Francine. This does not depend on content.js.
        const youtubeVideoId = "J8gXx83Z1nU";
        const youtubeWatchUrl = `https://www.youtube.com/watch?v=${youtubeVideoId}`;
        const youtubeEmbedSrc = `https://www.youtube.com/embed/${youtubeVideoId}?rel=0&playsinline=1`;
        const watchLink = `<a href="${youtubeWatchUrl}" target="_blank" rel="noopener noreferrer" style="color:#9b26b6;font-weight:700;text-decoration:underline;text-underline-offset:3px">Watch Matt's message on YouTube ↗</a>`;
        let player;
        if (window.location.protocol === "file:") {
          // Local file previews cannot reliably provide the HTTP Referer YouTube requires.
          player = `<div class="video-placeholder"><div class="video-placeholder__play">▶</div><strong>Matt's birthday greeting for Francine</strong><small>Open this book through your published GitHub Pages URL to play the video here.</small><div style="margin-top:14px">${watchLink}</div></div>`;
        } else {
          //player = `<iframe src="${youtubeEmbedSrc}" title="Matt's birthday greeting for Francine" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe><p style="text-align:center;font-size:12px;margin:10px 0 0;line-height:1.5">Having trouble playing it? ${watchLink}</p>`;
        }
        return `<div class="page page--video"><div class="page__eyebrow">SOMETHING FROM THE HEART</div><h2 class="page__title">A little video,<br><em>just for you.</em></h2><p class="video-copy">Press play, and listen with your heart. This is one of the things I really wanted to share with you.</p><div class="video-frame">${player}</div><div class="photo-note" style="margin-top: 23px;"><b>ONE LITTLE THING</b>You can come back to this message whenever you like.</div>${pageFooter(n)}</div>`;
      }
      case "letter-prelude":
        return `<div class="page page--interlude"><div class="page__eyebrow">THE LAST CHAPTER</div>
          <div class="interlude-illustration"><div class="interlude-illustration__icon" aria-hidden="true">✉</div></div>
          <h2 class="page__title">One last thing,<br><em>from my heart.</em></h2>
          <p class="interlude-copy">Turn to the little envelope beside this page. I saved something special for you.</p>${pageFooter(n)}</div>`;
      case "envelope":
        return `<div class="page page--interlude page--envelope"><div class="page__eyebrow">CHAPTER FOUR · ONE LAST THING</div>
          <div class="envelope" aria-hidden="true"><div class="envelope__seal">♡</div></div>
          <h2 class="page__title">For your <em>eyes only.</em></h2>
          <p class="interlude-copy">There's one last thing I've been meaning to say. I saved it for the very end.</p>
          <button type="button" class="envelope-button" data-open-letter>OPEN MY LETTER ↗</button>${pageFooter(n)}</div>`;
      case "letter":
        return `<div class="page page--letter"><div class="page__eyebrow">A LETTER TO YOU · ON YOUR ${e(age)}TH BIRTHDAY</div>
          <h2 class="page__title">Words from<br><em>the heart.</em></h2>
          <div class="letter-heading">${e(config.letterSalutation)}</div>
          <div class="letter-text">${(config.letterParagraphs || []).map(p=>`<p>${e(p)}</p>`).join("")}</div>
          <div class="letter-signoff">${e(config.letterSignoff)}</div><div class="letter-signature">${e(config.fromName)}</div>
          ${pageFooter(n)}</div>`;
      case "wish":
        return `<div class="page page--wish ${madeWish ? "wish-made" : ""}"><div class="page__eyebrow">AND BEFORE YOU GO ...</div>
          <h2 class="wish-heading">Make a <em>wish.</em></h2><p class="wish-copy">Here's a little birthday candle, just for you. Close your eyes and think of something wonderful.</p>
          <div class="cake-scene"><div class="candle"><span class="flame"></span></div><div class="cake"></div></div>
          <button class="wish-button" type="button" data-make-wish ${madeWish ? "disabled" : ""}>${madeWish ? "YOUR WISH IS ON ITS WAY ✧" : "BLOW OUT THE CANDLE →"}</button>
          <div class="wish-result" aria-live="polite">${madeWish ? "May all your wishes come true." : ""}</div>${pageFooter(n)}</div>`;
      case "endpaper":
        return `<div class="page page--dedication"><div class="dedication" style="align-items:center;justify-content:center;text-align:center;">
          <div class="dedication__flower" style="margin:auto auto 20px;" aria-hidden="true">❦</div>
          <h2 style="font-family:var(--serif);font-weight:400;color:var(--dark);font-size:36px;">Made with love.</h2>
          <p class="dedication__note" style="transform:none">Just for ${e(config.recipientName)}.</p>
          ${pageFooter(n)}</div></div>`;
      case "back":
        return `<div class="page page--back"><div class="back-inner"><div class="back-star">❦</div>
          <h2>Still, always,<br><em>you.</em></h2><p>${e(config.endNote)}</p>
          <div class="back-small">FOR ${e(config.recipientFullName || config.recipientName)}<br>WITH LOVE, ${e(config.fromFullName || config.fromName)}</div>
          <button type="button" class="envelope-button" style="color:#e6d3ad;border-color:#b7a276" data-restart>READ IT AGAIN ↺</button></div></div>`;
      default: return `<div class="page page--blank">${pageFooter(n)}</div>`;
    }
  }

  function render() {
    const mobile = isMobile();
    book.classList.toggle("book--mobile", mobile);
    position = Math.max(0, Math.min(position, lastIndex()));
    if (!mobile) position -= position % 2;
    bookLeft.innerHTML = renderPage(pages[position], position);
    bookRight.innerHTML = mobile ? "" : renderPage(pages[position + 1], position + 1);
    const count = mobile ? 1 : 2;
    pageCounter.textContent = mobile ? `${pad(position + 1)} / ${pad(pages.length)}` : `${pad(position + 1)} – ${pad(Math.min(position + count, pages.length))} / ${pad(pages.length)}`;
    progressFill.style.width = `${((position+count)/pages.length)*100}%`;
    prevButton.disabled = turning || position === 0;
    nextButton.disabled = turning || position >= lastIndex();
    chapterSelect.value = String(currentChapter());
    $("#swipe-instruction").textContent = mobile ? "Swipe left or right to turn pages" : "Use the arrows or keyboard to turn pages";
  }

  function currentChapter() {
    let best = 0;
    for (const option of chapterSelect.options) {
      const val = Number(option.value);
      if (val <= position) best = val;
    }
    return best;
  }
  function chapters() {
    const locations = [
      {kind: "cover", name: "The beginning"},
      {kind: "birthday-card", name: "The birthday card"},
      {kind: "dedication", name: "Your birthday note"},
      {kind: "photo-intro", name: "The photo album"},
      {kind: "music-intro", name: "My birthday song"},
      {kind: "video-intro", name: "My video message"},
      {kind: "letter-prelude", name: "The final letter"},
      {kind: "wish", name: "Make a wish"},
    ];
    chapterSelect.innerHTML = locations.map(item => {
      const index = pages.findIndex(p => p.kind === item.kind);
      return index >= 0 ? `<option value="${index}">${e(item.name)}</option>` : "";
    }).join("");
  }
  book.addEventListener("play", event => {
    if (event.target.matches(".track audio")) event.target.closest(".track")?.classList.add("is-playing");
  }, true);
  const stopVinyl = event => {
    if (event.target.matches(".track audio")) event.target.closest(".track")?.classList.remove("is-playing");
  };
  book.addEventListener("pause", stopVinyl, true);
  book.addEventListener("ended", stopVinyl, true);

  function stopMedia() {
    document.querySelectorAll("audio, video").forEach(media => { try { media.pause(); } catch (_) {} });
    // Removing a video iframe when the page turns stops external video, too.
  }
  function navigateTo(index) {
    if (turning) return;
    stopMedia();
    position = isMobile() ? index : index - index % 2;
    render();
  }
  function turn(direction) {
    if (turning) return;
    const delta = (isMobile() ? 1 : 2) * direction;
    const next = position + delta;
    if (next < 0 || next > lastIndex()) return;
    stopMedia();
    if (reducedMotion.matches) { position = next; render(); return; }
    turning = true;
    const mobile = isMobile();
    const frontHTML = renderPage(pages[position + (direction > 0 && !mobile ? 1 : 0)], position + (direction > 0 && !mobile ? 1 : 0));
    const backIndex = direction > 0 ? next : next + (mobile ? 0 : 1);
    const backHTML = renderPage(pages[backIndex], backIndex);
    if (mobile) {
      bookLeft.innerHTML = renderPage(pages[next], next);
    } else if (direction > 0) {
      bookRight.innerHTML = renderPage(pages[next+1], next+1);
    } else {
      bookLeft.innerHTML = renderPage(pages[next], next);
    }
    const leaf = document.createElement("div");
    leaf.className = `flip-leaf flip-leaf--${direction > 0 ? "forward" : "backward"}`;
    leaf.innerHTML = `<div class="flip-leaf__face flip-leaf__face--front">${frontHTML}</div><div class="flip-leaf__face flip-leaf__face--back">${backHTML}</div>`;
    book.appendChild(leaf);
    prevButton.disabled = nextButton.disabled = true;
    const finish = () => {
      if (!turning) return;
      turning = false;
      leaf.remove();
      clearTimeout(pendingTimer);
      position = next;
      render();
    };
    leaf.addEventListener("animationend", ev => { if (ev.target === leaf) finish(); });
    pendingTimer = setTimeout(finish, 1000);
  }

  prevButton.addEventListener("click", () => turn(-1));
  nextButton.addEventListener("click", () => turn(1));
  chapterSelect.addEventListener("change", ev => navigateTo(Number(ev.target.value)));

  // Event delegation keeps page controls working even after a page has turned.
  book.addEventListener("click", event => {
    if (event.target.closest("[data-open-birthday-card]")) {
      const card = $("#birthday-card-dialog");
      const image = $("#birthday-card-image");
      image.src = config.birthdayCardImage || "assets/photos/birthday-card.svg";
      image.alt = config.birthdayCardCaption || "A special birthday card";
      card.showModal();
      return;
    }
    const photoButton = event.target.closest("[data-photo]");
    if (photoButton) {
      const p = photos[Number(photoButton.dataset.photo)];
      if (!p) return;
      $("#photo-dialog-img").src = p.src;
      $("#photo-dialog-img").alt = p.caption || "Memory photo";
      $("#photo-dialog-caption").textContent = p.caption || p.title || "A favorite memory";
      $("#photo-dialog").showModal();
      return;
    }
    if (event.target.closest("[data-open-letter]")) { turn(1); return; }
    if (event.target.closest("[data-restart]")) { navigateTo(0); return; }
    if (event.target.closest("[data-make-wish]") && !madeWish) {
      madeWish = true;
      render();
      const wishPage = book.querySelector(".page--wish");
      if (wishPage && !reducedMotion.matches) {
        for (let i=0; i<28; i++) {
          const star = document.createElement("span");
          star.className = "wish-sparkle";
          star.textContent = i % 3 === 0 ? "♡" : "✦";
          star.style.setProperty("--x", `${25 + Math.random()*50}%`);
          star.style.setProperty("--dx", `${Math.random()*400-200}px`);
          star.style.setProperty("--dy", `${Math.random()*-300-40}px`);
          star.style.setProperty("--spark", i % 2 ? "#b56bcd" : "#b78cbe");
          star.style.animationDelay = `${Math.random()*.22}s`;
          wishPage.appendChild(star);
          star.addEventListener("animationend", () => star.remove(), {once:true});
        }
      }
    }
  });

  $("#close-birthday-card").addEventListener("click", () => $("#birthday-card-dialog").close());
  $("#birthday-card-dialog").addEventListener("click", ev => { if (ev.target === $("#birthday-card-dialog")) ev.target.close(); });
  $("#close-photo").addEventListener("click", () => $("#photo-dialog").close());
  $("#photo-dialog").addEventListener("click", ev => { if (ev.target === $("#photo-dialog")) ev.target.close(); });
  window.addEventListener("keydown", ev => {
    if ($("#photo-dialog").open || $("#birthday-card-dialog").open || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const activeTag = (document.activeElement?.tagName || "").toLowerCase();
    if (["input","select","textarea","audio","video"].includes(activeTag)) return;
    if (ev.key === "ArrowRight") { ev.preventDefault(); turn(1); }
    if (ev.key === "ArrowLeft") { ev.preventDefault(); turn(-1); }
  });
  let touchX = 0, touchY = 0, gestureAllowed = false;
  book.addEventListener("touchstart", ev => {
    const target = ev.target;
    gestureAllowed = !target.closest("button, audio, video, iframe, select");
    if (ev.touches.length !== 1) { gestureAllowed = false; return; }
    touchX = ev.touches[0].clientX;
    touchY = ev.touches[0].clientY;
  }, {passive:true});
  book.addEventListener("touchend", ev => {
    if (!gestureAllowed || !ev.changedTouches.length || !isMobile()) return;
    const dx = ev.changedTouches[0].clientX - touchX;
    const dy = ev.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)*1.5) turn(dx < 0 ? 1 : -1);
  }, {passive:true});
  mobileQuery.addEventListener("change", () => {
    if (turning) { turning = false; clearTimeout(pendingTimer); book.querySelector(".flip-leaf")?.remove(); }
    stopMedia();
    render();
  });

  chapters();
  render();
})();
