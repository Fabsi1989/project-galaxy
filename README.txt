PROJECT GALAXY – Version 0.1.0
================================

START
1. ZIP-Datei entpacken.
2. index.html mit einem aktuellen Browser (Chrome, Edge, Firefox) öffnen.
3. Das Spiel läuft lokal im Browser.

ENTHALTEN
- Planetare Übersicht mit Ressourcenstatus
- Echtzeit-Produktion und Offline-Fortschritt (bis max. 24 Stunden)
- Gebäudeausbau mit Ressourcen-Kosten
- Energieversorgung und Produktionsdrosselung
- Forschung
- Raumschiffwerft und Hangar
- Galaxie mit friedlichen, neutralen und feindlichen NPCs
- Sofortige Testmissionen mit einfacher Kampfauflösung
- Lokale Speicherung über LocalStorage

HINWEISE ZU 0.1
- Bau- und Forschungszeiten sind aktuell vereinfacht und sofort abgeschlossen.
- Missionen und Kämpfe sind Prototyp-Mechaniken, noch ohne Flugzeiten oder echte Flotten-KI.
- Spielstand wird in diesem Browser auf diesem Gerät gespeichert.
- Für echtes Multiplayer ist später ein Server mit Datenbank und serverseitiger Spielzeit-/Kampfberechnung nötig.
- Bilder werden von Unsplash geladen; für die Anzeige ist Internet erforderlich. Das restliche Spiel funktioniert lokal.

Nächste sinnvolle Ausbaustufe: 0.2 mit Bauwarteschlange, Timern, Missionsflugzeiten, Kampfberichten und besseren Planeten-/Galaxieansichten.


PWA / SMARTPHONE-INSTALLATION
=============================
PROJECT GALAXY ist jetzt als installierbare Web-App vorbereitet.

WICHTIG: Für die Installation und Offline-Funktion muss das Projekt über eine HTTPS-Adresse
oder localhost bereitgestellt werden. Das Öffnen von index.html direkt aus der Dateien-App
reicht für die PWA-Installation nicht aus.

iPhone:
1. Projekt auf einen HTTPS-Webhost hochladen.
2. Die Spieladresse in Safari öffnen.
3. Teilen -> Zum Home-Bildschirm.
4. "Als Web-App öffnen" aktivieren, falls angezeigt, dann Hinzufügen.

Android:
1. Projekt auf einen HTTPS-Webhost hochladen.
2. Die Spieladresse in Chrome öffnen.
3. Menü -> App installieren / Zum Startbildschirm hinzufügen.

Die Spielstände werden weiterhin lokal im Browser gespeichert. Für Synchronisierung
zwischen mehreren Geräten und späteren Multiplayer ist ein Backend erforderlich.
