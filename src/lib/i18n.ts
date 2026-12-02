// The plain-English summary, also written in the reviewer's language. Built from fixed
// sentences (no machine translation), so every figure lands in the same place. English
// stays the authoritative version on every statement.
import { money } from "./format";
import type { Statement } from "./types";

export type Lang = "en" | "fr" | "de" | "es" | "it" | "nl" | "pt";

export const LANGS: { code: Lang; name: string; locale: string }[] = [
  { code: "en", name: "English", locale: "en-GB" },
  { code: "fr", name: "Français", locale: "fr-FR" },
  { code: "de", name: "Deutsch", locale: "de-DE" },
  { code: "es", name: "Español", locale: "es-ES" },
  { code: "it", name: "Italiano", locale: "it-IT" },
  { code: "nl", name: "Nederlands", locale: "nl-NL" },
  { code: "pt", name: "Português", locale: "pt-PT" },
];

interface Phrases {
  controls: (wallets: string, worth: string, sold: string) => string;
  wallets: (n: number) => string;
  heldEvery: (amount: string, days: number) => string;
  explained: (pct: number) => string;
  unnamed: (amount: string) => string;
  noUnnamed: string;
  meets: (rule: string, req: string, held: string, days: number) => string;
  meetsToday: (rule: string, req: string, held: string) => string;
  tooRecent: (rule: string, daysHeld: number, days: number) => string;
  short: (rule: string, req: string, by: string) => string;
  noFixed: (rule: string) => string;
  title: string;
  note: string;
}

