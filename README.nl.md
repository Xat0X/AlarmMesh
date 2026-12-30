# <img src="custom_components/alarmmesh/brand/icon.png" width="44" alt=""> AlarmMesh voor Home Assistant

**Als de watermelder onder je vaatwasser vannacht afgaat, wie krijgt er dan een melding? En wat als die telefoon niet bereikbaar is?**

AlarmMesh is een gratis opensource-integratie die je brand- en watermelders samenbrengt in één overzicht. Je kiest wie je wilt waarschuwen en kunt vooraf de route van de melder in de keuken tot op de gsm volgen. Ook als je verschillende merken gebruikt. Je hoeft geen aparte automatisering te schrijven voor elke melder.

[Installeren via HACS of Marketplace](https://my.home-assistant.io/redirect/hacs_repository/?owner=Xat0X&repository=AlarmMesh&category=integration) · [Snel aan de slag](docs/help.nl.md) · [Werkt mijn melder?](docs/device-research.md) · [English](README.md)

![Woning met vijftien melders op drie verdiepingen. Elke ruimte toont de beschikbare meldingen. Rechts staan Stille oefening, Telefoons en Onderhoud.](assets/screenshots/woning.png)

*Woning op desktop met het thema Poollicht. Alle voorbeelden komen uit de simulator. Deze rondleiding toont AlarmMesh 0.2.0. [Bekijk wat er in jouw versie zit](https://github.com/Xat0X/AlarmMesh/releases).*

## Wat heb je eraan?

**Vooraf** kun je samen met je gezin een **Stille oefening** doen. Kies de watermelder en bekijk welke telefoons een melding zouden krijgen, welke acties zijn ingesteld en welke zouden worden overgeslagen. Bekijk de hele route of volg ze stap voor stap. Er klinkt niets, er vertrekt geen melding en de kraan blijft ongemoeid.

**Tijdens een alarm** zie je meteen de ruimte en de melder. Tik op de melding om het juiste incident te openen. Meldt de droogkast hitte terwijl er een lek is in de keuken? Je kunt beide incidenten apart opvolgen.

**Achteraf** vind je in het **Logboek** wanneer het lek begon, welke opdrachten Home Assistant kreeg en wanneer de sensor weer droog meldde. Verliest de melder zijn verbinding, dan blijft het lek open. Aan een aanvaarde opdracht alleen zie je nog niet of een telefoon klonk of een kraan echt dichtging.

<img src="assets/screenshots/oefening.png" width="31%" alt="Bij de stille oefening voor hitte bij de droogkast zie je twee telefoons."> <img src="assets/screenshots/alarmen.png" width="31%" alt="Twee actieve incidenten in de wasruimte en keuken."> <img src="assets/screenshots/logboek.png" width="31%" alt="Het logboek toont wanneer de melder bij de vaatwasser nat en weer droog meldde.">

## Wie krijgt nog een melding als er iets uitvalt?

In onze tweede voorbeeldwoning hebben **negen melders een telefoon ingesteld. Ze rekenen alle negen op dezelfde gsm.** Kies **Stille oefening → Hele woning → Uitval simuleren** en vink die telefoon aan. Het aantal melders met een telefoonroute zakt van negen naar nul. Aan je instellingen verandert niets.

Bij **Afhankelijkheden** zie je waar meerdere melders op hetzelfde toestel vertrouwen. Met **Waarom deze melding?** zie je welke groep of standaardkeuze een telefoon toevoegt. Kies **Twee alarmen** om te kijken wat er met een gedeelde sirene of kraan zou gebeuren als één incident eindigt. Na een telefoonwissel kun je gewijzigde routes opnieuw oefenen. [Bekijk de stappen met voorbeelden](docs/help.nl.md#wat-als-die-telefoon-uitvalt)

## Wat kun je instellen?

### Woning en melders

- **Woning** toont kamerkaarten per verdieping. Zet je favoriete ruimtes vooraan op hun verdieping, kies een compacte lijst of zoek rechtstreeks naar een ruimte, toestel of taak. Ook ontbrekende metingen vallen op.
- Onder **Melders** vind je rook, hitte, koolmonoxide (CO), brandbaar gas, waterlekkage, hoogwater en handmatige alarmknoppen. De wizard **Eigen alarmingang** legt uit of een bestaand alarmsignaal geschikt is en waarom.
- **Onderhoud** brengt batterijmeldingen, verbindingsproblemen en herinneringen samen. Noteer per functie wat je zelf hebt vastgesteld. Een ingebouwde zelftest vereist een geschikt toestel en een aparte bevestiging.

### Telefoons, sirenes en waterkranen

- **Alarmgroepen** bepalen wie je wilt bereiken. Alle rookgroepen delen één telefoonlijst. Voor de andere alarmsoorten kies je telefoons per groep en standaardtelefoons voor melders zonder groep. Een gsm in overlappende groepen krijgt één aanvraag per incident.
- **Telefoons** toont je instellingen per gsm of per alarm. Voeg een herkenbare tekst toe, bijvoorbeeld “Onder de vaatwasser, links achteraan”. Kies prioriteit, iPhone-geluiden of Android-kanalen en spraak. Bekijk een voorbeeld en verberg privégegevens op je vergrendelscherm. **Geluid testen** stuurt na bevestiging een echte, mogelijk luide test naar één gsm.
- **Acties** kunnen geschikte sirenes laten meeklinken bij rook of hitte, een gekozen script starten bij rook of een geschikte waterkraan laten sluiten bij lekkage. **Waterkranen** houdt de laatst gemelde stand apart van eerdere bevestigingen. AlarmMesh opent een kraan nooit automatisch bij herstel.

### Binnenklimaat en je eigen weergave

- **Melders → Klimaat** toont beschikbare metingen van CO₂, temperatuur, luchtvochtigheid, fijnstof (PM1, PM2.5 en PM10), VOC/TVOC en VOC- of NOx-indexen. Bekijk grafieken, kies wat op Woning staat en oefen een regel. Per regel kies je zelf of je een melding, een script of een geschikt toestel toevoegt, zoals een ventilator, ontvochtiger of airco.
- **Een meting verbergen** geldt voor iedereen op Woning. De sensor en bestaande regels blijven werken. CO₂ hoort bij Binnenklimaat. Een koolmonoxidemelder (CO) heeft zijn eigen alarmroute.
- **Dashboard en uiterlijk** laten je kiezen tussen de kaart **Huisgenoten** met geselecteerde melders en een beheerderskaart met incidenten. Het paneel past zich aan gsm, tablet en desktop aan. Kies Nederlands of Engels, een van vier kleurenthema’s en hoeveel beweging je wilt. De lichte of donkere modus volgt Home Assistant.

### Als er iets verandert

Vergelijk bij een groepswijziging de oude en nieuwe route. Vervang een telefoon of melder stap voor stap, vergelijk tot 30 dagen aan metingen tussen ruimtes en bekijk in het incidentrapport wat er van de verwachte acties is vastgelegd. [Zo pak je het aan](docs/help.nl.md#als-er-thuis-iets-verandert)

## Begin met één melder

1. **Controleer de ingang.** Gebruik een beheerdersaccount en Home Assistant 2026.10.4 of nieuwer. Koppel je melder eerst via zijn eigen integratie. De mogelijkheden van Zigbee2MQTT, ZHA, Matter, Z-Wave JS en andere ondersteunde ingangen hangen af van het model en de verbinding. Een melder kan bijvoorbeeld rook melden terwijl zijn sirene niet op afstand te bedienen is.
2. **Installeer AlarmMesh** via HACS of, waar beschikbaar, Marketplace. Herstart Home Assistant en open **Instellingen → Apparaten & diensten → Integratie toevoegen → AlarmMesh**. Selecteer de juiste alarmingang. Wil je alleen metingen bekijken? Laat de lijsten leeg en kies **Alleen met Binnenklimaat beginnen**.
3. **Open AlarmMesh → Woning → Aan de slag**. Controleer de ruimte, kies eventueel telefoons en doe een **Stille oefening**. Meeklinken, automatische kraansluiting en klimaatacties staan standaard uit. Je kunt ook gewoon de melders volgen.

[Installatie en updates](docs/installation.md) · [Bedieningsgids](docs/panel.md) · [Telefoonmeldingen](docs/phone-alerts.md) · [Meeklinken en stoppen](docs/meeklinken-en-stoppen.md) · [Binnenklimaat](docs/household-alarms.md#indoor-climate) · [Problemen oplossen](docs/troubleshooting.md)

**Blijf gecertificeerde melders gebruiken.** AlarmMesh is afhankelijk van de informatie die Home Assistant ontvangt. Toestellen, verbindingen en meldingen kunnen uitvallen. Vertrouw voor je veiligheid nooit alleen op AlarmMesh.

[Probleem melden](https://github.com/Xat0X/AlarmMesh/issues) · [Wijzigingen](CHANGELOG.md) · [Bijdragen](docs/development.md) · [MIT-licentie](LICENSE)

Gemaakt met ❤️ door [Xat0X](https://github.com/Xat0X).
