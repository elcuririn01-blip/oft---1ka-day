/* Redes e Telas no Preço Certo */

const CONFIG = {
  preco: window.OFERTA.preco,
  precoDe: window.OFERTA.precoDe,       // preço "de" (ancoragem); o % OFF sai daqui
  checkoutUrl: /^https:\/\//i.test(window.OFERTA.checkout.trim()) ? window.OFERTA.checkout.trim() : "",
};

// Depoimentos: SÓ print real. Vazio = a tela de depoimento e a seção da página somem sozinhas.
// Só adicionar arquivo e nome quando houver print real autorizado pelo dono.
const DEPOIMENTOS_TELA = []; // 2 prints lado a lado na tela do quiz
const DEPOIMENTOS = [];      // grade de 2 colunas na página de vendas

const IMG_V = "?v=2";
const img = (src, attrs = "") => `<img src="${src}${IMG_V}" ${attrs}>`;

const state = { step: 0, answers: {} };
let preview = new URLSearchParams(location.search).get("previa") === "oferta";

/* ---------- Diagnóstico ----------
   Frases montadas a partir das respostas. As chaves são os textos exatos das opções. */

const DIAG = {
  "como-orca": {
    "Faço a conta de cabeça": "Na conta de cabeça, é fácil lembrar da rede e esquecer a corda, os ganchos e a visita.",
    "Uso a calculadora do celular": "A calculadora soma o que você digita. Uma lista de materiais ajuda a incluir também os itens pequenos.",
    "Anoto as medidas e os custos no caderno": "Ao registrar as medidas direto na proposta, você evita copiar as anotações de cada janela.",
    "Uso uma planilha ou um aplicativo": "Você já registra os custos. Confira se os preços da sua tabela acompanham os do fornecedor.",
    "Ainda tenho dificuldade pra calcular": "Comece pelas medidas do vão. Some o material, o tempo de instalação e os gastos com a visita."
  },
  "base-mao-de-obra": {
    "Cobro como no último serviço parecido": "Duas sacadas do mesmo tamanho podem ter acessos bem diferentes. Revise o tempo de montagem antes de repetir o preço.",
    "Sigo o preço de outros instaladores": "O preço do concorrente pode incluir outra equipe e outra distância. Faça a conta com os seus custos.",
    "Calculo pelo tempo de trabalho": "Inclua no tempo de trabalho a medição, a montagem, a instalação e o deslocamento.",
    "Tenho um preço por m² ou por peça": "Uma janela pequena também exige uma visita. Confira se o valor por peça ou por m² cobre o tempo mínimo da equipe.",
    "Ainda fico em dúvida sobre quanto cobrar": "Defina o custo da sua hora e multiplique pelo tempo da equipe, incluindo a ida até o cliente."
  },
  "reacao-preco": {
    "Ele pede desconto e eu acabo cedendo": "Antes de dar desconto, confira quanto sobra depois de pagar material, equipe e viagem.",
    "Ele diz que achou mais barato": "Mostre qual malha ou perfil está incluso, as medidas e o que a instalação cobre. Assim o cliente compara propostas equivalentes.",
    "Fico com medo de perder o serviço": "Com os custos separados, dá pra ver quanto você pode negociar sem comprometer sua margem.",
    "Ele recebe o preço e depois some": "Deixe a validade na proposta e agende uma data pra retomar a conversa.",
    "Ele costuma aceitar, mas quero melhorar a proposta": "Aproveite a confiança do cliente e registre as medidas, a garantia e as condições de pagamento no PDF."
  }
};
const TEMPO = {"Até 10 minutos":"Você já responde rápido. Use esse tempo para revisar as medidas e a margem.","Cerca de meia hora":"Com os preços salvos, você evita refazer a mesma conta a cada visita.","Uma hora ou mais":"Cadastrar seus serviços mais comuns ajuda a reduzir o tempo de preparação.","Às vezes só envio no dia seguinte":"Montar a proposta ainda na visita pode evitar uma noite de contas acumuladas."};
const RISCO = {"Sim, já aconteceu várias vezes":{"nivel":"Alto","pct":100},"Sim, quando precisei voltar ou refazer uma peça":{"nivel":"Alto","pct":83},"Às vezes fico em dúvida se compensou":{"nivel":"Médio","pct":58},"Ainda não, quero evitar esse problema":{"nivel":"Baixo","pct":25}};

/* ---------- Toque confiável no celular ----------
   No iPhone o primeiro toque às vezes vira só "hover". O toque dispara no
   pointerup (se o dedo não arrastou) e o click continua valendo pro mouse. */

function onTap(el, fn) {
  let id = null, sx = 0, sy = 0, lastTap = 0;
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    id = e.pointerId; sx = e.clientX; sy = e.clientY;
  }, { passive: true });
  el.addEventListener("pointercancel", () => { id = null; });
  el.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse" || e.pointerId !== id) return;
    id = null;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) return;
    lastTap = Date.now();
    fn(e);
  });
  el.addEventListener("click", (e) => {
    if (Date.now() - lastTap < 700) { e.preventDefault(); return; }
    fn(e);
  });
}

// .is-in quando o elemento entra na tela (uma vez só)
function revealOnScroll(nodes) {
  if (!("IntersectionObserver" in window)) { nodes.forEach((n) => n.classList.add("is-in")); return () => {}; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
  }, { threshold: 0, rootMargin: "0px 0px -12% 0px" });
  nodes.forEach((n) => io.observe(n));
  return () => io.disconnect();
}

function seqReveal(root) {
  root.classList.add("seq");
  const passos = [];
  [...root.children].filter((b) => !b.matches(".q__top, .pv__bar")).forEach((b) => {
    passos.push(b);
    b.querySelectorAll("li, .perk, .faq__item, .proofs__item, .vs__col").forEach((e) => { if (!e.closest(".shot, .story")) passos.push(e); });
  });
  passos.forEach((e) => e.classList.add("sq"));
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    passos.forEach((e) => e.classList.add("on")); return () => {};
  }
  let fila = [], timer = null;
  const solta = () => {
    fila.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    let t = 0;
    fila.forEach((e) => {
      e.style.setProperty("--d", `${t}ms`);
      e.classList.add("on");
      t = Math.min(t + (e.matches("li, .faq__item") ? 80 : 160), 1800);
    });
    fila = [];
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { fila.push(en.target); io.unobserve(en.target); } });
    clearTimeout(timer); timer = setTimeout(solta, 40);
  }, { rootMargin: "0px 0px -6% 0px" });
  passos.forEach((e) => io.observe(e));
  return () => { io.disconnect(); clearTimeout(timer); };
}

/* ---------- Ícones ---------- */

