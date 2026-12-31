// All site content lives here. Edit this file to change text, links and projects.
window.SITE_DATA = {
  brand: {
    name: "Lindland Media",
    tagline: "grafisk design - foto - video",
    footer: "(c) Lindland Media",
    logoLight: "",
    logoDark: "",
    logoAlt: "Lindland Media",
    faviconLight: "/img/favicon-light.png",
    faviconDark: "/img/favicon-dark.png",
  },

  nav: [
    { id: "hjem", label: "Hjem" },
    { id: "portefolje", label: "Portefølje" },
    { id: "kontakt", label: "Kontakt meg" },
  ],

  hero: {
    title: "Even Lindland",
    text: "Multimedieprodusent - grafisk design, foto, video og webutvikling.",
    image: "",
    mobileImage: "",
    images: [],
    interval: "5",
    stillImage: "",
    stillMobileImage: "",
    cta: { label: "Se portefølje", href: "/portefolje" },
  },

  about: {
    title: "Hva gjør jeg?",
    paragraphs: [
      "Jeg driver med profilering innen grafisk design, foto, video og webutvikling. Per dags dato studerer jeg Multimedieteknologi og -Design ved Universitetet i Agder.",
      "I løpet av studietiden har jeg arbeidet for studentorganisasjoner som Align Racing UiA, først som grafisk designer og fotograf, deretter som markedsføringsleder, og MediaConnect, først som grafisk designer og teknisk ansvarlig, deretter som styreleder.",
      "Jeg har lært hvordan din bedrift, arrangement eller foretak kan bli synlig, på en profesjonell og effektiv måte. Er dette noe du kunne trenge hjelp med, har du funnet rette mann!",
    ],
    image: "",
    imageAlt: "Portrettbilde",
    cta: { label: "Kontakt meg", href: "/kontakt" },
  },

  services: {
    title: "Tjenester",
    items: [
      {
        title: "Grafisk design",
        image: "",
        text: "Profilering, logo og visuell identitet.",
        color: "",
      },
      {
        title: "Foto",
        image: "",
        text: "Bilder til bedrifter, arrangement og sosiale medier.",
        color: "b",
      },
      {
        title: "Video",
        image: "",
        text: "Videoproduksjon og redigering.",
        color: "c",
      },
      {
        title: "Webutvikling",
        image: "",
        text: "Nettsider og webapplikasjoner skreddersydd for deg.",
        color: "d",
      },
    ],
  },

  quote: {
    interval: "7", // seconds between each move, when there are more quotes than fit the browser
    items: [
      {
        text: "Et godt sitat er vanskelig å komme på",
        author: "Lindland et al. (2026).",
      },
    ],
  },

  portfolio: {
    title: "Portefølje",
    intro: "Et utvalg av arbeid innen design, foto, video og webutvikling.",
    buttonLabel: "Se mer her",
    backLabelHome: "< Hjem",
    backLabel: "< Portefølje",
    notFound: "Fant ikke dette prosjektet.",
    visitLabel: "Besøk nettsiden",
    repoLabel: "GitHub >",
    items: [
      {
        title: "Grafisk design",
        text: "Profilering og visuell identitet.",
        externalUrl: "",
        linkLabel: "",
        linkUrl: "",
        image: "",
        color: "",
        slug: "",
        body: "",
        gallery: [],
        videos: [],
        galleryStyle: "",
      },
      {
        title: "Foto",
        text: "Arrangement og bedriftsfoto.",
        externalUrl: "",
        linkLabel: "",
        linkUrl: "",
        image: "",
        color: "b",
        slug: "",
        body: "",
        gallery: [],
        videos: [],
        galleryStyle: "",
      },
      {
        title: "Video",
        text: "Videoproduksjon og redigering.",
        externalUrl: "",
        linkLabel: "Se flere videoer på YouTube",
        linkUrl: "https://www.youtube.com/@LindlandMedia",
        image: "",
        color: "c",
        slug: "",
        body: "",
        gallery: [],
        videos: [],
        galleryStyle: "",
      },
      {
        title: "Webutvikling",
        text: "Nettsider og webapplikasjoner.",
        externalUrl: "",
        linkLabel: "Se alle prosjektene på GitHub",
        linkUrl: "https://github.com/Panzerkula?tab=repositories",
        image: "",
        color: "d",
        slug: "",
        body: "",
        gallery: [],
        videos: [],
        galleryStyle: "cards",
      },
    ],
  },

  contact: {
    title: "Kontakt meg",
    phone: "+47 402 42 861",
    email: "even.lindland@lindlandmedia.no",
    links: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/in/even-lindland-13979428a/",
      },
      { label: "Instagram", href: "https://www.instagram.com/evenlindland/" },
    ],
    phoneLabel: "Telefon",
    mailLabel: "Mail",
    form: {
      name: "Navn",
      email: "E-post",
      message: "Melding",
      submit: "Send",
      endpoint: "", // leave empty: messages are saved in the editor under "Messages". Or paste a Formspree/Netlify URL instead.
      ok: "Takk! Meldingen er sendt.",
      demo: "Takk! (Demo: skjemaet er ikke koblet til e-post ennå.)",
      missing: "Fyll ut navn og melding.",
      invalid:
        "Sjekk at e-postadressen stemmer og at meldingen er minst 10 tegn.",
      tooManyLinks: "Meldingen kan ikke inneholde mer enn to lenker.",
      wait: "Vent et øyeblikk og prøv igjen.",
      limit: "Du har sendt for mange meldinger. Prøv igjen senere.",
      error: "Noe gikk galt. Prøv igjen senere.",
    },
  },

  // Wording that isn't page content, labels for screen readers and the photo viewer.
  ui: {
    photoOpen: "Åpne bilde",
    viewerLabel: "Bildevisning",
    close: "Lukk",
    prevPhoto: "Forrige bilde",
    nextPhoto: "Neste bilde",
    videoTitle: "Video",
    quotesPause: "Stopp sitatene",
    quotesPlay: "Start sitatene",
    honeypotLabel: "Nettsted", // a hidden field that only spam bots fill in, real users never see it
    notFoundText: "Siden finnes ikke, eller så har den fått en ny adresse.",
  },

  // Wording for search engines and link previews (page titles use the menu labels above).
  seo: {
    locale: "nb_NO",
    notFoundTitle: "Fant ikke siden",
    contactIntro: "Ta kontakt med",
  },
};
