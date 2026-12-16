"use strict";

// Dépôt GitHub du projet, par exemple "pseudo/matinees-experts".
// Laissé vide, le lien « Signaler » renvoie vers le README.
const DEPOT = "d7050-lab/matinees-experts";

const D = window.MATINEES;
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet",
  "août", "septembre", "octobre", "novembre", "décembre"];
const $ = (s) => document.querySelector(s);
const audio = $("#audio");

const parDate = new Map(D.matinees.map((m) => [m.date, m]));
const annees = [...new Set(D.matinees.map((m) => m.date.slice(0, 4)))];

let anneeCourante = null;
let matineeCourante = null;
let enLecture = null;
let indexLecture = -1;

// ---------- utilitaires ----------
function url(ep) {
  if (typeof ep.u === "string") return ep.u;
  return D.base.replace("{show}", D.shows[ep.u[0]]).replace("{ep}", ep.u[1]);
}
function dateLongue(iso) {
  const [a, m, j] = iso.split("-").map(Number);
  return `samedi ${j}${j === 1 ? "er" : ""} ${MOIS[m - 1]} ${a}`;
}
function duree(s) {
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
}
function heure(h) {
  return h.replace(/^0/, "").replace("-0", " – ").replace("-", " – ");
}
function sansAccent(t) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
function echapper(t) {
  return t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function surSpotify(ep, date) {
  const s = D.spotify[ep.e];
  return s && date >= s.depuis ? s.id : null;
}
function lienSignaler(titre) {
  if (!DEPOT) return "https://github.com/";
  const q = new URLSearchParams({ title: titre, labels: "correction" });
  return `https://github.com/${DEPOT}/issues/new?${q}`;
}

// ---------- années ----------
function dessinerAnnees() {
  const nav = $("#annees");
  nav.innerHTML = annees.map((a) =>
    `<button type="button" data-a="${a}" aria-pressed="${a === anneeCourante}">${a}</button>`).join("");
  nav.onclick = (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    $("#q").value = "";
    const a = b.dataset.a;
    // le panneau suit l'année choisie (l'écoute en cours continue)
    if (matineeCourante && matineeCourante.date.startsWith(a)) choisirAnnee(a);
    else ouvrir(D.matinees.find((m) => m.date.startsWith(a)).date, false, false);
  };
}
function choisirAnnee(a) {
  anneeCourante = a;
  dessinerAnnees();
  dessinerCalendrier();
}

// ---------- calendrier ----------
function dessinerCalendrier() {
  const parMois = new Map();
  for (const m of D.matinees) {
    if (!m.date.startsWith(anneeCourante)) continue;
    const k = Number(m.date.slice(5, 7));
    if (!parMois.has(k)) parMois.set(k, []);
    parMois.get(k).push(m);
  }
  let html = "";
  for (const [k, liste] of parMois) {
    html += `<div class="mois"><h2>${MOIS[k - 1]} ${anneeCourante}</h2><div class="samedis">`;
    for (const m of liste) {
      const j = Number(m.date.slice(8));
      const points = m.eps.map((e) => `<i class="${e.e}"></i>`).join("");
      const lib = `${dateLongue(m.date)}, ${m.eps.length} tranche${m.eps.length > 1 ? "s" : ""}`;
      html += `<button type="button" class="samedi" data-d="${m.date}" aria-label="${lib}"
        aria-current="${matineeCourante && matineeCourante.date === m.date}">
        <span class="j">${j}</span><span class="points">${points}</span></button>`;
    }
    html += "</div></div>";
  }
  const cal = $("#calendrier");
  cal.innerHTML = html;
  cal.onclick = (ev) => {
    const b = ev.target.closest("[data-d]");
    if (b) ouvrir(b.dataset.d);
  };
}

// ---------- recherche ----------
const index = D.matinees.map((m) => ({
  m,
  texte: sansAccent([m.date, dateLongue(m.date),
    ...m.eps.map((e) => `${e.e} ${e.s} ${e.x}`)].join(" ")),
}));
function rechercher(q) {
  const mots = sansAccent(q).split(/\s+/).filter(Boolean);
  if (!mots.length) { dessinerCalendrier(); return; }
  const res = index.filter((i) => mots.every((w) => i.texte.includes(w))).slice(0, 200);
  const cal = $("#calendrier");
  if (!res.length) {
    cal.innerHTML = `<p class="info">Aucune matinée ne correspond à « ${echapper(q)} ».</p>`;
    return;
  }
  cal.innerHTML = `<p class="info">${res.length}${res.length === 200 ? "+" : ""} matinée(s)</p><div class="resultats">` +
    res.map(({ m }) => {
      const sujets = [...new Set(m.eps.map((e) => e.s).filter(Boolean))].join(" · ") ||
        m.eps.map((e) => e.e).join(", ");
      return `<button type="button" class="resultat" data-d="${m.date}">
        <span class="d">${m.date}</span><span>${echapper(sujets)}</span></button>`;
    }).join("") + "</div>";
}
$("#q").addEventListener("input", (ev) => rechercher(ev.target.value.trim()));

// ---------- lecteur ----------
// matineeCourante : celle affichée dans le panneau.
// enLecture / indexLecture : celle qu'on écoute (peut être différente :
// on peut parcourir le calendrier sans couper le son).
function ouvrir(date, lancer = false, clic = true) {
  const m = parDate.get(date);
  if (!m) return;
  matineeCourante = m;
  if (history.replaceState) history.replaceState(null, "", `#${date}`);
  if (date.slice(0, 4) !== anneeCourante && !$("#q").value) choisirAnnee(date.slice(0, 4));
  else document.querySelectorAll(".samedi").forEach((b) =>
    b.setAttribute("aria-current", String(b.dataset.d === date)));
  dessinerLecteur();
  dessinerBarre();
  if (lancer) jouer(0, m);
  // sur téléphone, la matinée s'ouvre en plein écran par-dessus le calendrier
  if (clic && surTelephone()) ouvrirFeuille();
}

function dessinerLecteur() {
  const m = matineeCourante;
  const ici = enLecture === m;
  const idx = ici ? indexLecture : -1;
  const total = m.eps.reduce((s, e) => s + e.d, 0);
  const tranches = m.eps.map((e, i) => {
    const sp = surSpotify(e, m.date);
    return `<li class="tranche${i === idx ? " joue" : ""}" data-i="${i}">
      <span class="barre ${e.e}"></span>
      <div>
        <div class="h">${heure(e.h)} · Votre ${e.e}</div>
        ${e.s ? `<div class="s">${echapper(e.s)}</div>` : ""}
        <div class="x">${echapper(e.x)}</div>
        <div class="ext">${sp ? `<a href="https://open.spotify.com/show/${sp}" target="_blank" rel="noopener">Aussi sur Spotify</a>` : ""}<a href="${url(e)}" target="_blank" rel="noopener" title="Fichier officiel de la radio">Source</a></div>
      </div>
      <span class="duree">${duree(e.d)}</span>
    </li>`;
  }).join("");
  const attendu = Number(m.date.slice(0, 4)) >= 2017 ? 3 : 4;
  const manque = m.eps.length < attendu
    ? `<p class="manque">Il manque ${attendu - m.eps.length} tranche(s) ce samedi-là. Vous les avez ? <a href="${lienSignaler(`Tranche manquante : ${m.date}`)}" target="_blank" rel="noopener">Signalez-le</a>.</p>` : "";
  $("#lecteur").innerHTML = `
    <button type="button" class="fermer" id="fermer">← Calendrier</button>
    <h2>${dateLongue(m.date)}</h2>
    <p class="sous">${m.eps.length} tranche${m.eps.length > 1 ? "s" : ""} · ${duree(total)}</p>
    <div class="actions">
      <button type="button" class="btn" id="tout">${libelleTout()}</button>
      <a class="btn leger" href="${lienSignaler(`Correction : ${m.date}`)}" target="_blank" rel="noopener">Signaler une erreur</a>
    </div>
    <ol class="tranches">${tranches}</ol>
    ${manque}`;
  $("#fermer").onclick = fermerFeuille;
  $("#tout").onclick = () => {
    if (enLecture !== matineeCourante) jouer(0, matineeCourante);
    else if (audio.paused) audio.play();
    else audio.pause();
  };
  $("#lecteur .tranches").onclick = (ev) => {
    if (ev.target.closest("a")) return;
    const li = ev.target.closest("[data-i]");
    if (li) jouer(Number(li.dataset.i), matineeCourante);
  };
}

function libelleTout() {
  if (enLecture !== matineeCourante) return "Écouter la matinée";
  return audio.paused ? "Reprendre" : "Pause";
}

// Barre d'écoute en bas de page : l'élément audio n'en bouge jamais,
// donc la lecture continue pendant qu'on parcourt le calendrier.
function dessinerBarre() {
  const barre = $("#barre-ecoute");
  if (!enLecture) { barre.hidden = true; document.body.classList.remove("avec-barre"); return; }
  const e = enLecture.eps[indexLecture];
  $("#barre-quoi").textContent =
    `${dateLongue(enLecture.date)} · ${heure(e.h)} · Votre ${e.e}`;
  const visible = enLecture === matineeCourante &&
    (!surTelephone() || document.body.classList.contains("feuille-ouverte"));
  $("#barre-revenir").hidden = visible;
  barre.hidden = false;
  document.body.classList.add("avec-barre");
}
$("#barre-revenir").onclick = () => { if (enLecture) ouvrir(enLecture.date); };

// ---------- feuille plein écran (téléphone) ----------
function surTelephone() {
  return window.matchMedia("(max-width: 860px)").matches;
}
function ouvrirFeuille() {
  document.body.classList.add("feuille-ouverte");
  $("#lecteur").scrollTop = 0;
  dessinerBarre();
}
function fermerFeuille() {
  document.body.classList.remove("feuille-ouverte");
  dessinerBarre();
  // ramène le samedi choisi en vue dans le calendrier
  const b = document.querySelector('.samedi[aria-current="true"]');
  if (b) b.scrollIntoView({ block: "center" });
}
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") fermerFeuille(); });
window.addEventListener("resize", dessinerBarre);

function jouer(i, m) {
  if (!m || i >= m.eps.length) {
    enLecture = null; indexLecture = -1;
    dessinerBarre(); if (matineeCourante) dessinerLecteur();
    return;
  }
  enLecture = m;
  indexLecture = i;
  audio.src = url(m.eps[i]);
  audio.play().catch(() => {});
  dessinerBarre();
  dessinerLecteur();
}
audio.addEventListener("ended", () => jouer(indexLecture + 1, enLecture));
const majBouton = () => { const b = $("#tout"); if (b) b.textContent = libelleTout(); };
audio.addEventListener("play", majBouton);
audio.addEventListener("pause", majBouton);

// ---------- « il y a N ans » ----------
function plusProche(cible) {
  let best = null, ecart = Infinity;
  for (const m of D.matinees) {
    const e = Math.abs(new Date(m.date) - cible);
    if (e < ecart) { ecart = e; best = m; }
  }
  return ecart <= 14 * 864e5 ? best : null;
}
function dessinerIlYa(n) {
  const auj = new Date();
  const premier = Number(annees[0]);
  const dernier = Number(annees[annees.length - 1]);
  const choix = [];
  for (let k = auj.getFullYear() - dernier; k <= auj.getFullYear() - premier; k++) if (k > 0) choix.push(k);
  if (!choix.length) return;
  if (!choix.includes(n)) n = choix.includes(10) ? 10 : choix[0];
  const cible = new Date(auj);
  cible.setFullYear(auj.getFullYear() - n);
  const m = plusProche(cible);
  const opts = choix.map((k) => `<option value="${k}"${k === n ? " selected" : ""}>${k} ans</option>`).join("");
  $("#ilya").innerHTML = `
    <div><div class="lib">Ce samedi, il y a <select id="n" aria-label="Nombre d'années">${opts}</select></div>
    <strong>${m ? dateLongue(m.date) : "pas de matinée à cette date"}</strong></div>
    ${m ? `<button type="button" class="btn" id="ilya-go">Écouter</button>` : ""}`;
  $("#n").onchange = (ev) => {
    const choisie = dessinerIlYa(Number(ev.target.value));
    // le panneau affiche la matinée suggérée (l'écoute en cours continue)
    if (choisie) { $("#q").value = ""; ouvrir(choisie.date, false, false); }
  };
  if (m) $("#ilya-go").onclick = () => ouvrir(m.date, true);
  return m;
}

// ---------- démarrage ----------
$("#q").value = ""; // le navigateur peut restaurer une ancienne recherche
$("#lien-issues").href = DEPOT ? `https://github.com/${DEPOT}/issues` : "https://github.com/";
const suggere = dessinerIlYa(10);
const depuisLien = location.hash.slice(1);
const depart = parDate.has(depuisLien) ? depuisLien : (suggere ? suggere.date : D.matinees[0].date);
choisirAnnee(depart.slice(0, 4));
ouvrir(depart, false, false);
