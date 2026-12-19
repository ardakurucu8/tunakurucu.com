// Telefonda üstteki isim ve menü yerine oturunca arkasına zemin gelir (style.css .top.is-stuck)
(function () {
  var top = document.querySelector(".top");
  if (!top) return;
  var STUCK = 20, ticking = false; // style.css'teki top: -20px ile aynı
  function update() {
    ticking = false;
    top.classList.toggle("is-stuck", scrollY >= STUCK);
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();

// Karakter: bekleme döngüsü, arada el sallama ve (ana sayfada) laptopta yazma. Ana sayfada ve mesaj sayfasında kullanılır.
// Videolar iki katlıdır: üst yarı renk, alt yarı saydamlık. Canvas ikisini birleştirir.
(function () {
  var canvas = document.getElementById("stage");
  var idle = document.getElementById("idle");
  var wave = document.getElementById("wave");
  var idle2 = document.getElementById("idle2"); // ayak sallama kendi üstüne geçiş yapabilsin diye
  var laptop = document.getElementById("laptop"); // yalnızca ana sayfada var
  if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var gl = canvas.getContext("webgl", { premultipliedAlpha: true });
  if (!gl) return; // sabit görsel kalır

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER,
    "attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }"));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER,
    "precision mediump float; varying vec2 v; uniform sampler2D from, to; uniform float k;" +
    "vec4 pick(sampler2D t){ float a = texture2D(t, vec2(v.x, .5 + v.y * .5)).r;" +
    "return vec4(min(texture2D(t, vec2(v.x, v.y * .5)).rgb, vec3(a)), a); }" +
    "void main(){ gl_FragColor = mix(pick(from), pick(to), k); }"));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  var textures = [0, 1].map(function (unit) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  });
  gl.uniform1i(gl.getUniformLocation(prog, "from"), 0);
  gl.uniform1i(gl.getUniformLocation(prog, "to"), 1);
  var mixAt = gl.getUniformLocation(prog, "k");

  function upload(unit, video) {
    if (video.readyState < 2 || video.seeking) return false;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    return true;
  }

  // Videolar arası geçiş süresi (saniye). Videoların ilk ve son ~1,3 sn'si sabit duruş,
  // geçiş hep bu sabit kısma denk gelir; 1 sn'nin üstüne çıkarmayın.
  var FADE = 0.3;
  // El sallama ya da laptoptan önce kaç bekleme döngüsü oynasın (ana sayfada her biri 7 sn, mesaj sayfasında yaklaşık 4,6 sn)
  var MIN = 1, MAX = 2;
  function pick() { return MIN + Math.floor(Math.random() * (MAX - MIN + 1)); }
  var left = pick();

  // data-start="wave" verilen sahne el sallayarak açılır (mesaj sayfası)
  var current = canvas.getAttribute("data-start") === "wave" ? wave : idle;
  // data-speed="1.3" verilen sahnede videolar %30 hızlı oynar (mesaj sayfası)
  var speed = parseFloat(canvas.getAttribute("data-speed")) || 1;
  [idle, idle2, wave, laptop].forEach(function (v) { if (v) v.defaultPlaybackRate = v.playbackRate = speed; });
  var next = null;      // geçiş sırasında gelen video
  var fadeStart = 0;

  // Laptop videosu büyük: sayfa açılışını bekletmesin diye ilk hareketten sonra indirilir.
  // El sallama ve laptop sırayla gelir; laptop henüz inmediyse yerine el sallanır.
  var last = current;
  function choose() {
    if (laptop && laptop.preload === "none") { laptop.preload = "auto"; laptop.load(); }
    if (current === wave || current === laptop) { left = pick(); return idle; }
    if (--left > 0) return current === idle ? idle2 : idle;
    if (laptop && last === wave && laptop.readyState >= 4) return last = laptop;
    if (!wave.error) return last = wave;
    return current === idle ? idle2 : idle;
  }

  function draw(now) {
    // Bitmeye FADE kala sıradakini başlat, ikisi kısa süre üst üste biner
    if (!next && current.duration - current.currentTime <= FADE * speed) {
      next = choose();
      fadeStart = 0;
      next.currentTime = 0;
      var p = next.play();
      if (p) p.catch(function () {});
    }
    try {
      var k = 0;
      upload(0, current);
      if (next && !next.paused && upload(1, next)) {
        fadeStart = fadeStart || now;
        k = Math.min(1, (now - fadeStart) / (FADE * 1000));
      }
      if (current.readyState >= 2) {
        gl.uniform1f(mixAt, k);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        canvas.parentNode.classList.add("live");
      }
      if (k === 1) { current = next; next = null; }
    } catch (e) { return; } // dosya doğrudan açıldıysa (file://) sabit görsel kalır
    requestAnimationFrame(draw);
  }

  // Geri tuşuyla ya da başka sekmeden dönünce tarayıcı videoları duraklatılmış bırakabilir: kaldığı yerden sürdür
  function resume() {
    if (document.hidden) return;
    if (gl.isContextLost()) { location.reload(); return; }
    [current, next].forEach(function (v) {
      if (!v || !v.paused || v.ended) return;
      var p = v.play();
      if (p) p.catch(function () {});
    });
  }
  addEventListener("pageshow", function (e) { if (e.persisted) resume(); });
  document.addEventListener("visibilitychange", resume);

  var first = current.play();
  if (first) first.catch(function () {}); // otomatik oynatma engellenirse sabit kare kalır
  requestAnimationFrame(draw);
})();

