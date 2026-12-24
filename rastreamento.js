(() => {
  "use strict";
  window.quizEvent = (event, fields = {}) => {
    (window.dataLayer ||= []).push({event, ...fields});
    if(typeof window.fbq === "function") {try {window.fbq("trackCustom",event,fields)} catch {}}
  };
  // Mantém a atribuição mesmo se o CDN atrasar. Não copia respostas ou dados pessoais.
  window.quizCheckout = (href) => {
    if (!href) return "#oferta";
    const target = new URL(href, location.href);
    for (const [key, value] of new URLSearchParams(location.search)) {
      if (/^(utm_(source|medium|campaign|term|content|id)|src|sck|fbclid|gclid|ttclid|msclkid|wbraid|gbraid)$/i.test(key)
          && value && !target.searchParams.has(key)) target.searchParams.set(key, value);
    }
    return target.href;
  };
  document.addEventListener("click", e => {
    const item = e.target.closest(".faq__item summary");
    if (item) quizEvent("QuizFAQ", {
      item: [...document.querySelectorAll(".faq__item summary")].indexOf(item) + 1,
      action: item.parentElement.open ? "close" : "open"
    });
  });
})();
