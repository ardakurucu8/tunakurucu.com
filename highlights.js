// Öne çıkanlar şeridi: ortadaki kart en net, yanlardakiler küçük, soluk ve hafif bulanık.
// Her kart 5 saniye ortada durur, sonra hepsi yumuşakça sağdan sola kayar.
// Bir karta tıklanınca aşağıdaki asıl kartı açar ve oraya kaydırır.
// Yanlardaki oklarla (ya da odak şeritteyken sol/sağ ok tuşlarıyla) kartlar arasında gezilir.
(function () {
  var track = document.getElementById("hl-track");
  if (!track) return;
  var cards = Array.prototype.slice.call(track.querySelectorAll(".hl-card"));
  var n = cards.length;
  if (!n) return;
  track.classList.add("is-live");

  var HOLD = 5000;   // her kartın ortada kalma süresi (ms)
  var active = 0;
  var last = [];     // her kartın bir önceki konumu
  var shown = 0;     // son yerleşimde ortadaki kart
  var timer = null;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var narrow = matchMedia("(max-width: 640px)");

  // Kartın ortaya göre konumu: 0 orta, -1 solunda, +1 sağında...
  function offset(i) {
    var d = (i - active) % n;
    if (d < 0) d += n;
    if (d > n / 2) d -= n;
    return d;
  }

  function layout() {
    // Şerit kaç adım kaydı (sola kayma artı): tıklanan kart 2 adım ötedeyse 2
    var shift = (active - shown) % n;
    if (shift < 0) shift += n;
    if (shift > n / 2) shift -= n;
    shown = active;
    var gap = parseFloat(getComputedStyle(track).getPropertyValue("--hl-step")) || 320;
    cards.forEach(function (card, i) {
      var d = offset(i);
      var a = Math.abs(d);
      // Yalnızca bir uçtan öbür uca dolanan kart animasyonsuz yer değiştirir (görünmez konumdadır);
      // diğerleri kaç adım olursa olsun kayarak gider
      var jump = last[i] !== undefined && d !== last[i] - shift;
      card.style.transition = jump ? "none" : "";
      card.style.transform = "translateX(calc(-50% + " + d * gap + "px)) scale(" + (a === 0 ? 1 : a === 1 ? 0.84 : 0.72) + ")";
      card.style.opacity = a === 0 ? 1 : a === 1 ? 0.55 : a === 2 ? 0.28 : 0;
      // Bulanıklık yalnızca masaüstünde; telefonda yan kartlar sadece soluklaşır (daha akıcı)
      card.style.filter = a === 0 || narrow.matches ? "none" : "blur(" + (a === 1 ? 1.5 : 3) + "px) saturate(" + (a === 1 ? 0.7 : 0.5) + ")";
      card.style.zIndex = 10 - a;
      card.classList.toggle("is-active", a === 0);
      card.setAttribute("tabindex", a === 0 ? "0" : "-1");
      card.setAttribute("aria-hidden", a === 0 ? "false" : "true");
      last[i] = d;
    });
  }

  function next() { active = (active + 1) % n; layout(); }
  // Elle geçiş: seçilen kart ortada tam 5 saniye kalsın diye sayaç baştan başlar
  function go(step) { active = (active + step + n) % n; layout(); if (timer) start(); }
  function start() { stop(); if (!reduce) timer = setInterval(function () { if (!document.hidden) next(); }, HOLD); }
  function stop() { if (timer) clearInterval(timer); timer = null; }

  narrow.addEventListener("change", layout);

  // Sol ve sağ oklar
  var section = track.parentNode;
  [["prev", -1, "Previous highlight", "M15 5l-7 7 7 7"], ["next", 1, "Next highlight", "M9 5l7 7-7 7"]].forEach(function (a) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "hl-arrow " + a[0];
    b.setAttribute("aria-label", a[2]);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + a[3] + '"/></svg>';
    b.addEventListener("click", function () { go(a[1]); });
    section.appendChild(b);
  });
  section.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
  });

  // Fare üstündeyken veya klavyeyle odaklanınca durur (oklar dahil)
  section.addEventListener("mouseenter", stop);
  section.addEventListener("mouseleave", start);
  section.addEventListener("focusin", stop);
  section.addEventListener("focusout", function (e) { if (!section.contains(e.relatedTarget)) start(); });

  // Yandaki karta tıklanırsa önce onu ortaya getirir; ortadakine tıklanırsa asıl kartı açar
  cards.forEach(function (card, i) {
    card.addEventListener("click", function (e) {
      e.preventDefault();
      if (offset(i) !== 0) { go(offset(i)); return; }
      var target = document.getElementById(card.getAttribute("href").slice(1));
      if (!target) return;
      target.open = true;
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    });
  });

  addEventListener("resize", layout);
  layout();
  start();
})();
