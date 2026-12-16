"use strict";

// ---------- Réglages ----------

const SEUILS_CONFIANCE = { elevee: 80, moyenne: 50 }; // en pourcentage
const TAILLE_MAX_MO = 20; // à garder égal à TAILLE_MAX_MO côté serveur
const COTE_MAX_PX = 2048;
const QUALITE_JPEG = 0.85;
const HISTORIQUE_MAX = 12;
const FORMATS_IMPORT = ["image/jpeg", "image/png", "image/webp"];

// ---------- État ----------

const $ = (id) => document.getElementById(id);
const dialogue = $("webcam");
const video = $("webcam-video");

let courante = null; // analyse affichée : { jpeg, url, resultat }
let historique = []; // de la plus récente à la plus ancienne
let requete = null; // AbortController de l'analyse en cours
let occupe = false;
let flux = null; // flux de la webcam
let actionErreur = null;

// ---------- Affichage ----------

function afficherEtat(etat) {
  $("page").dataset.etat = etat;
  for (const id of ["chargement", "erreur", "resultat"]) $(id).hidden = id !== etat;
  $("intro").hidden = etat !== "accueil";
  $("apercu").hidden = !courante || etat === "accueil";

  const encore = etat === "resultat";
  $("texte-photo").textContent = encore ? "Prendre une autre photo" : "Prendre une photo";
  $("texte-importer").textContent = encore ? "Importer une autre image" : "Importer une image";
}

function definirOccupe(valeur) {
  occupe = valeur;
  for (const bouton of document.querySelectorAll(".actions button, #historique button")) {
    bouton.disabled = valeur;
  }
}

function annoncer(texte) {
  $("annonce").textContent = texte;
}

function montrer(titre, carte) {
  titre.focus({ preventScroll: true });
  carte.scrollIntoView({ block: "nearest" });
}

function afficherErreur(titre, message, action) {
  $("erreur-titre").textContent = titre;
  $("erreur-texte").textContent = message;
  actionErreur = action?.executer ?? null;
  $("btn-erreur").hidden = !action;
  $("btn-erreur").textContent = action?.texte ?? "";
  afficherEtat("erreur");
  afficherHistorique();
  annoncer(`${titre}. ${message}`);
  montrer($("erreur-titre"), $("erreur"));
}

const proposerImport = { texte: "Importer une image", executer: () => $("fichier-import").click() };

function refuserImage(message) {
  definirCourante(null);
  afficherErreur("Image non utilisable", message);
}

function refuserCamera(message) {
  definirCourante(null);
  afficherErreur("Caméra indisponible", message, proposerImport);
}

function niveauConfiance(pourcentage) {
  if (pourcentage >= SEUILS_CONFIANCE.elevee) return { texte: "Élevée", couleur: "var(--elevee)" };
  if (pourcentage >= SEUILS_CONFIANCE.moyenne) return { texte: "Moyenne", couleur: "var(--moyenne)" };
  return { texte: "Faible", couleur: "var(--faible)" };
}

function afficherResultat(analyse) {
  definirCourante(analyse);
  const { description, confiance, lien_google: lien } = analyse.resultat;
  const pourcentage = Math.round(confiance * 100);
  const niveau = niveauConfiance(pourcentage);
  const texte = description || "Aucun élément n'a pu être identifié sur cette image.";

  $("description").textContent = texte;
  $("apercu-image").alt = description || "Image analysée, contenu non identifié";
  $("btn-copier").hidden = !description;
  $("btn-copier").textContent = "Copier";

  $("confiance").style.setProperty("--niveau", niveau.couleur);
  $("confiance-niveau").textContent = niveau.texte;
  $("confiance-valeur").textContent = `${pourcentage} %`;
  $("jauge").setAttribute("aria-valuenow", pourcentage);
  $("jauge").setAttribute("aria-valuetext", `${pourcentage} %, ${niveau.texte}`);
  $("jauge").firstElementChild.style.width = `${pourcentage}%`;
  $("confiance-alerte").hidden = pourcentage >= SEUILS_CONFIANCE.moyenne;

  $("lien-google").hidden = !lien;
  $("sans-lien").hidden = Boolean(lien);
  if (lien) $("lien-google").href = lien;
  else $("lien-google").removeAttribute("href");

  afficherEtat("resultat");
  afficherHistorique();
  annoncer(`Analyse terminée. ${texte} Confiance ${niveau.texte}, ${pourcentage} %.`);
  montrer($("resultat-titre"), $("resultat"));
}

// ---------- Historique (en mémoire dans la page) ----------

