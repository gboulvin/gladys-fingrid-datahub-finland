# Fingrid / Datahub Finland

Stündlicher Stromverbrauch finnischer Zählpunkte, gelesen über den Fingrid-Open-Data-Dienst (Datahub-Messdaten).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Fingrid / Datahub Finland** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Erstellen Sie ein kostenloses Konto im [Fingrid-Open-Data-Portal](https://data.fingrid.fi/en/instructions), abonnieren Sie die API und kopieren Sie Ihren API-Schlüssel. Tragen Sie im Tab **Konfiguration** der Integration ein:

- **API-Schlüssel**: Ihr Fingrid-Schlüssel (als Geheimnis gespeichert, nur an Fingrid gesendet);
- **Datensatznummer**: standardmäßig `358`, der stündliche Verbrauch nach Kundentyp; jeder andere stündliche Verbrauchsdatensatz funktioniert;
- **Aktualisierungsintervall**: standardmäßig eine Stunde (die Daten ändern sich etwa einmal täglich).

Mit **Fingrid-Verbindung testen** prüfen Sie den Schlüssel.

## Verwendung

Öffnen Sie den Tab **Erkennung** und fügen Sie das Gerät **Fingrid consumption** hinzu. Es hat zwei Merkmale in kWh: den Verbrauch der **zuletzt veröffentlichten Stunde** und der **24 Stunden**, die dort enden. Fingrid veröffentlicht mit etwa vier Tagen Verzögerung: Jeder Wert trägt den Zeitstempel seiner eigenen Stunde, die Verlaufsdiagramme bleiben also korrekt.

## Szenen und Dashboards

- **Auslöser**: _Neue Verbrauchsdaten_ (eine neuere Stunde wurde veröffentlicht; Variablen: Verbrauch in kWh und Beginn der Stunde) und _Fingrid nicht erreichbar_ (Schlüssel, Kontingent, Netz; einmal pro Ausfall; Variable: der Fehler).
- **Aktion**: _Verbrauch aktualisieren_ fragt Fingrid jetzt ab und gibt die letzte Stunde und die letzten 24 Stunden (kWh) an die folgenden Aktionen weiter.
- **Widget**: _Finnischer Verbrauch_ zeigt beide Werte live, den Verbindungsstatus, den Zeitpunkt der neuesten Daten und einen Aktualisierungsknopf.

## Einschränkungen

Der Open-Data-Dienst veröffentlicht **aggregierte** Daten (nach Kundentyp, Nutzergruppe ...), nicht die Messwerte Ihres eigenen Zählers: Einzelne Zählpunkte bleiben im Datahub-Kundenportal, das keine öffentliche API hat. Liefert ein Datensatz mehrere Zeilen pro Stunde, werden sie addiert. Fingrid erlaubt eine Anfrage alle zwei Sekunden und 10.000 pro Tag und Schlüssel. Nur in Finnland verfügbar.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-fingrid-datahub-finland/issues).
