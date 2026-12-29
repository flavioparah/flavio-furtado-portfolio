/* WhatsApp do portfólio: número e mensagens num lugar só, para PT e EN.
   Nos HTML, cada link traz data-wa="geral", "video" ou "site". */
const WHATSAPP_NUMBER = '5591981943695'; // formato internacional, só dígitos: país + DDD + número

const WHATSAPP_MENSAGENS = {
  pt: {
    geral: 'Oi, Flavio. Vim pelo seu portfólio e queria conversar sobre um projeto.',
    video: 'Oi, Flavio. Vim pela seção de vídeos com IA do seu portfólio e queria conversar sobre um projeto.',
    site: 'Oi, Flavio. Vim pela seção de sites e design do seu portfólio e queria conversar sobre um projeto.'
  },
  en: {
    geral: 'Hi Flavio. I found you through your portfolio and would like to talk about a project.',
    video: 'Hi Flavio. I found you through the AI videos section of your portfolio and would like to talk about a project.',
    site: 'Hi Flavio. I found you through the websites and design section of your portfolio and would like to talk about a project.'
  }
};

(function () {
  const textos = WHATSAPP_MENSAGENS[document.documentElement.lang.startsWith('en') ? 'en' : 'pt'];
  document.querySelectorAll('a[data-wa]').forEach(function (a) {
    a.href = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(textos[a.dataset.wa] || textos.geral);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  });
})();