// Libère la mémoire d'une image qui n'est plus affichée nulle part.
function liberer(analyse) {
  if (analyse && analyse !== courante && !historique.includes(analyse)) {
    URL.revokeObjectURL(analyse.url);
  }
}

function definirCourante(analyse) {
  const precedente = courante;
  courante = analyse;
  if (analyse) $("apercu-image").src = analyse.url;
  if (precedente !== analyse) liberer(precedente);
}

function ajouterHistorique(analyse) {
  const toutes = [analyse, ...historique];
  historique = toutes.slice(0, HISTORIQUE_MAX);
  toutes.slice(HISTORIQUE_MAX).forEach(liberer);
}

function afficherHistorique() {
  $("historique").hidden = historique.length === 0;
  $("vignettes").replaceChildren(...historique.map((analyse) => {
    const image = document.createElement("img");
    image.src = analyse.url;
    image.alt = "";
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.disabled = occupe;
    bouton.setAttribute("aria-label", `Revoir : ${analyse.resultat.description || "image non identifiée"}`);
    if (analyse === courante) bouton.setAttribute("aria-current", "true");
    bouton.append(image);
    bouton.addEventListener("click", () => afficherResultat(analyse));
    const element = document.createElement("li");
    element.append(bouton);
    return element;
  }));
}

function effacerHistorique() {
  const anciennes = historique;
  historique = [];
  anciennes.forEach(liberer);
  afficherHistorique();
  annoncer("Historique effacé.");
  $("btn-photo").focus();
}

// ---------- Préparation de l'image ----------

// Réduit l'image et la convertit en JPEG. Le navigateur applique l'orientation.
function versJpeg(source, largeur, hauteur) {
  const echelle = Math.min(1, COTE_MAX_PX / Math.max(largeur, hauteur));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(largeur * echelle));
  canvas.height = Math.max(1, Math.round(hauteur * echelle));
  const dessin = canvas.getContext("2d");
  dessin.fillStyle = "#fff"; // fond des images transparentes
  dessin.fillRect(0, 0, canvas.width, canvas.height);
  dessin.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("conversion impossible"))),
      "image/jpeg",
      QUALITE_JPEG,
    );
  });
}

async function traiterFichier(fichier, formats) {
  if (!fichier || occupe) return;
  if (formats && !formats.includes(fichier.type)) {
    refuserImage("Ce format n'est pas pris en charge. Choisissez une image JPEG, PNG ou WebP.");
    return;
  }
  if (fichier.size > TAILLE_MAX_MO * 1024 * 1024) {
    refuserImage(`L'image dépasse ${TAILLE_MAX_MO} Mo. Essayez une image plus légère.`);
    return;
  }

  definirOccupe(true);
  const url = URL.createObjectURL(fichier);
  let jpeg = null;
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    jpeg = await versJpeg(image, image.naturalWidth, image.naturalHeight);
  } catch {
    // Fichier abîmé ou format illisible : message ci-dessous.
  } finally {
    URL.revokeObjectURL(url);
    definirOccupe(false);
  }
  if (jpeg) await analyser({ jpeg, url: URL.createObjectURL(jpeg), resultat: null });
  else refuserImage("Cette image n'a pas pu être ouverte. Essayez-en une autre, en JPEG, PNG ou WebP.");
}

// ---------- Analyse ----------

async function analyser(analyse) {
  const controleur = new AbortController();
  requete = controleur;
  definirCourante(analyse);
  $("apercu-image").alt = "Image en cours d'analyse";
  definirOccupe(true);
  afficherEtat("chargement");
  annoncer("Analyse en cours…");
  $("btn-annuler").focus({ preventScroll: true });

  let erreur = null;
  try {
    const corps = new FormData();
    corps.append("image", analyse.jpeg, "image.jpg");
    const reponse = await fetch("/api/analyser", {
      method: "POST",
      body: corps,
      signal: controleur.signal,
    });
    const donnees = await reponse.json().catch(() => null);
    if (reponse.ok && donnees) analyse.resultat = donnees;
    else erreur = donnees?.detail || "Un problème est survenu. Réessayez dans un instant.";
  } catch {
    erreur = "La connexion au serveur a échoué. Vérifiez votre connexion, puis réessayez.";
  }

  if (controleur.signal.aborted) return; // déjà traité par annuler()
  requete = null;
  definirOccupe(false);
  if (erreur) {
    afficherErreur("L'analyse n'a pas abouti", erreur, {
      texte: "Réessayer",
      executer: () => analyser(analyse),
    });
  } else {
    ajouterHistorique(analyse);
    afficherResultat(analyse);
  }
}

