# <img src="../custom_components/alarmmesh/brand/icon.png" width="38" alt=""> Wegwijs in AlarmMesh

[English](help.md) · [Installeren en bijwerken](installation.md) · [Uitgebreide bediening](panel.md#snel-aan-de-slag-met-alarmmesh) · [Problemen oplossen](troubleshooting.md)

## Wat wil je doen?

| Je wilt… | Ga naar |
| --- | --- |
| Zien waar het alarm vandaan komt | **Woning → actief incident** |
| Een melder toevoegen | **Melders → Melder toevoegen** of [zoek je model op](device-research.md) |
| Aanpassen wie een melding krijgt | **Woning → Telefoons** of **Alarmgroepen** |
| Kijken wat er zou gebeuren zonder iets te versturen | **Woning → Stille oefening** |
| Uitzoeken waarom een melder geen status doorgeeft | **Woning → Onderhoud** en de bron in Home Assistant |
| Een overzicht voor je gezin maken | [Een dashboardkaart kiezen](installation.md#household-alarms-and-local-evidence) |
| Een eerdere melding terugvinden | **Logboek** → zoek op ruimte of toestel |
| Een kamer sneller terugvinden | Tik op de ster bij de kamer in **Woning**. Pas de indeling aan via **Instellingen → Woning indelen**. |

Op je gsm heet **Alarmgroepen** kortweg **Groepen**. Via het vergrootglas zoek je naar een taak, melder, telefoon of ruimte. Je kunt melders volgen met meeklinken, automatische kraansluiting en klimaatacties uit. Dat is de standaardinstelling.

## Wie krijgt een melding bij een lek?

1. Open in Home Assistant **Instellingen → Apparaten & diensten → AlarmMesh → Configureren**. Kies bij **Waterlekmelders** de ingang die nat of droog meldt. Laat je andere keuzes aangevinkt.
2. Ga naar **AlarmMesh → Woning → Aan de slag**. Kies de melder onder de vaatwasser en controleer de ruimte.
3. Zit de melder niet in een groep? Controleer **Instellingen → Standaardtelefoons**. Zit hij wel in een groep? Open die bij **Alarmgroepen** en bekijk de telefoons. Een lege groepslijst valt niet terug op de standaardtelefoons. Voor rook geldt één gedeelde lijst.
4. Kies **Woning → Stille oefening** en open de melder. Volg de route en bekijk welke acties overgeslagen worden. Bij **Waarom deze melding?** zie je hoe een telefoon gekozen werd.

<img src="../assets/screenshots/telefoons.png" width="250" alt="Per telefoon zie je de alarmsoorten, de prioriteit en de overgenomen keuzes.">

Een voorbeeld verstuurt niets. **Geluid testen** stuurt na bevestiging wél een echte melding naar de getoonde telefoon. Die kan luid zijn. Rechten en instellingen op de gsm bepalen mee wat je hoort. [Alles over telefoonmeldingen](phone-alerts.md)

## Wat als die telefoon uitvalt?

<img src="../assets/screenshots/woningcontrole.png" width="45%" alt="De woningcontrole toont negen melders met een telefoonroute."> <img src="../assets/screenshots/uitval.png" width="45%" alt="Zonder de gedeelde telefoon blijft in de simulatie geen enkele telefoonroute over.">

Open **Woning → Stille oefening → Hele woning**. Opent de oefening meteen je enige melder? Kies dan **Onderhoud → Woningcontrole**. Tik op **Uitval simuleren** en vink de gedeelde telefoon aan. De tabel telt hoeveel melders nog een bestemming hebben. Je bootst de uitval na. AlarmMesh kan niet vaststellen of de gsm online is of iemand de melding heeft gelezen. In dit voorbeeld verliezen alle negen hun enige telefoonroute. De sirenes en kranen blijven bereikbaar in de simulatie.

Met **Route** bekijk je de bewaarde keuzes. Met **Terug** kom je bij dezelfde simulatie. Wil je een tweede ontvanger toevoegen? Doe dat bij de juiste groep of telefooninstellingen en oefen opnieuw. **Afhankelijkheden** toont ook onbereikbare doelen, tegenstrijdige instellingen en ontbrekende testgegevens.

Probeer bij **Twee alarmen** twee lekken die een kraan delen. Laat één lek herstellen en bekijk welke actie het tweede lek nog nodig heeft. De oefening bedient geen kraan. [Meer oefeningen](panel.md#wat-blijft-er-werken-bij-uitval)

## Wat betekent de status bij een incident?

- **Actief** betekent dat een melder alarm heeft gemeld. Open het incident voor de bron, de ruimte, de verstreken tijd en de acties. Een tweede alarm kun je apart openen.
- **Niet beschikbaar** betekent dat er een meting ontbreekt. Als een natte watermelder zijn verbinding verliest, blijft het incident open tot de melder droog doorgeeft.
- **Aangevraagd** betekent dat Home Assistant een opdracht kreeg. Kijk ook naar de terugmelding. Een eerdere sluitbevestiging zegt niets over de huidige kraanstand. Een aanvraag bewijst evenmin dat een gsm of sirene klonk.
- **Hersteld** gaat over de melding van de sensor. Je kunt een herinnering na herstel sluiten. De geschiedenis blijft bewaard. Daarmee reset je geen melder en wis je geen actief alarm.

[Lees hoe je een incident opvolgt](panel.md#een-incident-opvolgen). AlarmMesh is een aanvulling op gecertificeerde melders. Vertrouw voor je veiligheid nooit alleen op AlarmMesh.

## Welke metingen wil je dagelijks zien?

<img src="../assets/screenshots/klimaat.png" width="250" alt="Per meting kies je of ze op Woning verschijnt. Je kunt ook een grafiek openen of een regel instellen.">

Open **Melders → Klimaat** en zoek een ruimte. Zet **Op Woning** uit bij een meting die je wilt verbergen. Dat verandert het overzicht voor iedereen. De sensor, geschiedenis en bestaande regels blijven werken. Met **Verborgen** vind je de meting terug.

Tik op **Grafiek** om bijvoorbeeld het CO₂-verloop in de slaapkamer te bekijken. Kies 24 uur, 7 dagen of 30 dagen. Vergelijk ruimtes voor dezelfde meting en eenheid als de geschiedenis beschikbaar is. Je kunt een regel instellen, die stil oefenen en zelf beslissen of je een melding of een geschikt toestel toevoegt. **CO₂** hoort bij Binnenklimaat. **CO** heeft een eigen veiligheidsalarm. [Metingen en acties](household-alarms.md#indoor-climate)

## Als er thuis iets verandert

- **Nieuwe telefoon of melder?** Registreer het toestel eerst in Home Assistant. Controleer via **Instellingen → Telefoon of melder vervangen** elke betrokken route voor je het oude toestel verwijdert. Eerdere incidenten en testresultaten blijven bij het oorspronkelijke toestel.
- **Groep aanpassen?** Vergelijk voor het bewaren de ontvangers, prioriteit en het geluid. Let op de waarschuwing als de laatste telefoon wegvalt. Oefen de gewijzigde route opnieuw via **Woningcontrole → Stille oefeningen**.
- **Uitleg nodig bij een incident?** Open **Bij alarm · verwacht en vastgelegd**. Vergelijk de ingestelde route met de terugmeldingen. Controleer de anonieme versie voor je die deelt. Een privérapport kan namen en technische gegevens bevatten.
- **Rustiger overzicht?** Kies via **Instellingen → Woning indelen** de ruimte tussen de kaarten, de volgorde van de verdiepingen en maximaal drie snelkoppelingen. Onder **Metingen indelen** in Klimaat geef je metingen een korte naam, een ster of een andere volgorde. Je kunt die persoonlijke indeling ook via je account synchroniseren.

## Maak het overzicht persoonlijk

Kies bij **Instellingen → Kleurenthema en beweging** tussen Poollicht, Duin & den, Grafiet & goud en Klassiek. Met minder beweging doorloop je oefeningen op je eigen tempo. Home Assistant bepaalt de lichte of donkere modus. Voor een gedeeld dashboard kun je de kaart **Huisgenoten** gebruiken met de rechten van de kijker.

[Rondleiding](../README.nl.md) · [Onderhoud](maintenance-tools.md) · [Sirene en stopgedrag](meeklinken-en-stoppen.md) · [Toestelondersteuning](device-compatibility.md)
