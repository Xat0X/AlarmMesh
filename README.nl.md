# AlarmMesh voor Home Assistant

**Als de watermelder onder je vaatwasser vannacht afgaat, wie krijgt dan een bericht?** En weet die persoon meteen waar het lek zit?

Met AlarmMesh kun je dat vooraf nakijken. Je kiest een melder en ziet welke telefoons een melding zouden krijgen, welke sirenes zouden meeklinken en welke acties uitstaan. Bij een echt alarm tik je op de melding om het incident te openen.

[AlarmMesh installeren](https://my.home-assistant.io/redirect/hacs_repository/?owner=Xat0X&repository=AlarmMesh&category=integration) · [Ondersteunde toestellen](docs/device-research.md) · [English](README.md)

![Woning met vijftien melders op drie verdiepingen en snelkoppelingen naar Stille oefening, Telefoons en Onderhoud.](assets/screenshots/woning.png)

*Een gesimuleerde woning in [0.1.3-beta.30](https://github.com/Xat0X/AlarmMesh/releases/tag/0.1.3-beta.30). De stabiele versie kan andere schermen en functies hebben.*

## Kijk even mee in deze woning

### 1. Wie hoort het als de droogkast een hittealarm meldt?

Open **Woning → Stille oefening** en kies de hittemelder in de wasruimte. In dit voorbeeld krijgen Steven en Noor allebei een melding en blijven de andere sirenes stil. De oefening speelt zich volledig op het scherm af. Er gaat geen bericht naar een gsm en er vertrekt geen opdracht naar een sirene of kraan.

### 2. Wat als er tegelijk een lek in de keuken is?

**Woning** zet beide meldingen bovenaan. Tik op het hittealarm om de bron in de wasruimte te bekijken. Het keukenlek blijft apart bereikbaar. Als de lekdetector geen verbinding meer heeft, blijft het lek open tot de detector opnieuw droog meldt.

### 3. Wat is er precies gebeurd?

Zoek in **Logboek** op de naam van de vaatwasser. Je ziet wanneer de melder water en daarna weer een droge toestand doorgaf. De lijst toont 100 gebeurtenissen per pagina. Zoeken en filteren werkt ook in de oudere bewaarde gebeurtenissen.

<img src="assets/screenshots/oefening.png" width="31%" alt="De stille oefening toont de twee gekozen telefoons voor de hittemelder."> <img src="assets/screenshots/alarmen.png" width="31%" alt="Een hittealarm in de wasruimte en een lek in de keuken staan onder elkaar in het overzicht."> <img src="assets/screenshots/logboek.png" width="31%" alt="Het logboek toont de lek- en droogmelding van de vaatwasser.">

## Kies wat bij jouw woning past

| Wat wil je doen? | Waar begin je? |
| --- | --- |
| Melders van verschillende merken samen bekijken | **Melders → Per ruimte** toont rook, koolmonoxide (CO), hitte, brandbaar gas, waterlekkage, hoog water en handmatige alarmknoppen. Je kunt starten met één ondersteunde melder. |
| Een ander gezinslid waarschuwen voor een lek dan voor een hittealarm | Open **Alarmgroepen** en kies per groep de telefoons. Alle rookgroepen delen één telefoonlijst. Voor de overige alarmsoorten kun je ook standaardtelefoons kiezen voor melders zonder groep. |
| Op je gsm meteen herkennen welke melder het is | Voeg bij **Melders → Tekst op telefoon** bijvoorbeeld “Achter de wasmachine, naast de afvoer” toe. Via **Telefoons** kun je gevoelige details op het vergrendelscherm verbergen. |
| Een geluid kiezen en beluisteren | Ga naar **Telefoons → Per alarm** of **Per telefoon**. Kies een geluid op iPhone of controleer het meldingskanaal op Android. **Geluid testen** stuurt na bevestiging een echte testmelding naar het gekozen toestel. Die kan luid zijn. |
| Andere sirenes laten meeklinken | Kies bij een rook- of hittegroep welke ondersteunde sirenes mogen meedoen. Bij rook kun je ook Home Assistant-scripts kiezen. |
| Een waterkraan laten sluiten | Selecteer in de waterlekgroep een geschikte waterkraan. Bij herstel opent AlarmMesh de kraan nooit automatisch. Controleer de werkelijke stand zelf. |
| Batterijen en ontbrekende metingen opvolgen | Ga naar **Onderhoud** voor beschikbare batterijgegevens, verbindingsproblemen, herinneringen en je eigen onderhoudsnotities. |
| Huisgenoten laten meekijken | Voeg de kaart **AlarmMesh · Huisgenoten** toe aan een gedeeld dashboard. Iedereen ziet de gegevens waartoe het eigen Home Assistant-account toegang heeft. |

## Begin met één melder

1. Gebruik Home Assistant **2026.10.4 of hoger** en een beheerdersaccount. Koppel je melder eerst via zijn bestaande integratie. Onder meer Zigbee2MQTT, ZHA, Matter en Z-Wave JS komen in aanmerking. Ondersteuning verschilt per model, verbinding en functie.
2. Zoek **AlarmMesh** in Marketplace of HACS. Voor de schermen hierboven kies je in HACS **0.1.3-beta.30**. Herstart Home Assistant en ga naar **Instellingen → Apparaten & diensten → Integratie toevoegen → AlarmMesh**.
3. Selecteer de juiste alarmingang. Heb je bijvoorbeeld een Nous E12 via Zigbee2MQTT? Kies de alarmmelding onder **Koolmonoxidemelders (CO)**. Je kunt dit later wijzigen via **Configureren**.
4. Open **AlarmMesh** in de zijbalk en controleer de ruimte van je eerste melder. Probeer **Stille oefening**. Koppeling en automatische kraansluiting staan standaard uit.

**AlarmMesh is een aanvulling op gecertificeerde melders.** Een rustige status zegt alleen wat Home Assistant op dat moment doorgeeft. Apparaten, verbindingen en telefoonmeldingen kunnen uitvallen. Vertrouw voor je veiligheid nooit alleen op AlarmMesh.

[Gebruikersgids](docs/panel.md) · [Telefoons en geluiden](docs/phone-alerts.md) · [Installatie en dashboardkaarten](docs/installation.md) · [Vraag stellen of probleem melden](https://github.com/Xat0X/AlarmMesh/issues)