function annuler() {
  requete?.abort();
  requete = null;
  definirOccupe(false);
  definirCourante(null);
  afficherEtat("accueil");
  afficherHistorique();
  annoncer("Analyse annulée.");
  $("btn-photo").focus();
}

// ---------- Prise de photo ----------

function prendrePhoto() {
  // Téléphone et tablette : appareil photo natif, qui marche aussi sans HTTPS.
  if (matchMedia("(pointer: coarse)").matches) $("fichier-photo").click();
  else ouvrirWebcam();
}

async function ouvrirWebcam() {
  if (!navigator.mediaDevices?.getUserMedia) {
    refuserCamera("Le navigateur bloque la caméra à cette adresse. Importez plutôt une image.");
    return;
  }
  $("btn-capturer").disabled = true;
  dialogue.showModal();
  try {
    const nouveauFlux = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1920 } },
    });
    if (!dialogue.open) { // fenêtre fermée pendant la demande d'accès
      nouveauFlux.getTracks().forEach((piste) => piste.stop());
      return;
    }
    flux = nouveauFlux;
    video.srcObject = flux;
    await video.play();
    $("btn-capturer").disabled = false;
    $("btn-capturer").focus();
  } catch (e) {
    if (!dialogue.open) return;
    fermerWebcam();
    const messages = {
      NotAllowedError: "L'accès à la caméra a été refusé. Autorisez-le dans le navigateur, ou importez une image.",
      NotFoundError: "Aucune caméra n'a été trouvée sur cet appareil. Importez plutôt une image.",
    };
    refuserCamera(messages[e.name]
      ?? "La caméra ne répond pas. Fermez les applications qui l'utilisent, ou importez une image.");
  }
}

function arreterFlux() {
  flux?.getTracks().forEach((piste) => piste.stop());
  flux = null;
  video.srcObject = null;
}

function fermerWebcam() {
  arreterFlux();
  if (dialogue.open) dialogue.close();
}

async function capturer() {
  if (!video.videoWidth) return;
  $("btn-capturer").disabled = true; // évite un double clic
  const capture = versJpeg(video, video.videoWidth, video.videoHeight);
  fermerWebcam();
  try {
    const jpeg = await capture;
    await analyser({ jpeg, url: URL.createObjectURL(jpeg), resultat: null });
  } catch {
    refuserImage("La photo n'a pas pu être enregistrée. Reprenez-la.");
  }
}

// ---------- Copie ----------

async function copierDescription() {
  const texte = $("description").textContent;
  let copie = false;
  try {
    await navigator.clipboard.writeText(texte);
    copie = true;
  } catch {
    // Sans HTTPS (téléphone sur le Wi-Fi local), seule cette méthode fonctionne.
    const zone = document.createElement("textarea");
    zone.value = texte;
    zone.readOnly = true;
    zone.style.cssText = "position:fixed;top:0;opacity:0";
    document.body.append(zone);
    zone.select();
    copie = document.execCommand("copy");
    zone.remove();
    $("btn-copier").focus({ preventScroll: true });
  }
  const message = copie ? "Copié !" : "Copie impossible";
  $("btn-copier").textContent = message;
  annoncer(message);
  setTimeout(() => { $("btn-copier").textContent = "Copier"; }, 2000);
}

// ---------- Évènements ----------

$("btn-photo").addEventListener("click", prendrePhoto);
$("btn-importer").addEventListener("click", () => $("fichier-import").click());
$("btn-annuler").addEventListener("click", annuler);
$("btn-erreur").addEventListener("click", () => actionErreur?.());
$("btn-copier").addEventListener("click", copierDescription);
$("btn-effacer").addEventListener("click", effacerHistorique);
$("btn-capturer").addEventListener("click", capturer);
$("btn-fermer").addEventListener("click", fermerWebcam);
dialogue.addEventListener("close", arreterFlux); // touche Échap comprise

// La photo native peut être en HEIC : on laisse le navigateur tenter de la lire.
for (const [id, formats] of [["fichier-photo", null], ["fichier-import", FORMATS_IMPORT]]) {
  $(id).addEventListener("change", (e) => {
    const fichier = e.target.files[0];
    e.target.value = ""; // permet de rechoisir le même fichier
    traiterFichier(fichier, formats);
  });
}

// Glisser-déposer, en bonus sur ordinateur
addEventListener("dragover", (e) => {
  e.preventDefault();
  document.body.classList.toggle("depot", !occupe && !dialogue.open);
});
addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) document.body.classList.remove("depot");
});
addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("depot");
  if (!dialogue.open) traiterFichier(e.dataTransfer.files[0], FORMATS_IMPORT);
});
