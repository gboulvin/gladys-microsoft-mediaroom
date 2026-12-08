# Microsoft Mediaroom

Pilotez vos décodeurs TV Mediaroom depuis Gladys : marche/arrêt, chaîne, touches de télécommande et état de lecture. Tout reste sur votre réseau local.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Microsoft Mediaroom** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'adresse IPv4 fixe de chaque décodeur dans **Décodeurs** (séparées par des virgules). Le bouton **Chercher les décodeurs** écoute 15 secondes les décodeurs qui s'annoncent et liste leurs adresses.

Le pilotage utilise le port TCP 8082 du décodeur. L'état (marche, lecture) vient des messages multicast envoyés par les décodeurs (239.255.255.250, UDP 8082) : ils doivent atteindre le conteneur, donc lancez-le sur le réseau hôte si l'état reste inconnu. Le pilotage fonctionne sans eux.

## Utilisation

Allez dans **Intégrations > Microsoft Mediaroom > Découverte** et ajoutez les décodeurs. Chacun a : **Alimentation**, **Chaîne** (0-999), un **État de lecture** en lecture seule (veille, direct, enregistrement, différé, arrêté) et un bouton par touche (flèches, OK, retour, menu, guide, info, chaîne et volume, lecture/pause, stop, retour rapide, avance rapide, enregistrer). La télécommande Mediaroom n'a qu'une touche marche/arrêt : l'intégration ne l'envoie que si l'état connu diffère.

## Scènes et tableaux de bord

- **Déclencheur** _État de lecture modifié_ : se déclenche quand un décodeur change d'état, avec des filtres sur le décodeur et le nouvel état, et les variables `state` et `previous`.
- **Actions** _Appuyer sur une touche_, _Changer de chaîne_, _Allumer ou éteindre un décodeur_.
- **Widget** _Décodeurs TV_ : état de chaque décodeur et bouton marche/arrêt.

## Aide

Posez la question sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-microsoft-mediaroom/issues).