const ICON = {
  check: '<path d="m6 12.5 4 4 8-9"/>',
  x: '<path d="M7 7l10 10M17 7 7 17"/>',
  alert: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17.2v.1"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>',
  wa: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20l1.2-4.2A8.5 8.5 0 1 1 20.5 11.5z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-1.8-1-1 .8c-1-.4-1.8-1.2-2.2-2.2l.8-1-1-1.8z"/>',
  snow: '<path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11"/><path d="m9 3.5 3 2 3-2M9 20.5l3-2 3 2M3 10l3.4.6L5 13.8M21 10l-3.4.6 1.4 3.2"/>',
  ac: '<rect x="2.5" y="5" width="19" height="8" rx="2"/><path d="M6 10h12M7 16c0 1.5-1 2.5-1 3.5M12 16c0 1.5-1 2.5-1 3.5M17 16c0 1.5-1 2.5-1 3.5"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M8 18h2M12 18h2M16 15v3"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-6.1 6.1a1.5 1.5 0 0 0 2.1 2.1l6.1-6.1a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.1-.5-.5-2.1z"/>',
  pct: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  folder: '<path d="M3 7h7l2 2h9v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  star: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
  headset: '<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/>',
  pipe: '<path d="M3 8h8a3 3 0 0 1 3 3v10M7 4v8M3 12h4"/><path d="M14 17h7"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  bracket: '<path d="M4 4v16M4 8h12l4 4M4 16h8"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const ic = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
const okIc = (bad) => `<span class="ok${bad ? " ok--bad" : ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="${bad ? "M7 7l10 10M17 7 7 17" : "m6 12.5 4 4 8-9"}"/></svg></span>`;

/* ---------- Perguntas ---------- */

const TOTAL_QUESTIONS = 8;
let questionCount = 0;

function topBar(number) {
  return `
    <header class="q__top">
      <button class="q__back" type="button" data-back aria-label="Voltar">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
      </button>
      <div class="q__progress" role="progressbar" aria-valuemin="0" aria-valuemax="${TOTAL_QUESTIONS}" aria-valuenow="${number}">
        <span style="width:${(number / TOTAL_QUESTIONS) * 100}%"></span>
      </div>
      <span class="q__count">${number}/${TOTAL_QUESTIONS}</span>
    </header>`;
}

const CORES = ["c-blue", "c-sky", "c-green", "c-orange", "c-purple"];

function question({ id, title, subtitle, options, longa }) {
  const number = ++questionCount;
  return {
    id,
    render: ({ state }) => `
      <section class="q">
        ${topBar(number)}
        <h2 class="q__title reveal${longa ? " q__title--long" : ""}">${title}</h2>
        ${subtitle ? `<p class="q__sub reveal">${subtitle}</p>` : ""}
        <ul class="q__options" role="list">
          ${options.map((o, i) => `
            <li class="reveal" style="animation-delay:${0.1 + i * 0.06}s">
              <button class="opt ${CORES[i % CORES.length]}${state.answers[id] === o.label ? " is-picked" : ""}" type="button" data-option="${i}">
                <span class="opt__emoji" aria-hidden="true">${o.emoji}</span>
                <span class="opt__text"><b>${o.label}</b></span>
                <span class="opt__check" aria-hidden="true"></span>
              </button>
            </li>`).join("")}
        </ul>
      </section>`,
    mount: (el) => {
      let locked = false, timer;
      el.querySelectorAll("[data-option]").forEach((btn) => {
        onTap(btn, () => {
          if (locked) return;
          locked = true;
          window.quizEvent?.("QuizAnswer", { step: id, question: number, option: Number(btn.dataset.option) + 1 });
          el.querySelectorAll(".opt").forEach((b) => b.classList.remove("is-picked"));
          btn.classList.add("is-picked");
          const picked = options[Number(btn.dataset.option)];
          timer = setTimeout(() => next(picked.label), 380);
        });
      });
      return () => clearTimeout(timer);
    },
  };
}

/* ---------- Etapas ---------- */

const STEPS = [
  {
    id: "capa",
    render: () => `
      <section class="cover">
        <p class="cover__tag reveal"><img class="cover__logo" src="img/simbolo.svg?v=4" alt="" width="20" height="20"> Redes e Telas no Preço Certo</p>
        <h1 class="reveal">
          Você cobra por m². Mas quanto <span class="warn">sobra de lucro</span> em cada instalação?
        </h1>
        <p class="lede reveal">
          Faça orçamentos de <strong>rede de proteção e tela mosquiteira</strong> por áudio. Dite ou digite seus custos e a margem para calcular o preço. Você confere e envia o PDF pelo WhatsApp.
        </p>
        ${antesDepois(true)}
        <div class="reveal"><button class="btn btn--pulse" type="button" data-next>Começar o quiz</button><small class="duration">8 perguntas · Cerca de 1 minuto</small></div>
      </section>`,
  },

  question({
  "id": "tempo-instalacao",
  "title": "Há quanto tempo você instala redes de proteção ou telas mosquiteiras?",
  "longa": false,
  "options": [
    {
      "label": "Menos de 1 ano",
      "emoji": "<i class=\"ph-bold ph-plant\"></i>"
    },
    {
      "label": "De 1 a 3 anos",
      "emoji": "<i class=\"ph-bold ph-hammer\"></i>"
    },
    {
      "label": "De 3 a 10 anos",
      "emoji": "<i class=\"ph-bold ph-toolbox\"></i>"
    },
    {
      "label": "Mais de 10 anos",
      "emoji": "<i class=\"ph-bold ph-medal\"></i>"
    }
  ]
}),

  question({
  "id": "como-orca",
  "title": "Como você faz seus orçamentos hoje?",
  "longa": false,
  "options": [
    {
      "label": "Faço a conta de cabeça",
      "emoji": "<i class=\"ph-bold ph-brain\"></i>"
    },
    {
      "label": "Uso a calculadora do celular",
      "emoji": "<i class=\"ph-bold ph-calculator\"></i>"
    },
    {
      "label": "Anoto as medidas e os custos no caderno",
      "emoji": "<i class=\"ph-bold ph-notebook\"></i>"
    },
    {
      "label": "Uso uma planilha ou um aplicativo",
      "emoji": "<i class=\"ph-bold ph-table\"></i>"
    },
    {
      "label": "Ainda tenho dificuldade pra calcular",
      "emoji": "<i class=\"ph-bold ph-question\"></i>"
    }
  ]
}),

  question({
  "id": "base-mao-de-obra",
  "title": "Como você calcula a mão de obra da instalação?",
  "longa": false,
  "options": [
    {
      "label": "Cobro como no último serviço parecido",
      "emoji": "<i class=\"ph-bold ph-clock-counter-clockwise\"></i>"
    },
    {
      "label": "Sigo o preço de outros instaladores",
      "emoji": "<i class=\"ph-bold ph-users\"></i>"
    },
    {
      "label": "Calculo pelo tempo de trabalho",
      "emoji": "<i class=\"ph-bold ph-timer\"></i>"
    },
    {
      "label": "Tenho um preço por m² ou por peça",
      "emoji": "<i class=\"ph-bold ph-ruler\"></i>"
    },
    {
      "label": "Ainda fico em dúvida sobre quanto cobrar",
      "emoji": "<i class=\"ph-bold ph-question\"></i>"
    }
  ]
}),

  question({
  "id": "cobrou-pouco",
  "title": "Já terminou uma instalação e percebeu que cobrou pouco?",
  "longa": false,
  "options": [
    {
      "label": "Sim, já aconteceu várias vezes",
      "emoji": "<i class=\"ph-bold ph-trend-down\"></i>"
    },
    {
      "label": "Sim, quando precisei voltar ou refazer uma peça",
      "emoji": "<i class=\"ph-bold ph-arrows-clockwise\"></i>"
    },
    {
      "label": "Às vezes fico em dúvida se compensou",
      "emoji": "<i class=\"ph-bold ph-scales\"></i>"
    },
    {
      "label": "Ainda não, quero evitar esse problema",
      "emoji": "<i class=\"ph-bold ph-shield-check\"></i>"
    }
  ]
}),

  question({
  "id": "reacao-preco",
  "title": "O que acontece quando você passa o preço pro cliente?",
  "longa": false,
  "options": [
    {
      "label": "Ele pede desconto e eu acabo cedendo",
      "emoji": "<i class=\"ph-bold ph-percent\"></i>"
    },
    {
      "label": "Ele diz que achou mais barato",
      "emoji": "<i class=\"ph-bold ph-tag\"></i>"
    },
    {
      "label": "Fico com medo de perder o serviço",
      "emoji": "<i class=\"ph-bold ph-smiley-sad\"></i>"
    },
    {
      "label": "Ele recebe o preço e depois some",
      "emoji": "<i class=\"ph-bold ph-chat-circle-dots\"></i>"
    },
    {
      "label": "Ele costuma aceitar, mas quero melhorar a proposta",
      "emoji": "<i class=\"ph-bold ph-check-circle\"></i>"
    }
  ]
}),

  ((n = questionCount) => ({
    id: "orcamento-detalhado",
    render: () => `
      <section class="q info">
        ${topBar(n)}
        <h2 class="q__title reveal">Seu orçamento precisa mostrar o <span class="hl">trabalho</span> que está por trás do preço.</h2>
        <figure class="shot-wrap reveal">
          <div class="shot"><div class="demo" data-demo="0" role="img" aria-label="Animação do app: o profissional grava um áudio, o material e a mão de obra entram no orçamento, o total aparece e o orçamento vai pro WhatsApp do cliente, que aprova"></div></div>
        </figure>
        <div class="checks" data-checks>
          <p class="checks__title">Assim, tudo fica mais claro:</p>
          <ul role="list">
            <li>${okIc()}<span><b>Material separado</b><small>Na rede, confira a malha, a corda e os fixadores. Na tela, os perfis e a borracha de vedação.</small></span></li>
            <li>${okIc()}<span><b>Serviços detalhados</b><small>Indique o tipo de tela, as medidas do vão e o que está incluso na montagem.</small></span></li>
            <li>${okIc()}<span><b>Mão de obra visível</b><small>Separe o valor da instalação dos custos com material.</small></span></li>
          </ul>
        </div>
        <p class="punch" data-punch>Assim, o cliente consegue comparar<br><span class="punch__hl">o que cada proposta inclui.</span></p>
        <div class="reveal"><button class="btn btn--pulse" type="button" data-next>Continuar</button></div>
      </section>`,
    mount: (el) => {
      const stop = mountDemo(el.querySelector("[data-demo]"), { passo: 0 });
      const stopReveal = revealOnScroll(el.querySelectorAll("[data-checks], [data-punch]"));
      return () => { stop(); stopReveal(); };
    },
  }))(),

  question({
  "id": "tempo-orcamento",
  "title": "Quanto tempo você leva pra enviar um orçamento?",
  "longa": false,
  "options": [
    {
      "label": "Até 10 minutos",
      "emoji": "<i class=\"ph-bold ph-lightning\"></i>"
    },
    {
      "label": "Cerca de meia hora",
      "emoji": "<i class=\"ph-bold ph-clock\"></i>"
    },
    {
      "label": "Uma hora ou mais",
      "emoji": "<i class=\"ph-bold ph-hourglass\"></i>"
    },
    {
      "label": "Às vezes só envio no dia seguinte",
      "emoji": "<i class=\"ph-bold ph-calendar\"></i>"
    }
  ]
}),

  question({
  "id": "o-que-atrapalha",
  "title": "O que mais atrapalha na hora de orçar?",
  "longa": false,
  "options": [
    {
      "label": "Parar a instalação pra escrever tudo",
      "emoji": "<i class=\"ph-bold ph-pencil-line\"></i>"
    },
    {
      "label": "Calcular a área e a quantidade de material",
      "emoji": "<i class=\"ph-bold ph-ruler\"></i>"
    },
    {
      "label": "Lembrar dos acessórios e do deslocamento",
      "emoji": "<i class=\"ph-bold ph-toolbox\"></i>"
    },
    {
      "label": "Montar uma proposta bonita pra enviar",
      "emoji": "<i class=\"ph-bold ph-file-pdf\"></i>"
    }
  ]
}),

  question({
  "id": "usaria-app",
  "title": "Se pudesse falar as medidas e receber o orçamento com <span class=\"hl\">material, mão de obra e lucro</span>, você usaria o app?",
  "longa": true,
  "options": [
    {
      "label": "Com certeza usaria",
      "emoji": "<i class=\"ph-bold ph-check-circle\"></i>"
    },
    {
      "label": "Talvez, quero ver como funciona",
      "emoji": "<i class=\"ph-bold ph-lightbulb\"></i>"
    },
    {
      "label": "Tenho interesse",
      "emoji": "<i class=\"ph-bold ph-thumbs-up\"></i>"
    }
  ]
}),

  ((n = questionCount) => ({
    id: "perdendo-dinheiro",
    render: () => `
      <section class="q info">
        ${topBar(n)}
        <h2 class="q__title reveal">Quanto custa esquecer <span class="warn">uma segunda visita?</span></h2>
        <div class="note note--alert reveal">
          <b>Faça a conta comigo</b>
          <p>Imagine uma instalação de R$ 360 com R$ 290 de custos. Sobram R$ 70. Se você precisar voltar e gastar mais R$ 50, o lucro cai pra R$ 20.</p>
        </div>
        <div class="checks checks--bad" data-checks>
          <p class="checks__title">Onde o lucro pode escapar</p>
          <ul role="list">
            <li>${okIc(true)}<span><b>Desconsiderar as sobras de tela e perfil</b></span></li>
            <li>${okIc(true)}<span><b>Confundir o valor da mão de obra com o lucro</b></span></li>
            <li>${okIc(true)}<span><b>Esquecer as buchas, os ganchos e a corda</b></span></li>
            <li>${okIc(true)}<span><b>Deixar o deslocamento fora do orçamento</b></span></li>
            <li>${okIc(true)}<span><b>Dar desconto sem saber o custo da instalação</b></span></li>
          </ul>
        </div>
        <div class="note note--good reveal" data-punch>
          <b>Agora existe um jeito fácil</b>
          <p>Fale as medidas, confira a lista de materiais e ajuste a margem antes de mandar a proposta.</p>
        </div>
        <figure class="photo reveal">${img("assets/mostrando.webp", 'width="720" height="960" loading="lazy" decoding="async" alt="Instalador segurando uma tela mosquiteira com moldura de alumínio"')}</figure>
        <div class="reveal"><button class="btn btn--pulse" type="button" data-next>Quero usar o aplicativo</button></div>
      </section>`,
    mount: (el) => seqReveal(el.querySelector("section")),
  }))(),

  ((n = questionCount) => ({
    id: "depoimento",
    skip: () => DEPOIMENTOS_TELA.length < 2, // sem print real, a tela some
    render: () => `
      <section class="q info">
        ${topBar(n)}
        <h2 class="q__title reveal">Veja o resultado do ${DEPOIMENTOS_TELA[0].nome} e do ${DEPOIMENTOS_TELA[1].nome} com o <span class="hl">Redes e Telas no Preço Certo</span> 👇</h2>
        <div class="proofs reveal">
          ${DEPOIMENTOS_TELA.map((d) => `
            <figure class="proofs__item">${img(d.print, `alt="Mensagem de ${d.nome} contando o resultado com o aplicativo" width="${d.w}" height="${d.h}" decoding="async"`)}<figcaption>${d.nome}</figcaption></figure>`).join("")}
        </div>
        <div class="checks" data-checks>
          <ul role="list">
            <li>${okIc()}<span><b>Eles ditam as medidas e os custos no mesmo áudio</b></span></li>
            <li>${okIc()}<span><b>Melhoraram a margem de lucro</b></span></li>
            <li>${okIc()}<span><b>Estão conseguindo mais clientes por conta dos orçamentos profissionais</b></span></li>
            <li>${okIc()}<span><b>Eles cobram mais pelos serviços</b></span></li>
          </ul>
        </div>
        <div class="reveal"><button class="btn btn--pulse" type="button" data-next>Quero esse resultado também!</button></div>
      </section>`,
    mount: (el) => revealOnScroll(el.querySelectorAll("[data-checks]")),
  }))(),

  {
    id: "diagnostico",
    render: ({ state }) => {
      const a = state.answers;
      const steps = [
        ["Analisando como você faz seus orçamentos", a["como-orca"]],
        ["Conferindo como você cobra a instalação", a["base-mao-de-obra"]],
        ["Verificando o que acontece quando você passa o preço", a["reacao-preco"]],
        ["Medindo o tempo que você gasta em cada orçamento", a["tempo-orcamento"]],
        ["Reunindo sugestões para os seus orçamentos", null],
      ];
      const risco = RISCO[a["cobrou-pouco"]] || { nivel: "Alto", pct: 78 };
      const achados = [DIAG["como-orca"][a["como-orca"]], DIAG["base-mao-de-obra"][a["base-mao-de-obra"]], DIAG["reacao-preco"][a["reacao-preco"]]].filter(Boolean);
      const tempo = TEMPO[a["tempo-orcamento"]];
      return `
      <section class="q diag">
        <div class="diag__run" data-run>
          <div class="ring" data-ring style="--p:0">
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="ring__bar" cx="60" cy="60" r="52" pathLength="100"/></svg>
            <span class="ring__n" data-pct>0%</span>
          </div>
          <h2 class="q__title">Analisando suas respostas...</h2>
          <ul class="diag__steps" role="list">
            ${steps.map(([t, r]) => `
              <li><span class="diag__ic"><i class="spin"></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg></span>
              <span><b>${t}</b>${r ? `<small>Você respondeu: “${r}”</small>` : ""}</span></li>`).join("")}
          </ul>
        </div>

        <div class="diag__res" data-res hidden>
          <p class="diag__tag">Seu diagnóstico</p>
          <h2 class="q__title">O que revisar <span class="hl">antes de passar o preço</span></h2>
          <div class="risk">
            <div class="risk__top"><span>Nível de atenção</span><b class="risk__lvl risk__lvl--${risco.nivel.toLowerCase()}">${risco.nivel}</b></div>
            <div class="risk__bar"><i style="--w:${risco.pct}%"></i></div>
            <p class="risk__time">${risco.nivel === "Alto" ? "Você já cobrou pouco em uma instalação. Reserve uma linha para custos extras antes de definir o total." : risco.nivel === "Médio" ? "Se fica na dúvida sobre quanto sobrou, compare a proposta com os custos que teve ao terminar o serviço." : "Você ainda não teve esse problema. Mantenha os preços dos materiais atualizados para continuar orçando com segurança."}</p>${tempo ? `<p class="risk__time">⏱️ ${tempo}</p>` : ""}
          </div>
          <div class="finds">
            <p class="checks__title">Sugestões para o seu orçamento</p>
            <ul role="list">
              ${achados.map((f) => `<li><span class="finds__ic">${ic("alert")}</span><span>${f}</span></li>`).join("")}
            </ul>
          </div>
          <div class="note note--good">
            <b>Por onde começar</b>
            <p>${({"Parar a instalação pra escrever tudo":"Dite as medidas assim que terminar de medir. Revise os números antes de salvar.", "Calcular a área e a quantidade de material":"Informe largura e altura para calcular a área. Confira as sobras de corte e ajuste os acessórios.", "Lembrar dos acessórios e do deslocamento":"Inclua os acessórios no modelo e marque o deslocamento na proposta da visita.", "Montar uma proposta bonita pra enviar":"Cadastre sua marca e as condições de pagamento uma vez para usá-las nos próximos PDFs."})[a["o-que-atrapalha"]] || "Confira material, mão de obra e lucro antes de enviar a proposta."}</p>
          </div>
          <button class="btn btn--pulse" type="button" data-next>Ver como funciona</button>
        </div>
      </section>`;
    },
    mount: (el) => {
      if (state.answers.__diagVisto) {
        el.querySelector("[data-run]").hidden = true;
        const res = el.querySelector("[data-res]");
        res.hidden = false; res.classList.add("is-in");
        return null;
      }
      const ring = el.querySelector("[data-ring]");
      const pctEl = el.querySelector("[data-pct]");
      const items = [...el.querySelectorAll(".diag__steps li")];
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const TOTAL = reduce ? 600 : 6200;
      const per = TOTAL / items.length;
      let raf, t0, finishTimer, done = false;
      const tick = (now) => {
        if (!t0) t0 = now;
        const p = Math.min(1, (now - t0) / TOTAL);
        const shown = Math.round(p * 100);
        ring.style.setProperty("--p", shown);
        pctEl.textContent = shown + "%";
        const idx = Math.min(items.length - 1, Math.floor((now - t0) / per));
        items.forEach((li, i) => {
          li.classList.toggle("is-done", i < idx || p === 1);
          li.classList.toggle("is-active", i === idx && p < 1);
        });
        if (p < 1) raf = requestAnimationFrame(tick);
        else if (!done) { done = true; finishTimer = setTimeout(showResult, 450); }
      };
      raf = requestAnimationFrame(tick);
      function showResult() {
        el.querySelector("[data-run]").hidden = true;
        const res = el.querySelector("[data-res]");
        res.hidden = false;
        window.scrollTo(0, 0);
        requestAnimationFrame(() => res.classList.add("is-in"));
        state.answers.__diagVisto = true;
        saveProgress();
      }
      return () => { cancelAnimationFrame(raf); clearTimeout(finishTimer); };
    },
  },

  ((n = questionCount) => ({
    id: "como-usar",
    render: () => `
      <section class="q info">
        ${topBar(n)}
        <h2 class="q__title reveal">Veja como é fácil usar o aplicativo <span class="hl">Redes e Telas no Preço Certo</span></h2>
        <div class="how">
          ${[
            ["Fale o serviço", "Diga “Pra Ana, rede de proteção na sacada de três por dois metros”. O app preenche a área e os itens. Neste exemplo, a margem escolhida é de 20%.", "c-blue"],
            ["Confira o orçamento", "Material, mão de obra e o total já prontos e separados. Toque no que quiser mudar e coloque um imprevisto se precisar.", "c-purple"],
            ["Envie no WhatsApp", "O PDF leva a sua marca e o preço de venda. Compartilhe pelo celular ou baixe e anexe à conversa.", "c-green"],
          ].map(([t, d, cor], i) => `
            <article class="how__step ${cor}">
              <span class="how__n" aria-hidden="true">${i + 1}</span>
              <div class="how__body">
                <small class="how__eyebrow">Passo ${i + 1} de 3</small>
                <h3>${t}</h3>
                <p>${d}</p>
              </div>
              <div class="shot shot--sm"><div class="demo" data-demo="${i + 1}" role="img" aria-label="${t}"></div></div>
            </article>`).join("")}
        </div>
        <div class="reveal"><button class="btn btn--pulse" type="button" data-next>Quero o meu aplicativo</button></div>
      </section>`,
    mount: (el) => {
      const stops = [...el.querySelectorAll("[data-demo]")].map((d) => mountDemo(d, { passo: Number(d.dataset.demo) }));
      return () => stops.forEach((f) => f());
    },
  }))(),

  {
    id: "oferta",
    render: () => {
      const preco = CONFIG.preco ? `R$ ${CONFIG.preco}` : `<span class="todo">R$ ??</span>`;
      const num = (v) => Number(String(v || "").replace(",", ".")) || 0;
      const valor = num(CONFIG.preco), de = num(CONFIG.precoDe);
      const desconto = valor && de ? Math.round((1 - valor / de) * 100) : 0;
      const economia = (de - valor).toFixed(2).replace(".", ",");
      const cta = (txt) => `<a class="btn btn--pulse" href="#oferta" data-checkout>${txt}</a>`;
      const lista = (itens, bad) => `<ul role="list">${itens.map((t) => `<li>${okIc(bad)}<span><b>${t}</b></span></li>`).join("")}</ul>`;
      return `
      <section class="pv">
        <div class="pv__bar">
          <button class="q__back" type="button" data-restart aria-label="Voltar e refazer o quiz do início">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
          </button>
        </div>

        <header class="pv__hero">
          <h1 class="pv__h1 reveal">Da medida ao PDF <span class="hl">com um áudio</span> no celular</h1>
          <p class="case-title">Exemplo de orçamento para uma sacada</p><figure class="story reveal" data-story aria-label="Animação: Ana pede uma rede de proteção, recebe a proposta de Paulo e aprova a instalação na sacada"></figure>
        </header>

        <div class="perks" data-checks>
          <article class="perk c-blue">
            <div class="perk__top"><p class="perk__stat"><b>1</b><span><strong>áudio</strong><small>com medidas e custos</small></span></p><span class="perk__ic">${ic("mic")}</span></div>
            <h3>Orçamento automático por áudio</h3>
            <p>Diga “Rede de três por dois metros, material 25 reais por metro quadrado e mão de obra 120 reais”. O custo fica em <b>R$ 270</b>. Você também pode digitar ou usar sua tabela.</p>
          </article>
          <article class="perk c-green">
            <div class="perk__top"><p class="perk__stat"><b>1</b><span><strong>PDF</strong><small>pra mandar no WhatsApp</small></span></p><span class="perk__ic">${ic("wa")}</span></div>
            <h3>Envio direto no WhatsApp</h3>
            <p>O cliente vê as medidas, os materiais e a instalação. <b>A sua margem fica só pra você.</b></p>
            <div class="perk__pdf"><i>PDF</i><span><b>Orcamento-0428.pdf</b><small>enviado agora</small></span><em>✓✓</em></div>
          </article>
          <article class="perk c-purple">
            <div class="perk__top"><p class="perk__stat"><b>1</b><span><strong>app só</strong><small>pra todos os serviços</small></span></p><span class="perk__ic">${ic("star")}</span></div>
            <h3>Redes, telas e manutenção no mesmo app</h3>
            <div class="perk__chips">${["rede para sacada","rede para janela","proteção para gatos","rede para escada","tela fixa","tela de correr","tela removível","tela magnética","porta mosquiteira","troca de malha","troca de corda","manutenção"].map((t) => `<span>${t}</span>`).join("")}<span class="more">e muito mais</span></div>
          </article>
        </div>

        <p class="case-title">Exemplo de conversa com a cliente</p><div class="vs" data-checks><div class="vs__col vs__col--bad"><p class="vs__h">Antes</p><p>“A rede pra sua sacada fica uns R$ 300.”</p><p>“Já vem com os ganchos e a instalação? Vou ver com meu marido.”</p><p>✓✓ Visto, sem resposta</p></div><div class="vs__col vs__col--good"><p class="vs__h">Depois</p><p>“Ana, te mandei o PDF. São 6 m² de rede, corda, fixadores e instalação por R$ 360.”</p><p>“Agora entendi o que vem junto. Pode instalar na sexta?”</p><p>✓✓ Aprovado</p></div></div>

        <div class="vs" data-checks>
          <div class="vs__col vs__col--bad">
            <p class="vs__h"><span>😩</span>Sem o app</p>
            <ul role="list">${["Refaz as contas de cada janela no caderno","Esquece corda, buchas ou borracha de vedação","Manda só o preço pelo WhatsApp","Recebe um pedido de desconto sem saber até onde pode ir","Paga a segunda visita do próprio bolso"].map((t) => `<li>${t}</li>`).join("")}</ul>
          </div>
          <div class="vs__col vs__col--good">
            <p class="vs__h"><span>😎</span>Com o app</p>
            <ul role="list">${["Fala o tipo de serviço e as medidas","Confere os acessórios de cada instalação","Envia um PDF com o nome da empresa","Vê o custo e a margem antes de negociar","Inclui a visita extra e atualiza o total"].map((t) => `<li>${t}</li>`).join("")}</ul>
          </div>
        </div>

        <h2 class="pv__h2 reveal">Já aconteceu com você numa instalação?</h2>
        <ul class="pains" role="list" data-checks>
          ${[["📐","Mediu cinco janelas e, na hora de passar o preço, não lembrava qual era a da cozinha."],["🧰","Esqueceu de somar os perfis, as cantoneiras ou a borracha da tela."],["💬","Ouviu que outro instalador cobra menos por metro, sem saber o que ele incluiu."],["🚙","Precisou voltar ao condomínio e bancou a segunda viagem."],["🪛","Teve que retirar a rede antiga e não tinha cobrado pela retirada."],["📱","Mandou só o preço pelo WhatsApp e ficou esperando uma resposta."]].map(([e, t]) => `<li><span class="pains__e">${e}</span><span>${t}</span></li>`).join("")}
        </ul>

        <div class="turn reveal"><p>A conta começa <span>antes</span> da instalação</p><i aria-hidden="true"></i></div>
        <h2 class="pv__h2 reveal">O que entra no <span class="hl">preço de uma tela?</span></h2>
        <div class="numbered" data-checks>
          <p class="checks__title">Exemplo de tela mosquiteira de correr</p>
          <ol role="list">
            ${["Uma janela de 2 × 1,20 m tem 2,4 m².", "A malha custa R$ 110,40.", "Os perfis e a vedação somam R$ 67,20.", "A montagem e a instalação custam R$ 139,20.", "Com custo de R$ 316,80 e margem de 20% sobre a venda, o preço fica em R$ 396,00."].map((t, i) => `<li><i>0${i + 1}</i><span>${t}</span></li>`).join("")}
          </ol>
        </div>
        <p class="punch punch--static reveal">Nesse exemplo, sobram <span class="punch__hl">R$ 79,20 de lucro.</span></p>

        <figure class="photo reveal">${img("assets/medicao.webp", 'width="720" height="960" loading="lazy" decoding="async" alt="Instalador conferindo a largura da moldura de uma tela mosquiteira"')}</figure>

        <div class="meet reveal">
          <p class="meet__tag">Conheça o</p>
          <h2 class="meet__marca"><img src="img/logo-completa.svg?v=4" alt="Redes e Telas no Preço Certo" width="600" height="372" loading="lazy"></h2>
          <p>Monte a proposta de uma única janela ou de uma sacada inteira no celular, enquanto as medidas ainda estão frescas na memória.</p>
          <p class="meet__sub">Você só precisa:</p>
          <ol class="meet__steps">
            <li><i>1</i>Grave o áudio</li>
            <li><i>2</i>Fale o serviço, as medidas e o material</li>
            <li><i>3</i>O orçamento fica pronto, separado em material e mão de obra</li>
          </ol>
          <p class="meet__ok">✅ Simples assim</p>
        </div>

        <h2 class="pv__h2 reveal">O que esse aplicativo faz?</h2>
        <div class="feats" data-checks>
          <p class="checks__title">Com o Redes e Telas no Preço Certo você consegue...</p>
          <ul role="list">
            ${[["mic","Dite ou digite cliente, medidas e custos. Guarde anotações privadas por orçamento.","c-blue"],["grid","Escolha redes, telas ou reparos e ajuste os preços à sua tabela.","c-orange"],["wrench","Separe malha, fixadores e perfis da mão de obra.","c-purple"],["alert","Inclua despesas extras, como a retirada da tela antiga. O total muda na hora.","c-orange"],["file","Gere um PDF com a sua marca, prazo de validade e garantia.","c-red"],["wa","Compartilhe a proposta pelo WhatsApp.","c-green"],["refresh","Agende um retorno para falar com o cliente ou revisar a instalação.","c-blue"]].map(([i, t, cor]) => `<li><span class="feats__ic ${cor}">${ic(i)}</span><span>${t}</span></li>`).join("")}
          </ul>
        </div>

        <div class="note note--good reveal"><b>Quanto realmente sobra do serviço?</b><p>Na tela de revisão você vê quanto vai gastar e quanto sobra de lucro antes de negociar com o cliente.</p></div>
        <div class="checks checks--tight" data-checks>
          <p class="checks__title">Com ele você pode:</p>
          ${lista(["Calcular a área de cada vão pelas medidas","Conferir os custos antes de dar desconto","Mostrar ao cliente o que está incluso","Reaproveitar os dados de quem já comprou","Deixar a margem de lucro fora do PDF do cliente"])}
        </div>

        ${DEPOIMENTOS.length ? `
        <h2 class="pv__h2 reveal">Veja o que outros instaladores estão falando...</h2>
        <div class="proofs">
          ${DEPOIMENTOS.map((d) => `<figure class="proofs__item reveal">${img(d.print, `alt="Depoimento de ${d.nome} no WhatsApp" width="${d.w}" height="${d.h}" loading="lazy" decoding="async"`)}<figcaption>${d.nome}</figcaption></figure>`).join("")}
        </div>` : ""}

        <div class="nofee reveal">
          <p class="nofee__k">Modelo de pagamento</p>
          <p class="nofee__big">Pague uma vez.<br><span>Sem mensalidade.</span></p>
          <p>Use o app para os seus próximos orçamentos sem uma nova cobrança a cada mês.</p>
        </div>

        <div class="box" data-checks>
          <p class="checks__title">Você receberá...</p>
          <ul role="list">
            ${[
              ["phone", "Aplicativo de orçamento por áudio", "c-blue"],
              ["file", "Criador de orçamento em PDF", "c-red"],
              ["drop", "Catálogo de redes e telas com preços editáveis", "c-orange"],
              ["alert", "Imprevisto que soma no total na hora", "c-orange"], ["refresh", "Lembrete de retorno do cliente", "c-purple"], ["refresh", "Histórico de propostas", "c-purple"],
              ["grid", "Cadastro de clientes", "c-green"],
            ].map(([i, t, cor]) => `<li><span class="box__ic ${cor}">${ic(i)}</span><span>${t}</span><em>Incluso</em></li>`).join("")}
          </ul>
        </div>

        <div class="offer reveal" id="oferta">
          ${desconto ? `<span class="offer__off">${desconto}% OFF</span>` : ""}
          <p class="offer__k">Tudo isso de <s>R$ ${CONFIG.precoDe}</s> por apenas</p>
          <p class="offer__price">${preco}</p>
          <p class="offer__once">Pagamento único · instalação obrigatória do app</p>
          <ul class="offer__stack" role="list">
            ${["Orçamento por áudio", "Calculadora automática", "Gerador de PDF profissional", "Material e mão de obra separados", "Todos os serviços inclusos"].map((t) => `<li><span>${t}</span><em>Incluso</em></li>`).join("")}
          </ul>
          <p class="offer__sum">Você economiza <b>R$ ${economia}</b></p>
          ${cta("Quero o aplicativo")}
          <p class="offer__safe">${CONFIG.checkoutUrl ? "Compra segura · Garantia de 7 dias" : "Demonstração sem cobrança. Vendas ainda não abertas."}</p>
        </div>

        <div class="guarantee reveal" role="group" aria-label="Garantia de 7 dias">
          <div class="seal" aria-hidden="true"><b>7</b><span>dias</span><small>Garantia incondicional</small></div>
          <p><b>Garantia de 7 dias após a compra.</b></p>
          <p>Se quiser cancelar nesse prazo, é só mandar uma mensagem para solicitar o reembolso integral.</p>
          <p><b>Sem pergunta e sem burocracia.</b></p>
        </div>

        <h2 class="pv__h2 reveal">Perguntas frequentes</h2>
        <div class="faq reveal">
          ${[["Como eu recebo o aplicativo?","Após a confirmação da compra, acesse o link do aplicativo pelo navegador do celular ou computador."],["Preciso instalar alguma coisa?","Sim. Instale pelo Chrome no Android, Safari no iPhone ou Chrome/Edge no computador e abra pelo ícone. Notas e orçamentos ficam no aparelho. Limpar os dados pode apagá-los. Guarde cópias dos PDFs."],["E se eu não puder gravar áudio?","Você pode digitar o pedido ou preencher a proposta à mão. A gravação depende do suporte do navegador e da permissão para usar o microfone."],["Serve pra rede de proteção e tela mosquiteira?","Sim. Você pode orçar redes para janelas e sacadas, telas fixas, de correr e removíveis, trocas de malha e outros serviços. Cadastre seus custos ou informe os valores em cada pedido."],["E se eu precisar cobrar um extra?","Inclua uma linha em Imprevistos. Por exemplo, se a retirada da rede antiga custa R$ 60, uma proposta de R$ 360 sem margem adicional passa para R$ 420. Confira o total e envie o PDF atualizado."],["O cliente vai ver minha margem?","Não. O PDF mostra os itens com os preços de venda e o total. Os custos internos e a sua margem ficam no app."],["Tem mensalidade?","Não. O pagamento é único e a oferta inclui 7 dias de garantia."]].map(([q, r]) => `<details class="faq__item"><summary>${q}</summary><p>${r}</p></details>`).join("")}
        </div>

        <p class="pv__close reveal">Já tem as medidas da próxima instalação? <b>Transforme o pedido em proposta.</b><br><br>Grave o áudio, confira e mande no WhatsApp. O cliente vê o material, vê a mão de obra e entende o que está pagando.<br><br>De <s>R$ ${CONFIG.precoDe}</s> por <b>${preco}</b>, pagamento único, garantia de 7 dias.</p>
        <div class="reveal">${cta("Quero o aplicativo")}</div>
      </section>`;
    },
    mount: (el) => {
      const stopStory = window.mountHistoria ? window.mountHistoria(el.querySelector("[data-story]")) : () => {};
      const stopReveal = seqReveal(el.querySelector("section"));
      const destination = CONFIG.checkoutUrl ? window.quizCheckout(CONFIG.checkoutUrl) : "demonstracao.html";
      el.querySelectorAll("[data-checkout]").forEach((link, index) => {
        link.href = destination;
        if (!CONFIG.checkoutUrl) link.textContent = "Ver demonstração";
        link.rel = "noopener noreferrer";
        link.target = "_blank";
        link.addEventListener("click", () => {
          window.quizEvent?.("QuizOfferClick", { position: index + 1 });
          window.quizEvent?.(CONFIG.checkoutUrl ? "QuizCheckoutClick" : "QuizDemoClick");
        });
      });
      return () => { stopStory(); stopReveal(); };
    },
  },
];

// Antes x depois (capa e página). O cartão do "depois" é HTML por cima da foto.
function antesDepois(prioridade) {
  const carga = prioridade ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"';
  return `
    <div class="ba reveal" role="img" aria-label="Antes: Paulo fazendo a conta no caderno. Depois: Paulo fazendo o orçamento por áudio na sacada.">
      <figure class="ba__item ba__item--before">${img("assets/antes.webp", `alt="" width="720" height="960" ${carga}`)}<figcaption>Antes</figcaption><span class="valores conta" aria-hidden="true">144 + 36 + 180 = ?</span></figure>
      <figure class="ba__item ba__item--after">${img("assets/depois.webp", `alt="" width="720" height="960" ${carga}`)}<figcaption>Depois</figcaption><span class="valores orcado" aria-hidden="true">${ic("mic")}<span><small>Rede na sacada</small>R$ 360,00</span></span></figure>
    </div>`;
}

/* Demonstração animada */
const APP_V = "?v=4";
function mountDemo(host, { passo = 0 } = {}) {
  if (!host) return () => {};
  const url = `app/demonstracao.html${APP_V}&demo=1&frame=0&abertura=0${passo ? `&passo=${passo}` : ""}`;
  host.innerHTML = `<iframe class="demo__app" title="Demonstração do app Redes e Telas no Preço Certo" tabindex="-1" aria-hidden="true"></iframe>`;
  const fr = host.firstElementChild;
  // no celular, rodar 3 apps ao mesmo tempo pesa: só carrega quando chega perto da tela e descarrega quando sai
  let ligado = false;
  const liga = (v) => { if (v === ligado) return; ligado = v; fr.src = v ? url : "about:blank"; };
  const vis = "IntersectionObserver" in window ? new IntersectionObserver(([e]) => liga(e.isIntersecting), { rootMargin: "150px 0px" }) : null;
  if (vis) vis.observe(host); else liga(true);
  // 44 px de barra de status em cima (onde fica a câmera do celular), o app começa logo abaixo
  const ajustar = () => { const w = host.clientWidth; if (w) { const s = w / 390; fr.style.transform = `scale(${s})`; fr.style.top = `${44 * s}px`; } };
  ajustar();
  const ro = "ResizeObserver" in window ? new ResizeObserver(ajustar) : null;
  if (ro) ro.observe(host);
  return () => { if (ro) ro.disconnect(); if (vis) vis.disconnect(); };
}

/* ---------- História do topo da página ----------
   Desenho animado em loop: fica em js/historia.js (window.mountHistoria). */

/* ---------- Motor ---------- */

const app = document.getElementById("app");
let cleanup = null;
const SAVE_KEY = "quiz-redes-e-telas:v1";
let restoredScroll = 0;

function saveProgress() {
  if(preview) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ stepId: STEPS[state.step].id, answers: state.answers, scroll: Math.round(window.scrollY) }));
  } catch (_) {}
}

function restoreProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (!saved) return;
    const i = STEPS.findIndex((s) => s.id === saved.stepId);
    if (i < 0) return;
    state.step = i;
    state.answers = {};
    const parser = document.createElement('div');
    for (const step of STEPS) {
      if (!saved.answers || !Object.hasOwn(saved.answers,step.id) || !step.id || !['tempo-instalacao','como-orca','base-mao-de-obra','cobrou-pouco','reacao-preco','tempo-orcamento','o-que-atrapalha','usaria-app'].includes(step.id)) continue;
      parser.innerHTML=step.render({state});
      if ([...parser.querySelectorAll('.opt__text b')].some(item=>item.textContent===saved.answers[step.id])) state.answers[step.id]=saved.answers[step.id];
    }
    if(saved.answers?.__diagVisto===true) state.answers.__diagVisto=true;
    restoredScroll = saved.scroll || 0;
  } catch (_) {}
}

/* ---------- Cookie de "já fez o quiz" ----------
   Quem chegou na página de vendas ganha um cookie de 1 ano: voltando ao link, cai direto na página de vendas,
   mesmo se o navegador limpou o progresso salvo. A setinha de voltar da página de vendas apaga e recomeça. */
const COOKIE_FEITO = "redepc_quiz_feito";
const temCookie = () => { try { return document.cookie.split("; ").some((c) => c.startsWith(COOKIE_FEITO + "=")); } catch (_) { return false; } };
const gravaCookie = () => { try { document.cookie = `${COOKIE_FEITO}=1; max-age=31536000; path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`; } catch (_) {} };
const apagaCookie = () => { try { document.cookie = `${COOKIE_FEITO}=; max-age=0; path=/`; } catch (_) {} };

