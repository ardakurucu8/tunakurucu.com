// Mesaj formu: alan kontrolleri ve Web3Forms'a gönderim (sayfa yenilenmeden)
(function () {
  var form = document.getElementById("hello-form");
  if (!form) return;
  var status = document.getElementById("form-status");
  var sent = document.getElementById("sent");
  var button = form.querySelector(".send");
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

    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = typeof v === "string" ? v.trim() : v; });
    if (form.elements.botcheck.checked) return; // bot

    button.disabled = true;
    button.textContent = "Sending…";
    fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data)
    })
      .then(function (r) { return r.json().then(function (j) { return r.ok && j.success; }); })
      .then(function (ok) {
        if (!ok) throw new Error("failed");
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
