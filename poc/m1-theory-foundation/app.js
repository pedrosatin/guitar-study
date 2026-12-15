(function () {
  "use strict";

  const references = {
    "01-partes": "sec-01",
    "02-notas": "sec-02",
    "03-acordes": "sec-03",
    "05-dedilhado-batida": "sec-05"
  };

  let descriptions = {};
  let audioContext = null;

  let activeOscillator = null;

  async function playTone(frequencyHz, button, name) {
    const status = document.getElementById("audio-status");
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error("Áudio indisponível");
      if (!audioContext || audioContext.state === "closed") audioContext = new Ctx();
      await audioContext.resume();
      if (document.hidden) return;
      if (activeOscillator) activeOscillator.stop();
      document.querySelectorAll(".playing").forEach(el => el.classList.remove("playing"));
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(frequencyHz, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1);
      oscillator.connect(gain).connect(audioContext.destination);
      activeOscillator = oscillator;
      button.classList.add("playing");
      status.textContent = `Ouvindo ${name}. É um som eletrônico de referência.`;
      oscillator.onended = () => {
        oscillator.disconnect(); gain.disconnect();
        if (activeOscillator === oscillator) {
          activeOscillator = null;
          button.classList.remove("playing");
          status.textContent = `Referência de ${name} encerrada. Você pode ouvir novamente.`;
        }
      };
      oscillator.start(now);
      oscillator.stop(now + 1.05);
    } catch (_) {
      status.textContent = "Não foi possível tocar o som. Confira o volume e a permissão de áudio do navegador. Você pode continuar pelas instruções escritas.";
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && activeOscillator) activeOscillator.stop();
  });
  window.addEventListener("pagehide", () => {
    if (audioContext) audioContext.close().catch(() => {});
    audioContext = null;
  });

  function renderSection(host, data) {
    host.innerHTML = "";
    const h2 = document.createElement("h3");
    h2.textContent = data.titulo;
    host.appendChild(h2);

    if (data.objetivo) {
      const obj = document.createElement("p");
      obj.className = "objetivo";
      obj.textContent = data.objetivo;
      host.appendChild(obj);
    }

    if (data.id === "01-partes") {
      descriptions = {};
      data.itens.forEach(function (it) { descriptions[it.parte] = it.descricao; });
    }

    const ul = document.createElement("ul");
    ul.className = "itens";
    data.itens.forEach(function (it) {
      const li = document.createElement("li");
      const key = it.parte;
      const spanKey = document.createElement("span");
      spanKey.className = "parte";
      spanKey.textContent = key;
      const spanDesc = document.createElement("span");
      spanDesc.className = "descricao";
      spanDesc.textContent = ". " + it.descricao;
      li.appendChild(spanKey);
      li.appendChild(spanDesc);
      ul.appendChild(li);
    });
    host.appendChild(ul);
  }

  async function loadDiagram() {
    const host = document.querySelector(".diagram-stage");
    const tip = document.getElementById("diagram-tip");
    const buttons = [...document.querySelectorAll(".diagram-controls button")];
    let parts = [];
    try {
      const response = await fetch("assets/violao-parts.svg");
      if (!response.ok) throw new Error("Diagrama indisponível");
      host.innerHTML = await response.text();
      parts = [...host.querySelectorAll(".part")];
    } catch (_) {
      host.textContent = "Não foi possível carregar o diagrama. Recarregue a página ou consulte as partes abaixo.";
    }

    function describe(name) {
      const label = document.createElement("span");
      label.className = "label";
      label.textContent = name;
      tip.replaceChildren(label, descriptions[name] || name);
    }

    function select(name) {
      parts.forEach(part => part.classList.toggle("selected", part.dataset.part === name));
      buttons.forEach(button => button.setAttribute("aria-pressed", String(button.textContent === name)));
      describe(name);
    }

    buttons.forEach(button => {
      button.disabled = false;
      button.addEventListener("click", () => select(button.textContent));
    });
    parts.forEach(part => {
      part.addEventListener("mouseenter", () => describe(part.dataset.part));
      part.addEventListener("click", () => select(part.dataset.part));
    });
  }

  async function loadContent() {
    await Promise.all(Object.entries(references).map(async ([id, sectionId]) => {
      const section = document.getElementById(sectionId);
      let data = null;
      try {
        const res = await fetch("content/" + id + ".json", { cache: "no-store" });
        if (res.ok) {
          data = await res.json();
        }
      } catch (err) {
        data = null;
      }
      if (!data) {
        section.innerHTML = "<p>Este trecho não carregou. Recarregue a página para tentar novamente. Você pode continuar com o exercício do passo 4.</p>";
      } else {
        renderSection(section, data);
      }
      if (id === "01-partes") await loadDiagram();
    }));
  }

  function initQuiz() {
    const questions = [
      ["Qual é a 1ª corda do violão?", ["A mais fina", "A mais grossa", "A do meio"], 0, "A 1ª é a mais fina; a 6ª é a mais grossa. Na afinação padrão, as duas se chamam Mi.", "#sec-04"],
      ["O que significa tocar uma corda solta?", ["Afrouxar a tarraxa", "Tocar sem pressionar uma casa", "Tirar a corda do violão"], 1, "Corda solta vibra sem um dedo pressionando uma casa. Você não precisa mexer na tarraxa para fazer isso.", "#first-practice"],
      ["Onde fica a primeira casa?", ["Sobre a boca", "Entre a pestana e o primeiro traste", "Sobre o cavalete"], 1, "A primeira casa é o espaço entre a pestana e a primeira barra de metal, perto da cabeça.", "#first-practice"],
      ["Onde colocar a ponta do dedo dentro da casa?", ["Em cima do metal", "Perto do traste do lado do corpo", "No meio da boca"], 1, "Fique dentro da casa, próximo ao traste na direção do corpo, sem apoiar o dedo sobre o metal. Confira o ponto no desenho do passo 4.", "#first-practice"],
      ["Ao passar da corda solta para a primeira casa, o que acontece com a nota?", ["Fica obrigatoriamente mais alta em volume", "Fica mais aguda", "Sempre para de soar"], 1, "A nota fica mais aguda, com som mais fino. Volume é a intensidade do som; é uma característica diferente.", "#first-practice"]
    ];
    let index = 0, score = 0;
    let missed = [];
    const host = document.getElementById("quiz-question");
    const status = document.getElementById("quiz-status");
    const next = document.getElementById("quiz-next");
    const help = document.getElementById("quiz-help");
    try { const last = JSON.parse(localStorage.getItem("guitar-study-foundations-quiz-v2") || "null"); if (last && Number.isInteger(last.score) && last.score >= 0 && last.score <= questions.length) status.textContent = `Última revisão: ${last.score} de ${questions.length} acertos.`; } catch (_) {}
    function show() {
      next.hidden = true;
      help.hidden = true;
      host.replaceChildren();
      const question = document.createElement("p");
      question.tabIndex = -1;
      question.textContent = `${index + 1} de ${questions.length}. ${questions[index][0]}`;
      host.append(question);
      questions[index][1].forEach((answer, option) => {
        const button = document.createElement("button"); button.textContent = answer;
        button.addEventListener("click", () => {
          const correct = option === questions[index][2];
          if (correct) score++; else missed.push(questions[index]);
          host.querySelectorAll("button").forEach(b => b.disabled = true);
          status.textContent = (correct ? "Correto. " : "Revise. ") + questions[index][3];
          help.href = questions[index][4]; help.hidden = correct;
          next.textContent = index === questions.length - 1 ? "Ver resultado" : "Próxima pergunta";
          next.hidden = false; next.focus();
        });
        host.append(button);
      });
    }
    next.addEventListener("click", () => {
      index++;
      if (index < questions.length) { status.textContent = ""; show(); host.querySelector("p").focus(); return; }
      if (index === questions.length) {
        help.hidden = true; status.textContent = "";
        host.textContent = `Você acertou ${score} de ${questions.length}. ${score === questions.length ? "Você reconheceu os conceitos desta aula. Confira também a prática no violão antes de seguir." : "Releia os pontos que errou e tente novamente."}`;
        if (missed.length) {
          const list = document.createElement("ul");
          for (const item of missed) {
            const li = document.createElement("li");
            const link = document.createElement("a");
            link.href = item[4]; link.textContent = item[0];
            const explanation = document.createElement("p"); explanation.textContent = item[3];
            li.append(link, explanation); list.append(li);
          }
          host.append(list);
        }
        try { localStorage.setItem("guitar-study-foundations-quiz-v2", JSON.stringify({score, total: questions.length, date: new Date().toISOString()})); } catch (_) { status.textContent = "Resultado disponível nesta sessão; o navegador bloqueou o armazenamento."; }
        next.textContent = "Refazer revisão";
      } else { index = 0; score = 0; missed = []; status.textContent = ""; show(); host.querySelector("p").focus(); }
    });
    show();
  }

  function initPractice() {
    const key = "guitar-study-foundations-practice-v1";
    const checks = [...document.querySelectorAll("[data-practice]")];
    const status = document.getElementById("practice-status");
    const storage = document.getElementById("practice-storage");
    let available = true;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "{}");
      checks.forEach(check => { check.checked = saved?.[check.dataset.practice] === true; });
    } catch (_) { available = false; }
    function update(save) {
      if (save) {
        try {
          localStorage.setItem(key, JSON.stringify(Object.fromEntries(checks.map(check => [check.dataset.practice, check.checked]))));
          available = true;
        } catch (_) { available = false; }
      }
      const done = checks.filter(check => check.checked).length;
      status.textContent = done === checks.length
        ? "Você marcou as 3 ações como feitas. Responda à revisão e confira o próximo passo."
        : `${done} de 3 ações marcadas. Continue a partir da primeira que ainda não conseguiu fazer.`;
      storage.textContent = available ? "Suas marcações ficam neste navegador. Você pode desmarcar para repetir. O tempo de prática é registrado separadamente no diário." : "As marcações estão disponíveis nesta página. O navegador não permitiu recuperar ou salvar o progresso.";
    }
    checks.forEach(check => check.addEventListener("change", () => update(true)));
    update(false);
  }

  document.addEventListener("DOMContentLoaded", function () {
    loadContent();
    document.querySelectorAll("[data-frequency]").forEach(button => {
      button.addEventListener("click", () => playTone(Number(button.dataset.frequency), button, button.dataset.sound));
    });
    initQuiz();
    initPractice();

  });
})();