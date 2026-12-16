# Les matinées des experts : archive d'écoute 2008-2021

Réécouter les samedis matin **Votre Jardin**, **Votre Maison** et **Votre Forme**
dans l'ordre de diffusion, de 6h à 10h.

La radio publie ces émissions en épisodes séparés, d'une heure chacun. Ce projet les
remet dans l'ordre pour retrouver la matinée telle qu'elle passait à l'antenne.

- **643 matinées**, de janvier 2008 à janvier 2021
- **2 244 tranches horaires**, avec la date, l'heure, l'émission, les experts et le sujet

## Ce que contient ce dépôt et ce qu'il ne contient pas

Ce dépôt **ne contient aucun fichier audio**. Il contient seulement :

- un index : dates, tranches horaires, titres, experts ;
- des liens vers les MP3 **hébergés par la radio elle-même**.

Quand vous écoutez, le son vient directement des serveurs officiels, et chaque écoute
est comptée pour la radio. Tous les droits sur les émissions appartiennent à la radio et
à leurs auteurs. Ce projet n'est **pas affilié** à la radio.

## Écouter

- **Sur le site** : choisissez un samedi, puis « Écouter la matinée ».
  Chaque samedi a sa propre adresse, à partager, par exemple `…/#2012-06-23`.
- **Sur Spotify** : la radio y a publié Votre Jardin (2008-2021) et Votre Maison
  (fin 2015-2021). Le site l'indique pour chaque tranche concernée.

## Participer : signaler une erreur ou un épisode manquant

Les corrections passent par les **Issues** de ce dépôt (onglet *Issues*, puis *New issue*) :

- **Épisode mal daté** : un épisode a parfois été publié quelques jours après sa diffusion.
- **Lien cassé** : l'épisode ne se lit plus.
- **Tranche manquante** : il manque une heure à un samedi.

Le site propose un lien « Signaler une erreur » sur chaque matinée, qui ouvre le
formulaire avec la date déjà remplie.

## Mettre à jour les données

Les données du site (`data/matinees.js`) sont générées à partir du classeur de travail :

```
python outils/build_site_data.py <classeur.xlsm> .
```

## Adresse du site

https://d7050-lab.github.io/matinees-experts/
