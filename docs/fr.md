# Fingrid / Datahub Finland

Consommation électrique horaire des compteurs finlandais, lue via le service Fingrid Open Data (données de comptage Datahub).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Fingrid / Datahub Finland** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Créez un compte gratuit sur le [portail Fingrid Open Data](https://data.fingrid.fi/en/instructions), abonnez-vous à l'API et copiez votre clé d'API. Dans l'onglet **Configuration** de l'intégration, renseignez :

- **Clé d'API** : votre clé Fingrid (stockée comme secret, envoyée uniquement à Fingrid) ;
- **Numéro du jeu de données** : `358` par défaut, la consommation horaire par type de client ; tout autre jeu de consommation horaire convient ;
- **Intervalle de rafraîchissement** : une heure par défaut (les données changent environ une fois par jour).

Le bouton **Tester la connexion à Fingrid** vérifie la clé.

## Utilisation

Ouvrez l'onglet **Découverte** et ajoutez l'appareil **Fingrid consumption**. Il a deux caractéristiques, en kWh : la consommation de la **dernière heure publiée** et celle des **24 heures** se terminant là. Fingrid publie avec environ quatre jours de retard : chaque valeur est datée de sa propre heure, les courbes d'historique restent donc justes.

## Scènes et tableaux de bord

- **Déclencheurs** : _Nouvelles données de consommation_ (une heure plus récente est publiée ; variables : consommation en kWh et début de l'heure) et _Fingrid injoignable_ (clé invalide, quota, réseau ; émis une fois par panne ; variable : l'erreur).
- **Action** : _Rafraîchir la consommation_ interroge Fingrid maintenant et renvoie la dernière heure et les 24 dernières heures (kWh) aux actions suivantes.
- **Widget** : _Consommation finlandaise_ affiche les deux valeurs en direct, l'état de la connexion, l'heure de la dernière donnée et un bouton de rafraîchissement.

## Limites

Le service Open Data publie des données **agrégées** (par type de client, groupe d'utilisateurs...), pas les relevés de votre propre compteur : les points de comptage individuels restent dans le portail client Datahub, qui n'a pas d'API publique. Quand un jeu renvoie plusieurs lignes par heure, elles sont additionnées. Fingrid autorise une requête toutes les deux secondes et 10 000 par jour et par clé. Disponible en Finlande uniquement.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-fingrid-datahub-finland/issues).
