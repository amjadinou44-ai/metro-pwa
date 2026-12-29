# metro-pwa

PWA gratuite pour consulter les prochains passages de métro dans le monde avec des données publiques Transitous.

## Fonctionnalités

- Recherche de stations dans le monde via l’API Transitous.
- Filtre métro ou affichage de tous les transports.
- Prochains passages, retards, annulations, voies et perturbations.
- Horaires affichés dans le fuseau de la station.
- Favoris conservés localement sur l’appareil.
- Installation sur Samsung Galaxy depuis Chrome et fonctionnement hors ligne de l’interface.

## Lancer localement

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Ouvre ensuite `http://127.0.0.1:8080`.

## Tests

```bash
npm test
```

Aucun paquet npm n’est nécessaire.

## Données et usage

Les horaires et perturbations proviennent de [Transitous](https://transitous.org/api/) et de ses [sources ouvertes](https://transitous.org/sources/). Les données cartographiques appartiennent à [OpenStreetMap](https://www.openstreetmap.org/copyright).

Le projet est open source, sous licence MIT, et destiné à un usage non commercial. Le pied de page de l’application contient les attributions et un lien vers le dépôt pour le contact, conformément à la politique d’usage de Transitous. Les horaires peuvent ne pas être disponibles pour toutes les villes ; l’application affiche alors un message au lieu d’inventer des données.

## Installation sur Samsung

Après publication du site en HTTPS, ouvre-le dans Chrome sur le Samsung Galaxy, puis utilise **Installer l’application** ou **Ajouter à l’écran d’accueil**.