let scrollTimer = null;
window.addEventListener("scroll", () => {
  if (scrollTimer) return;
  scrollTimer = setTimeout(() => { scrollTimer = null; saveProgress(); }, 400);
}, { passive: true });

function render() {
  if (cleanup) { cleanup(); cleanup = null; }
  const step = STEPS[state.step];
  const oldProgress = app.querySelector(".q__progress span")?.style.width;
  app.innerHTML = step.render({ state });
  app.dataset.step = step.id;
  window.quizEvent?.("QuizStep", { step: step.id });
  const bar = app.querySelector('.q__progress span');
  if (bar && oldProgress && !matchMedia('(prefers-reduced-motion: reduce)').matches) bar.animate([{width:oldProgress},{width:bar.style.width}],{duration:500,easing:'cubic-bezier(.2,.8,.2,1)'});
  const title=app.querySelector('h1,h2');
  if(title){title.tabIndex=-1; title.focus({preventScroll:true});}
  const y = restoredScroll; restoredScroll = 0;
  window.scrollTo(0, y);
  if (y) requestAnimationFrame(() => window.scrollTo(0, y));
  saveProgress();
  if (!preview && step.id === "oferta") gravaCookie();
  const nextBtn = app.querySelector("[data-next]");
  if (nextBtn) onTap(nextBtn, () => {
    window.quizEvent?.(step.id === "capa" ? "QuizStart" : "QuizNext", { step: step.id });
    next();
  });
  const backBtn = app.querySelector("[data-back]");
  if (backBtn) onTap(backBtn, back);
  const restartBtn = app.querySelector("[data-restart]");
  if (restartBtn) onTap(restartBtn, restart);
  if (step.mount) cleanup = step.mount(app, { state }) || null;
}