const P: Record<Exclude<Lang, "en">, Phrases> = {
  fr: {
    controls: (w, a, b) => `Le titulaire contrôle ${w} d'une valeur de ${a} aujourd'hui (environ ${b} en cas de vente immédiate).`,
    wallets: (n) => (n === 1 ? "1 portefeuille" : `${n} portefeuilles`),
    heldEvery: (a, d) => `Au moins ${a} ont été détenus chaque jour pendant les ${d} derniers jours.`,
    explained: (p) => `${p} % de la valeur actuelle a été acheté sur la blockchain, retiré d'une plateforme connue ou détenu avant cette période.`,
    unnamed: (a) => `${a} proviennent d'adresses que le titulaire n'a pas identifiées.`,
    noUnnamed: "Aucun montant significatif ne provient d'adresses non identifiées.",
    meets: (r, q, h, d) => `Satisfait à l'exigence de ressources (${r}) : ${q} requis, et au moins ${h} détenus chaque jour pendant ${d} jours.`,
    meetsToday: (r, q, h) => `Satisfait à l'exigence de ressources (${r}) : ${q} requis, ${h} détenus aujourd'hui.`,
    tooRecent: (r, dh, d) => `Le montant est suffisant aujourd'hui pour l'exigence (${r}), mais n'est détenu que depuis ${dh} des ${d} jours requis.`,
    short: (r, q, b) => `Ne satisfait pas encore à l'exigence de ressources (${r}) : ${q} requis, il manque ${b}.`,
    noFixed: (r) => `L'exigence (${r}) ne fixe pas de montant précis ; l'examinateur apprécie.`,
    title: "Résumé en français",
    note: "Traduction fournie pour faciliter la lecture. La version anglaise fait foi.",
  },
  de: {
    controls: (w, a, b) => `Der Inhaber kontrolliert ${w} im heutigen Wert von ${a} (etwa ${b} bei sofortigem Verkauf).`,
    wallets: (n) => (n === 1 ? "1 Wallet" : `${n} Wallets`),
    heldEvery: (a, d) => `Mindestens ${a} wurden in den letzten ${d} Tagen an jedem Tag gehalten.`,
    explained: (p) => `${p} % des heutigen Werts wurden auf der Blockchain gekauft, von einer bekannten Börse abgehoben oder schon vor diesem Zeitraum gehalten.`,
    unnamed: (a) => `${a} stammen von Adressen, die der Inhaber nicht benannt hat.`,
    noUnnamed: "Kein nennenswerter Betrag stammt von unbenannten Adressen.",
    meets: (r, q, h, d) => `Erfüllt die Finanzierungsvorgabe (${r}): ${q} erforderlich, mindestens ${h} an jedem der ${d} Tage gehalten.`,
    meetsToday: (r, q, h) => `Erfüllt die Finanzierungsvorgabe (${r}): ${q} erforderlich, heute ${h} gehalten.`,
    tooRecent: (r, dh, d) => `Der Betrag reicht heute für die Vorgabe (${r}), wird aber erst seit ${dh} der ${d} erforderlichen Tage gehalten.`,
    short: (r, q, b) => `Erfüllt die Finanzierungsvorgabe (${r}) noch nicht: ${q} erforderlich, es fehlen ${b}.`,
    noFixed: (r) => `Die Vorgabe (${r}) nennt keinen festen Betrag; die prüfende Stelle entscheidet.`,
    title: "Zusammenfassung auf Deutsch",
    note: "Übersetzung zur leichteren Lesbarkeit. Maßgeblich ist die englische Fassung.",
  },
  es: {
    controls: (w, a, b) => `El titular controla ${w} con un valor actual de ${a} (unos ${b} si se vendiera ahora).`,
    wallets: (n) => (n === 1 ? "1 billetera" : `${n} billeteras`),
    heldEvery: (a, d) => `Se mantuvieron al menos ${a} cada día durante los últimos ${d} días.`,
    explained: (p) => `El ${p} % del valor actual se compró en la cadena de bloques, se retiró de una plataforma conocida o ya se tenía antes de este periodo.`,
    unnamed: (a) => `${a} proceden de direcciones que el titular no identificó.`,
    noUnnamed: "Ningún importe significativo procede de direcciones no identificadas.",
    meets: (r, q, h, d) => `Cumple el requisito de medios económicos (${r}): se exigen ${q} y se mantuvieron al menos ${h} cada día durante ${d} días.`,
    meetsToday: (r, q, h) => `Cumple el requisito de medios económicos (${r}): se exigen ${q} y hoy se tienen ${h}.`,
    tooRecent: (r, dh, d) => `Hoy tiene suficiente para el requisito (${r}), pero solo lo ha mantenido ${dh} de los ${d} días exigidos.`,
    short: (r, q, b) => `Aún no cumple el requisito de medios económicos (${r}): se exigen ${q} y faltan ${b}.`,
    noFixed: (r) => `El requisito (${r}) no fija un importe; decide quien revisa.`,
    title: "Resumen en español",
    note: "Traducción para facilitar la lectura. Prevalece la versión en inglés.",
  },
  it: {
    controls: (w, a, b) => `Il titolare controlla ${w} con un valore attuale di ${a} (circa ${b} in caso di vendita immediata).`,
    wallets: (n) => (n === 1 ? "1 portafoglio" : `${n} portafogli`),
    heldEvery: (a, d) => `Almeno ${a} sono stati detenuti ogni giorno negli ultimi ${d} giorni.`,
    explained: (p) => `Il ${p}% del valore attuale è stato acquistato sulla blockchain, prelevato da una piattaforma nota o detenuto prima di questo periodo.`,
    unnamed: (a) => `${a} provengono da indirizzi che il titolare non ha identificato.`,
    noUnnamed: "Nessun importo significativo proviene da indirizzi non identificati.",
    meets: (r, q, h, d) => `Soddisfa il requisito sui mezzi di sostentamento (${r}): richiesti ${q}, detenuti almeno ${h} ogni giorno per ${d} giorni.`,
    meetsToday: (r, q, h) => `Soddisfa il requisito sui mezzi di sostentamento (${r}): richiesti ${q}, detenuti oggi ${h}.`,
    tooRecent: (r, dh, d) => `Oggi l'importo basta per il requisito (${r}), ma è detenuto solo da ${dh} dei ${d} giorni richiesti.`,
    short: (r, q, b) => `Non soddisfa ancora il requisito sui mezzi di sostentamento (${r}): richiesti ${q}, mancano ${b}.`,
    noFixed: (r) => `Il requisito (${r}) non fissa un importo; decide chi esamina.`,
    title: "Riepilogo in italiano",
    note: "Traduzione fornita per comodità di lettura. Fa fede la versione inglese.",
  },
  nl: {
    controls: (w, a, b) => `De houder beheert ${w} met een huidige waarde van ${a} (ongeveer ${b} bij directe verkoop).`,
    wallets: (n) => (n === 1 ? "1 wallet" : `${n} wallets`),
    heldEvery: (a, d) => `Minstens ${a} werd de afgelopen ${d} dagen elke dag aangehouden.`,
    explained: (p) => `${p}% van de huidige waarde is op de blockchain gekocht, van een bekend handelsplatform opgenomen of al vóór deze periode aangehouden.`,
    unnamed: (a) => `${a} komt van adressen die de houder niet heeft benoemd.`,
    noUnnamed: "Er komt geen noemenswaardig bedrag van onbenoemde adressen.",
    meets: (r, q, h, d) => `Voldoet aan de financiële eis (${r}): ${q} vereist, minstens ${h} elke dag aangehouden gedurende ${d} dagen.`,
    meetsToday: (r, q, h) => `Voldoet aan de financiële eis (${r}): ${q} vereist, vandaag ${h} aangehouden.`,
    tooRecent: (r, dh, d) => `Vandaag is er genoeg voor de eis (${r}), maar het bedrag wordt pas ${dh} van de ${d} vereiste dagen aangehouden.`,
    short: (r, q, b) => `Voldoet nog niet aan de financiële eis (${r}): ${q} vereist, er ontbreekt ${b}.`,
    noFixed: (r) => `De eis (${r}) noemt geen vast bedrag; de beoordelaar beslist.`,
    title: "Samenvatting in het Nederlands",
    note: "Vertaling voor het leesgemak. De Engelse versie is leidend.",
  },
  pt: {
    controls: (w, a, b) => `O titular controla ${w} com um valor atual de ${a} (cerca de ${b} se vendido agora).`,
    wallets: (n) => (n === 1 ? "1 carteira" : `${n} carteiras`),
    heldEvery: (a, d) => `Pelo menos ${a} foram mantidos todos os dias nos últimos ${d} dias.`,
    explained: (p) => `${p}% do valor atual foi comprado na blockchain, levantado de uma plataforma conhecida ou já era detido antes deste período.`,
    unnamed: (a) => `${a} vieram de endereços que o titular não identificou.`,
    noUnnamed: "Nenhum montante significativo veio de endereços não identificados.",
    meets: (r, q, h, d) => `Cumpre o requisito de meios de subsistência (${r}): exigidos ${q}, mantidos pelo menos ${h} todos os dias durante ${d} dias.`,
    meetsToday: (r, q, h) => `Cumpre o requisito de meios de subsistência (${r}): exigidos ${q}, ${h} detidos hoje.`,
    tooRecent: (r, dh, d) => `Hoje o montante chega para o requisito (${r}), mas só é detido há ${dh} dos ${d} dias exigidos.`,
    short: (r, q, b) => `Ainda não cumpre o requisito de meios de subsistência (${r}): exigidos ${q}, faltam ${b}.`,
    noFixed: (r) => `O requisito (${r}) não fixa um montante; decide quem analisa.`,
    title: "Resumo em português",
    note: "Tradução para facilitar a leitura. Prevalece a versão em inglês.",
  },
};

