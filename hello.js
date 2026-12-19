// Mesaj formu: alan kontrolleri ve Web3Forms'a gönderim (sayfa yenilenmeden)
(function () {
  var form = document.getElementById("hello-form");
  if (!form) return;
  var status = document.getElementById("form-status");
  var sent = document.getElementById("sent");
  var button = form.querySelector(".send");
  var ENDPOINT = "https://api.web3forms.com/submit";
  // Web3Forms erişim anahtarı: README'deki "İletişim formu" bölümüne bakın
  var ACCESS_KEY = "f6513498-8f66-478a-96ae-50c9bb387d83";
  var MAIL = ["info", "tunakurucu.com"].join("@");
  var link = document.getElementById("direct-mail");
  link.href = "mailto:" + MAIL;
  link.textContent = MAIL;
  document.getElementById("direct").hidden = false;

  // Spam önlemleri: gizli alanlar, çok hızlı gönderim, çok link, art arda mesaj
  var MIN_TIME = 3000, MAX_LINKS = 3, MAX_PER_HOUR = 3, HOUR = 3600000;
  var opened = Date.now();
  function recent() {
    try {
      return JSON.parse(localStorage.getItem("hello-sent") || "[]").filter(function (t) { return Date.now() - t < HOUR; });
    } catch (e) { return []; } // depolama kapalıysa sınır uygulanmaz
  }
  function remember() {
    try { localStorage.setItem("hello-sent", JSON.stringify(recent().concat(Date.now()))); } catch (e) {}
  }
  // Engellenen gerçek bir ziyaretçiyse ne yapacağını bilsin diye her durumda açıklama döner
  function blocked() {
    if (form.elements.botcheck.checked || form.elements.homepage.value) return "Your message didn't send. Please write to " + MAIL + " instead.";
    if (Date.now() - opened < MIN_TIME) return "That was fast! Wait a moment, then press send again.";
    var all = form.elements.name.value + " " + form.elements.message.value;
    if ((all.match(/https?:\/\/|www\./gi) || []).length > MAX_LINKS) return "That's a lot of links. Keep it to " + MAX_LINKS + " or fewer and send again.";
    if (recent().length >= MAX_PER_HOUR) return "You've sent a few messages already. Try again in an hour, or write to " + MAIL + ".";
    return "";
  }
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var checks = {
    name: function (v) { return v ? "" : "Please tell me your name."; },
    email: function (v) {
      if (!v) return "I'll need your email to reply.";
      return EMAIL.test(v) ? "" : "That email doesn't look complete. Check it once more?";
    },
    message: function (v) { return v ? "" : "Write a few words so I know what it's about."; }
  };

  function show(input, text) {
    var box = document.getElementById(input.id + "-error");
    box.textContent = text;
    input.setAttribute("aria-invalid", text ? "true" : "false");
    if (text) input.setAttribute("aria-describedby", box.id);
    else input.removeAttribute("aria-describedby");
  }
  function check(input) {
    var text = checks[input.name](input.value.trim());
    show(input, text);
    return !text;
  }

  Object.keys(checks).forEach(function (name) {
    var input = form.elements[name];
    // Hata ilk kez alandan çıkınca gösterilir, düzeltilince hemen kalkar
    input.addEventListener("blur", function () { if (input.value.trim()) check(input); });
    input.addEventListener("input", function () { if (input.getAttribute("aria-invalid") === "true") check(input); });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    status.textContent = "";
    status.classList.remove("bad");
    var first = null;
    Object.keys(checks).forEach(function (name) {
      var input = form.elements[name];
      if (!check(input) && !first) first = input;
    });
    if (first) { first.focus(); return; }

    var why = blocked();
    if (why) { status.textContent = why; status.classList.add("bad"); return; }

    var data = { access_key: ACCESS_KEY, subject: "New message from tunakurucu.com", from_name: "tunakurucu.com", botcheck: "" };
    Object.keys(checks).forEach(function (name) { data[name] = form.elements[name].value.trim(); });

    button.disabled = true;
    button.textContent = "Sending…";
    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data)
    })
      .then(function (r) { return r.json().then(function (j) { return r.ok && j.success; }); })
      .then(function (ok) {
        if (!ok) throw new Error("failed");
        remember();
        var first = data.name.split(/\s+/)[0];
        document.getElementById("sent-title").textContent = "Thanks, " + first + "! Your message is on its way.";
        form.hidden = true;
        sent.hidden = false;
        sent.focus();
      })
      .catch(function () {
        status.textContent = "Your message didn't send. Try again in a minute, your text is still here.";
        status.classList.add("bad");
      })
      .then(function () {
        button.disabled = false;
        button.textContent = "Send message";
      });
  });
})();