// Konuşma balonu: 10 saniyede bir, cümleler rastgele sırayla (hepsi bitmeden tekrar yok)
(function () {
  var bubble = document.getElementById("bubble");
  // Hareketi azalt açıksa balon da çıkmaz (karakter zaten durur)
  if (!bubble || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var LINES = [
    { text: "Do you follow me on social media?", href: "https://www.linkedin.com/in/tunakurucu/" },
    "Let's talk about what you need next.",
    "Got an idea? Let's build it together.",
    "Scroll down to see what I've built.",
    { text: "Say hi on LinkedIn!", href: "https://www.linkedin.com/in/tunakurucu/" }
  ];
  // Düz metin iletişim bölümüne, { text, href } olanlar kendi adresine yeni sekmede gider
  var EVERY = 10000, SHOW = 4500;
  var bag = [];
  function nextLine() {
    if (!bag.length) {
      bag = LINES.slice();
      for (var i = bag.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
      var last = bag[bag.length - 1];
      if ((last.text || last) === bubble.textContent) bag.unshift(bag.pop()); // aynı cümle arka arkaya gelmesin
    }
    return bag.pop();
  }
  // Önce kafanın sağı; ekrana sığmazsa solu; ikisi de sığmazsa geniş olan taraf daraltılır
  var EDGE = 8;
  function place() {
    var scene = bubble.parentNode.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    bubble.style.maxWidth = "";
    bubble.classList.remove("left");
    var x = scene.left + bubble.offsetLeft;
    var roomRight = vw - EDGE - x;
    if (bubble.offsetWidth <= roomRight) return;
    bubble.classList.add("left");
    var roomLeft = scene.left + bubble.offsetLeft + bubble.offsetWidth - EDGE;
    if (bubble.offsetWidth <= roomLeft) return;
    if (roomRight >= roomLeft) bubble.classList.remove("left");
    bubble.style.maxWidth = Math.max(roomRight, roomLeft) + "px";
  }
  addEventListener("resize", function () { if (bubble.classList.contains("show")) place(); });
  function say() {
    if (document.hidden) return;
    var line = nextLine();
    var external = typeof line === "object";
    bubble.textContent = external ? line.text : line;
    bubble.href = external ? line.href : "#contact";
    if (external) { bubble.target = "_blank"; bubble.rel = "noopener noreferrer"; }
    else { bubble.removeAttribute("target"); bubble.removeAttribute("rel"); }
    place();
    bubble.classList.add("show");
    setTimeout(function () { bubble.classList.remove("show"); }, SHOW);
  }
  setTimeout(function () { say(); setInterval(say, EVERY); }, 2500);
})();