const pula = (i) => STEPS[i] && STEPS[i].skip && STEPS[i].skip();

function next(answer) {
  const step = STEPS[state.step];
  if (answer !== undefined) state.answers[step.id] = answer;
  if (step.onNext) step.onNext(state);
  let i = state.step + 1;
  while (i < STEPS.length - 1 && pula(i)) i++;
  if (i < STEPS.length) {
    if (STEPS[i].id === "oferta") window.quizEvent?.("QuizComplete");
    state.step = i; render();
  }
}

function back() {
  window.quizEvent?.("QuizBack", { step: STEPS[state.step].id });
  let i = state.step - 1;
  while (i > 0 && pula(i)) i--;
  if (i >= 0) { state.step = i; render(); }
}

function restart() {
  if(preview) { location.assign(location.pathname.split("/").pop() || "./"); return; }
  window.quizEvent?.("QuizRestart");
  try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
  apagaCookie();
  state.step = 0; state.answers = {};
  render();
}

if(preview) state.step = STEPS.findIndex(s=>s.id==="oferta"); else restoreProgress();
// já fez o quiz antes: abre direto na página de vendas
if (temCookie() && STEPS[state.step].id !== "oferta") { state.step = STEPS.findIndex((s) => s.id === "oferta"); restoredScroll = 0; }
if (pula(state.step)) state.step = Math.min(state.step + 1, STEPS.length - 1);
render();
