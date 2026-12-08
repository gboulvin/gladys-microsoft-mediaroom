# Microsoft Mediaroom

Steuern Sie Mediaroom-TV-Receiver aus Gladys: Ein/Aus, Programm, Fernbedienungstasten und Wiedergabestatus. Alles bleibt in Ihrem Heimnetz.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Microsoft Mediaroom** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und tragen Sie die feste IPv4-Adresse jeder Set-Top-Box unter **Set-Top-Boxen** ein (durch Kommas getrennt). Die Schaltfläche **Set-Top-Boxen suchen** lauscht 15 Sekunden auf sich meldende Boxen und listet deren Adressen auf.

Die Steuerung nutzt TCP-Port 8082 der Box. Der Status (Ein, Wiedergabe) stammt aus den Multicast-Meldungen der Boxen (239.255.255.250, UDP 8082): Sie müssen den Container erreichen, starten Sie ihn daher im Host-Netzwerk, wenn der Status unbekannt bleibt. Die Steuerung funktioniert auch ohne sie.

## Verwendung

Gehen Sie zu **Integrationen > Microsoft Mediaroom > Erkennung** und fügen Sie die Boxen hinzu. Jede Box hat: **Strom**, **Programm** (0-999), einen schreibgeschützten **Wiedergabestatus** (Standby, Live, Aufnahme, Timeshift, Gestoppt) und eine Taste je Fernbedienungstaste (Pfeile, OK, Zurück, Menü, Programmführer, Info, Programm und Lautstärke, Wiedergabe/Pause, Stopp, Zurück- und Vorspulen, Aufnehmen). Die Mediaroom-Fernbedienung hat nur eine Ein/Aus-Taste: Die Integration sendet sie nur, wenn der bekannte Zustand abweicht.

## Szenen und Dashboards

- **Auslöser** _Wiedergabestatus geändert_: wird ausgelöst, wenn eine Box ihren Status wechselt, mit Filtern für Box und neuen Status sowie den Variablen `state` und `previous`.
- **Aktionen** _Fernbedienungstaste drücken_, _Programm wählen_, _Set-Top-Box ein- oder ausschalten_.
- **Widget** _Set-Top-Boxen_: Status jeder Box und eine Ein/Aus-Taste.

## Hilfe

Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-microsoft-mediaroom/issues).
