# Telefoonmeldingen

[Wegwijs in AlarmMesh](help.nl.md) · [English](help.md) · [Geluid testen](#testen-en-uitkomsten-begrijpen) · [Eigen tekst en privacy](#eigen-tekst-en-privacy)

Open **Waarom deze melding?** bij een telefoon om te zien welke groep of standaardkeuze geldt, met de bijbehorende prioriteit en het geluid of Android-kanaal. Komt een telefoon in twee groepen van hetzelfde incident voor, dan krijgt hij één aanvraag. Twee verschillende incidenten kunnen elk een aanvraag sturen.

Na een telefoonwissel kun je in **Woningcontrole → Stille oefeningen** zien welke routes veranderden. [Bekijk ook wat er gebeurt bij uitval](help.nl.md#wat-als-die-telefoon-uitvalt).

Met **Stille oefening** bekijk je wie een melding zou krijgen. De oefening stuurt niets.
Met **Geluid testen** kun je na bevestiging één echte testmelding naar de gekozen telefoon sturen.

Open **Woning → Telefoons** of **Alarmgroepen → Telefoons**. Je kunt zoeken op
telefoon, groep of alarmsoort.

- **Per alarm** toont de telefoons naast elkaar. Tik op een telefoon om de
  ontvanger en het geluid te wijzigen. Met **Ontvangers** open je de hele lijst
  van een groep of alarmsoort.
- **Per telefoon** toont de alarmen bij elk toestel. Tik op een alarm om
  die telefoon voor dat alarm aan of uit te zetten en het geluid te kiezen.

Beide routes openen het selectievakje en **Geluid en prioriteit** voor die
telefoon. Dit werkt ook voor **Niet gekozen**. Alleen kijken verandert niets.
Vink de telefoon aan als je hem wilt toevoegen. Controleer het geluid, het
volume of het Android-kanaal en bewaar de instellingen.

| Wat je ziet | Betekenis |
| --- | --- |
| **Aan · Gewoon** of **Aan · Kritiek** | Deze telefoon is gekozen voor een gewone of kritieke melding. |
| **Aan · Overgenomen** | De groep gebruikt voor deze telefoon het standaardprofiel van de alarmsoort. |
| **Aan · Groepskeuze** | De groep gebruikt een eigen profiel voor deze telefoon. |
| **Uit** | Automatische rookmeldingen staan uit. De telefoonkeuzes blijven bewaard. |
| **Niet gekozen** | Deze telefoon staat nog niet op de betreffende lijst. |
| **Ongebruikt** | Er zijn nu geen melders die deze lijst gebruiken. De instellingen blijven bewaard. |
| **Onbeschikbaar** of **Controle nodig** | Controleer de registratie in de Companion App en bekijk de opgeslagen telefoonkeuze. |

**Aan** geeft de ingestelde keuze aan. Of de telefoon het bericht ontvangt en
geluid maakt, hangt ook af van het toestel. Ontbreekt je telefoon helemaal?
Stel de Home Assistant Companion App in voor deze woning en geef de app
meldingsrechten.

Via **Privacy en voorkeuren** kun je bepalen wat op het vergrendelscherm
verschijnt. Daar vind je ook de standaardprioriteit per alarmsoort en het
optionele gedeelde dashboard. Op smalle schermen heet de knop **Privacy**.

## Eén rooklijst voor de hele woning

1. Open **Woning → Telefoons → Ontvangers** bij **Rook**.
2. Kies bij **Automatische meldingen** of je incidentmeldingen wilt inschakelen
   en of je na bevestigd herstel ook een bericht wilt. De ontvangers kun je al
   kiezen terwijl automatische meldingen uitstaan.
3. Vink de telefoons aan. Open **Geluid en prioriteit** voor een voorbeeld en
   controleer het platform. AlarmMesh gebruikt de Companion-registratie voor
   herkenning. Zonder deze informatie kies je zelf iPhone of Android.
4. Kies desgewenst **Kritieke melding**. Controleer op de telefoon de
   toestemmingen die bij **Waarom hoor ik niets?** staan.
5. Kies **Instellingen bewaren**. Controleer de samenvatting en bevestig waar
   nodig. Opslaan en voorbeelden bekijken versturen niets.

Een al lopend rookincident veroorzaakt bij opslaan geen inhaalmelding.
Een nieuw rookincident kan wel een melding veroorzaken. Herstel, onderhoud en
herinneringen gebruiken geen kritisch rookalarmprofiel. Bestaande gewone
meldingen behouden hun instellingen. Maak vóór een update een back-up. Als je teruggaat naar een oudere versie die de
profielvelden nog niet kent, heb je de bijbehorende back-up nodig.

## Groepen en standaardtelefoons

Voor onder meer hitte, CO en waterlekkage kies je de ontvangers per groep.
De **Standaardtelefoons** gelden voor melders buiten groepen. Bij een alarmsoort
met groepen heet die lijst in het overzicht **Zonder groep**. Zodra een melder
bij een groep hoort, gelden de lijsten van de betrokken groepen. Een groep
zonder gekozen ontvangers voegt geen telefoons toe. Ook wanneer alle melders
in groepen zitten, kan een groep het standaardgeluid van de alarmsoort gebruiken.

**Overgenomen** betekent dat de telefoon het standaardprofiel voor deze
alarmsoort gebruikt. Wijzig je het geluid in de groep, dan verschijnt
**Aan · Groepskeuze**. Met **Standaard voor deze alarmsoort gebruiken** verwijder
je de afwijkende keuze. De andere groepen behouden hun eigen instellingen.

Een nieuw lek gebruikt voor een herkende iPhone standaard een kritieke melding
op 100% als het alarmprofiel voor water actief is. Een eerder gekozen gewone
melding blijft behouden. Je kunt bijvoorbeeld bij een waterlekgroep de Engelse
Alexa-stem voor water kiezen en de tekst van de wasmachinemelder bekijken.

Bij overlappende groepen krijgt een telefoon één melding per incident. Een
kritieke melding gaat voor een gewone melding. Bij gelijke prioriteit gaat een
eigen groepskeuze voor de standaard. Daarna geldt de volgorde waarin de groepen
zijn aangemaakt. Het voorbeeld voor de gekozen melder houdt hiermee rekening.

## Zo ziet een melding eruit

Open **Woning → Telefoons** en tik bij het gewenste alarm op de telefoon.
Bij meerdere melders wissel je met **Voorbeeld van melder**. Het voorbeeld
gebruikt de opgeslagen tekst van die melder en het profiel dat je bewerkt.
Een andere voorbeeldmelder kiezen verandert geen instellingen. Op een breed
scherm staan het voorbeeld en de instellingen naast elkaar. Op een smaller
scherm staat het voorbeeld eronder.

De weergave is een benadering van de melding op iPhone of Android. Home
Assistant bepaalt de taal van de melding. De telefoon bepaalt de uiteindelijke
weergave en wat je hoort. Het voorbeeld speelt geen audio en bevestigt geen
aflevering. Tikken op een ontvangen alarmmelding opent het bijbehorende incident.

## Eigen tekst en privacy

Kies **Melders → Tekst op telefoon** bij de gewenste melder. De titel houdt de
alarmsoort en de plaats. Daaronder verschijnt je eigen regel van maximaal 120
tekens. Laat het veld leeg voor de standaardtekst. De eigen tekst geldt alleen
voor een actief alarm. Herstel-, test- en onderhoudsmeldingen hebben hun eigen tekst.

De tekst blijft lokaal in Home Assistant bewaard bij de identiteit van de
melder. Een nieuwe naam houdt de tekst. Bij een vervangen toestel kun je de
oude tekst eerst controleren en bewust hergebruiken.

Onder **Telefoons → Privacy en voorkeuren → Vergrendelscherm** kun je
**Verberg namen van melders en ruimtes** inschakelen. De telefoon krijgt dan
een algemene melding zonder kamernaam, naam van de melder of persoonlijke tekst.
Bij een meegeleverde stem die een ruimte noemt kiest AlarmMesh de algemene
variant. Het ingestelde geluid blijft bewaard. Controleer zelf of je eigen
geïmporteerde audio een locatie prijsgeeft.

## iPhone

Sta in de iPhone-instellingen meldingen en **kritieke meldingen** voor Home
Assistant toe. Tijdgevoelige meldingen hebben een andere toestemming. Met
**Kritieke melding** aan kun je het volume instellen. Bij 0% is het geluid stil.
Een ander geluid kiezen wijzigt de prioriteit niet.

| Keuze | Wat je hoort en wat je moet instellen |
| --- | --- |
| **Standaard** | Het gebruikelijke meldingsgeluid van de iPhone. |
| **Alarmtonen** | iOS-systeemgeluiden zoals Alarm en Telegraaf. Importeer deze eerst op de iPhone. |
| **Gesproken melding (Engels)** | Meegeleverde Engelse opnamen die passen bij de alarmsoort. Een rookstem verschijnt bij rook, een water- of lekstem bij waterlekkage en hoogwater. De evacuatiestem van Morgan Freeman is beschikbaar bij rook, CO, hitte en gas. |
| **Eigen geluid** | Geef de exacte bestandsnaam op van een bestand dat je zelf hebt geïmporteerd. |

Er zijn elf extra Engelse opnamen in de [geluidenlijst van Companion](https://companion.home-assistant.io/docs/notifications/notification-sounds/). Daisy heeft extra lekwaarschuwingen voor twee badkamers en de koelkast. Morgan meldt rook of water in keuken, kelder of garage. Twee opnamen noemen SmartThings bij CO of rook. Die naam is onderdeel van de opname. Gebruik een plaatsgebonden stem alleen als de locatie voor de hele gekozen route klopt.

Voor de alarmtonen open je in de Home Assistant-app **Instellingen → Companion
App → Meldingen → Geluiden → Systeem → Systeemgeluiden importeren**. Herstart
daarna de iPhone. Zonder import kan het stil blijven. AlarmMesh kan niet
controleren of een bestand op de telefoon staat.

## Android

De telefoon speelt het geluid van het gekozen meldingskanaal. Je ziet bij
**Geluid en prioriteit** welk kanaal van toepassing is. Een gewone melding
gebruikt het algemene Companion-kanaal `General`. Een kritieke melding gebruikt
`alarm_stream` met hoge prioriteit.

Kies in de Home Assistant-app **Instellingen → Companion App → Meldingskanalen**,
open het betreffende kanaal en kies **Geluid**. Controleer het kanaalgeluid,
alarmvolume en Niet storen. Menu's verschillen per toestel. Het kanaal kan pas
na de eerste ontvangen aanvraag zichtbaar worden. AlarmMesh maakt geen bestaand
kanaal opnieuw aan en verandert geen telefoonvolume. Een kritieke melding met
`ttl: 0` blijft niet bewaard voor latere aflevering.

## Testen en uitkomsten begrijpen

1. Kies **Telefoons** en tik op een telefoon bij het gewenste alarm. Je kunt ook via het vergrootglas naar de telefoon zoeken.
2. Open **Geluid en prioriteit**. Kies zo nodig het platform. Kies je geluid en tik op **Geluid testen**. Je hoeft je keuze niet eerst te bewaren.
3. Controleer de telefoon en het effectieve geluid. Privacy kan een plaatsnaam vervangen door een algemene stem. Een opname kan als een echt alarm klinken. Een kritieke test kan ook in stille modus luid zijn.
4. Vink de bevestiging aan en tik op **Testmelding versturen**. Annuleren stuurt niets. Bewaar de instellingen afzonderlijk als je deze keuze wilt blijven gebruiken.

Een proef gebruikt één telefoon en wijzigt geen ontvangers of alarmgroepen. Tijdens een actief alarm is de geluidsproef geblokkeerd. Het resultaat blijft bij de lopende sessie en geldt niet als bewijs voor een opgeslagen profiel.

Op Android spreekt **Stem proberen** een vaste voorbeeldzin uit met de [spraakfunctie van Companion](https://companion.home-assistant.io/docs/notifications/notifications-basic/#text-to-speech-notifications). De telefoon bepaalt de stem en taalinstelling. Dit is een afzonderlijke proef. Voor alarmen blijft het meldingskanaal met de incidentlink in gebruik.

Via **Meer telefoonopties → Opgeslagen rookmelding testen** blijft ook de bestaande test voor een opgeslagen rookprofiel beschikbaar.
Alleen na afzonderlijke bevestiging met **Testmelding versturen** vraagt
AlarmMesh een bericht aan. Die test kan geluid maken.

- **Door Home Assistant verwerkt** betekent dat de dienstaanvraag is afgerond.
  De ontvanger kan zelf aangeven of de telefoon het bericht kreeg en liet horen.
- **Uitkomst onbekend** kan door een time-out of onderbroken verbinding komen.
  Na herstel haalt AlarmMesh de bestaande aanvraagstatus op zonder de aanvraag
  automatisch te herhalen.
- Bij **Telefoon gewijzigd** controleer je de opgeslagen registratie. AlarmMesh
  blokkeert een ongeldig profiel. Zonder unieke registratie is de koppeling aan
  het profiel sessiegebonden. Na een herstart of vervanging van de dienst moet
  je het profiel opnieuw beoordelen.

De laatste testaanvragen staan per ontvanger in de lopende sessie. Na een
herstart kun je de eerder vastgelegde activiteit terugvinden in het Logboek.

## Onderzoek en contracten (gecontroleerd 2026-11-17)

| Onderwerp | Officiële bron | Toepassing en grens |
|---|---|---|
| Kritiek op iOS/Android | [Companion critical notifications](https://companion.home-assistant.io/docs/notifications/critical-notifications/) | iOS `push.sound` met naam, critical=1 en volume 0-1. Android high/ttl=0/alarm_stream. Geen bewijs van telefoonrechten. |
| Geluiden | [Notification sounds](https://companion.home-assistant.io/docs/notifications/notification-sounds/) | Import en exacte bestandsnaam. Het voorbeeld speelt geen geluid af. De lijst van meegeleverde geluiden noemt ook de gebruikte Alexa-water-, Daisy-lek- en Morgan Freeman-evacuatieopnamen, en de systeemgeluiden die eerst geïmporteerd moeten worden (gecontroleerd 2026-12-08). |
| Meegeleverde bronbestanden | [iOS Sounds op gecontroleerde commit](https://github.com/home-assistant/iOS/tree/ac2896d2f14a0e80d18e612eef7633d06b5be501/Sources/App/Resources/Sounds/Alexa) | `US-EN-Alexa-Smoke-Detected-Generic.wav`, `US-EN-Alexa-Smoke-Detected-In-Kitchen.wav`, `US-EN-Alexa-Smoke-Detected-In-Garage.wav`. Aanwezigheid in de broncode. Het toestel is niet onderzocht. |
| Normale meldingen en kanalen | [Basic notifications](https://companion.home-assistant.io/docs/notifications/notifications-basic/) | Bestaande Companion-dienst. Android-kanaalinstellingen blijven van de gebruiker. |
| Links en aanvullende velden | [Notification details](https://companion.home-assistant.io/docs/notifications/notification-details/) | Android clickAction, iOS url. Alleen gedocumenteerde links. |
| App en toestemming | [Getting started](https://companion.home-assistant.io/docs/getting_started/) | Eigen HA Companion-installatie nodig. AlarmMesh bewaart zelf geen telefoontokens. |
| TTL=0 | [Firebase message lifespan](https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan) | Niet direct afleverbare berichten worden niet bewaard. |
| Registratiemetadata | [Core 2026.11.1 mobile_app notify](https://github.com/home-assistant/core/blob/2026.11.1/homeassistant/components/mobile_app/notify.py) | Unieke device_name/dienst-koppeling plus os_name; identiteit gebonden aan registratie. Geen webhook of token gekopieerd. |

De payload is lokaal getest via Home Assistants echte notify-servicelaag met een
nagebootste eindtransportfunctie. De inmiddels gerapporteerde iPhone-test staat
hieronder apart. Zelfstandige controle van telefoonaflevering, stilte, Niet
storen, volume en hoorbaarheid blijft afzonderlijke fysieke acceptatie.
Zie [review en bewijs](critical-notification-review.md).

## Zelf een test waarnemen

Bij Instellingen en Incidenten staat **Tests die je zelf hebt beoordeeld**. Open de
concrete aanvraag en leg ontvangen en gehoord afzonderlijk vast, of laat een
antwoord op niet gecontroleerd staan. Dit verzendt niets en verandert geen
telefoonrechten of automatische instellingen. Een HA-aanvraag die is verwerkt
is op zichzelf geen bewijs van ontvangst of hoorbaarheid.

De registratie bewaart datum en het gebruikte profiel. Een gewijzigd platform,
kritieke instelling, geluid, volume of ontvangeridentiteit maakt die eerdere
waarneming niet actueel voor de nieuwe instelling. Historie blijft zichtbaar
tot 30 dagen. AlarmMesh bewaart maximaal 100 aanvragen en vijf waarnemingen per
aanvraag. Opschonen gebeurt bij laden of schrijven. Wijzigingen in
telefoonrechten kan AlarmMesh niet vanzelf zien. Na een verloren opslagantwoord
kun je teruglezen wat is opgeslagen. Opnieuw verzenden gebeurt niet automatisch.

De gebruiker meldt inmiddels een geslaagde kritieke melding op zijn iPhone met
de geteste instellingen. Dat is gebruikersrapportage, geen zelfstandige controle
en geen bewijs voor Android, andere iPhones, alle geluiden of Focus/Niet storen.
Er wordt hierdoor geen telefoon automatisch als getest gemarkeerd.
Zie de [actuele lokale review en rondleiding](alarm-settings-review.md).