export function langInfo(l: Lang) {
  return LANGS.find((x) => x.code === l) ?? LANGS[0];
}

/** The summary in another language, or null for English. */
export function translatedSummary(s: Statement, lang: Lang, opts: { code?: boolean } = {}): { title: string; text: string; note: string } | null {
  if (lang === "en") return null;
  const t = P[lang];
  const locale = langInfo(lang).locale;
  const m = (n: number, cur: string) => money(n, cur, { ...opts, locale });
  const f = s.fiat;
  const parts: string[] = [];
  const r = s.requirement;
  if (r) {
    const rq = (n: number) => m(n, r.currency);
    if (r.verdict === "meets")
      parts.push(r.daysRequired > 0 ? t.meets(r.title, rq(r.requiredAmount), rq(r.heldAmount), r.daysRequired) : t.meetsToday(r.title, rq(r.requiredAmount), rq(r.heldAmount)));
    else if (r.verdict === "too_recent") parts.push(t.tooRecent(r.title, r.daysHeld, r.daysRequired));
    else if (r.verdict === "short") parts.push(t.short(r.title, rq(r.requiredAmount), rq(r.shortBy)));
    else parts.push(t.noFixed(r.title));
  }
  parts.push(t.controls(t.wallets(s.wallets.length), m(s.totals.marketFiat, f), m(s.totals.realisableFiat, f)));
  if (!(r?.verdict === "meets" && r.daysRequired > 0)) parts.push(t.heldEvery(m(s.seasoning.floorFiat, f), s.seasoning.days));
  const total = s.totals.marketUsd || 1;
  if (s.totals.marketUsd > 0) {
    const ok = s.provenance.shares.filter((x) => ["bought", "exchange", "before_window"].includes(x.origin)).reduce((a, b) => a + b.valueUsd, 0);
    parts.push(t.explained(Math.round((ok / total) * 100)));
  }
  const unnamed = s.provenance.unexplainedInflowsUsd;
  parts.push(unnamed >= 10 && unnamed / total >= 0.005 ? t.unnamed(m(unnamed * s.usdToFiat, f)) : t.noUnnamed);
  return { title: t.title, text: parts.join(" "), note: t.note };
}
