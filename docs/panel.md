# AlarmMesh panel

[Wegwijs met voorbeelden](help.nl.md) · [Illustrated guide](help.md) · [Install AlarmMesh](installation.md)

**Nederlands** · [Begin met één melder](#snel-aan-de-slag-met-alarmmesh) · [Oefenen](#je-alarmroute-oefenen) · [Uitval](#wat-blijft-er-werken-bij-uitval) · [Incident](#een-incident-opvolgen) · [Telefoons](phone-alerts.md) · [Onderhoud](maintenance-tools.md)

**English** · [Find a task](#find-a-task) · [Offline devices](#what-happens-if-a-device-goes-offline) · [Incidents](#incident-details) · [Climate and dashboards](household-alarms.md) · [Troubleshooting](troubleshooting.md)

## Kleurenthema

Ga naar **Instellingen → Kleurenthema en beweging** en tik op een voorbeeld. Je ziet de verandering meteen. Kies **Poollicht** (standaard), **Duin & den**, **Grafiet & goud** of **Klassiek** voor de vertrouwde blauwgroene kleuren. Home Assistant bepaalt of je de lichte of donkere variant ziet. Alarmen en waarschuwingen houden hun eigen kleuren en tekst.

De keuze geldt voor je Home Assistant-account in deze browser of app, ook op de AlarmMesh-dashboardkaarten en de incidentpagina van een melding. Via **Instellingen → Woning indelen** kun je het thema aan je account koppelen. Kies op het andere toestel **Haal accountthema op**. De overige keuzes blijven lokaal. Als lokale opslag geblokkeerd is, geldt de keuze zolang het paneel open blijft. Je woningindeling en alarmregels blijven ongewijzigd.

Bij **Beweging** volgt **Automatisch** je systeeminstelling. Met **Verminderd** verdwijnen de animaties en bedien je de oefening stap voor stap. **Uit** schakelt ook overgangen uit. Deze keuze blijft op je toestel.

## Wat blijft er werken bij uitval?

Open **Woning → Stille oefening → Hele woning**. De woningcontrole rekent met de ingestelde routes. Je oefening geeft geen opdrachten aan telefoons, sirenes of kranen.

- Kies **Uitval simuleren** en vink bijvoorbeeld de gezinstelefoon aan. De tabel telt de melders die nog minstens één bestemming van elk type hebben. Open **Route** voor de oorspronkelijke instellingen. Met **Terug** kom je bij dezelfde selectie.
- **Afhankelijkheden** toont onder meer welke melders op één telefoon vertrouwen. Je ziet ook onbereikbare doelen, conflicterende profielen en ontbrekende testgegevens. Een bewaarde testaanvraag bevestigt geen ontvangst.
- **Waarom deze melding?** toont per telefoon welke groep of standaardkeuze geldt, met prioriteit en geluid of Android-kanaal. Vanuit de melder zie je alle telefoons. Een telefoon die in twee groepen van hetzelfde incident voorkomt, krijgt één aanvraag.
- Kies **Twee alarmen** voor bijvoorbeeld rook en hitte, of twee lekken. Laat één melder herstellen. Je ziet welke gedeelde sirene of kraan nog nodig is. Twee aparte incidenten kunnen elk een melding geven op dezelfde telefoon.
- Open **Waterkranen** hier of onder **Alarmgroepen**. Een eerdere bevestiging staat apart van de laatste stand die Home Assistant doorgeeft. Bij ontbrekende of tegenstrijdige informatie blijft de stand onzeker. AlarmMesh opent een kraan nooit automatisch bij herstel.

Na een volledig doorlopen oefening kun je in **Stille oefeningen** zien wat er sindsdien veranderde, ook bij een telefoonwissel. Kies **Gewijzigde route oefenen** om die melder opnieuw te bekijken. Nieuwe oefeningen bewaren lokale vergelijkingswaarden per bestemming, zonder telefoonnamen of meldingsteksten. Bij oudere oefeningen blijft de vergelijking op basis van de eerder bewaarde gegevens beschikbaar.

## Je alarmroute oefenen

Kies **Woning → Stille oefening** en een melder. Bij rook opent **Hele route** de lijst en start **Stap voor stap** op de woningkaart. Bij de andere alarmsoorten zie je de route meteen. Wissel met **Woning** en **Lijst** van weergave. Tik op een kamer om de naam van de melder en de route te zien. Je kunt pauzeren, teruggaan en de laatste stap afronden.

- **Wat als iets uitvalt?** laat een bron, telefoon, sirene of kraan wegvallen. Vink bijvoorbeeld je enige telefoon aan. Je ziet welke andere acties nog mogelijk zijn. **Uitval wissen** herstelt het voorbeeld. Home Assistant houdt dezelfde instellingen.
- Voeg eventueel een tweede oefenmelder van dezelfde soort toe. Laat daarna één melding herstellen. Twee lekkages kunnen één kraan delen. Per incident kan wel een aparte melding naar dezelfde telefoon gaan.
- Bekijk het voorbeeld per telefoon. Tekst, geluid of kanaal en prioriteit volgen de beschikbare instellingen. De keuze om privégegevens te verbergen geldt ook voor de melding in de oefening.
- In het Logboek van een waterincident zie je wat de kraan heeft teruggemeld. Een verstuurde opdracht bewijst nog geen sluiting. Een actuele positie staat los van de eerdere gebeurtenissen. AlarmMesh opent de kraan nooit bij herstel.

**Woningcontrole → Stille oefeningen** onderscheidt geopend, route bekeken en alle stappen doorlopen. De laatste volledige oefening zonder gesimuleerde uitval is het vergelijkingspunt. Tot die tijd zie je de laatste geopende oefening. Een gewijzigde route kan bijvoorbeeld één telefoon minder hebben. Via dit scherm kun je de historiek wissen of een herinnering na 30 dagen aanzetten. De historiek bevat maximaal 100 voorbeelden gedurende 90 dagen per account en integratie op dit toestel. Als opslag niet lukt, blijft ze alleen dit bezoek zichtbaar.

Een oefening verstuurt geen meldingen of opdrachten. De volgorde dient als uitleg. Een echt alarm krijgt voorrang. Een afgeronde oefening bewijst geen werking van de apparaten.

## Woning en Logboek

Met het toetsenbord kom je via **Naar inhoud** rechtstreeks bij de paginatitel. Open een melder om bij een rustige status de ingestelde alarmroute te bekijken. Tik op een groepsnaam om de leden te bekijken of op een bestemming om de bijbehorende instellingen te openen. Bij een actief alarm krijgt het incident voorrang.

Bij een rustige status zie je naast **Status per alarmsoort** hoeveel meetbronnen er per soort zijn, zodra er meerdere soorten zijn. Open de balk voor de details. In één ruimte blijven alle onzekere metingen zichtbaar, ook als er meer dan vijf zijn. Het getal naast een datum in **Logboek** telt de zichtbare resultaten voor die dag op deze pagina.

Duurt het ophalen van de eerste gegevens langer dan twaalf seconden? Je kunt wachten of opnieuw proberen. Een eventuele laatste meting bij verbindingsverlies is historisch. Opnieuw proberen vraagt alleen de actuele gegevens op.

## Een incident opvolgen

Open het alarm op **Woning**. Onder **Status en bron** zie je welke melder het alarm gaf, wat die nu doorgeeft en wanneer de status veranderde. Via **Open in Home Assistant** kun je dezelfde meting nakijken. Het tijdstip geeft de laatste statuswijziging aan. Je kunt er niet uit afleiden wanneer de melder voor het laatst verbinding had.

- **Markeer als gezien** laat andere beheerders weten dat je het alarm hebt gezien. Het alarm blijft actief. De melder, sirenes, telefoons en waterkraan blijven werken zoals ingesteld.
- Blijft een lek zichtbaar nadat je het water hebt weggehaald? AlarmMesh wacht tot de melder **Droog** doorgeeft. Bij een onbekende, onbereikbare of alleen uit opslag herstelde meting ontbreekt die bevestiging. Toont Home Assistant al droog, vergelijk dan de exacte entiteit, het tijdstip en de versie van het paneel.
- Standaard sluit een incident vanzelf zodra de melder herstel doorgeeft. Wil je het daarna nog kunnen nakijken? Open **Alarmgroepen**, klap de route van de groep uit en kies **Na herstel openhouden**. Dit geldt voor nieuwe incidenten. Bij overlappende groepen volstaat één groep met deze keuze.
- Onder **Hersteld · nog af te sluiten** op **Woning** kies je **Bekijk incidenten → Incident afsluiten**. Herhaalde herstelde incidenten van dezelfde melder staan samen met hun aantal. Een nieuw alarm krijgt altijd voorrang en blijft apart actief. De geschiedenis blijft in het logboek staan.

Alleen beheerders kunnen deze keuzes aanpassen. Ze blijven na een herstart bewaard. Een openstaande herinnering houdt geen sirenes of andere acties actief.

## Snel aan de slag met AlarmMesh

Open **AlarmMesh** in de zijbalk van Home Assistant. Onderaan een klein scherm vind je **Woning**, **Melders**, **Groepen** en **Logboek**. Op grotere schermen heet Groepen **Alarmgroepen**. Het tandwiel brengt je naar Instellingen.

- Wissel bovenaan **Melders** tussen **Alle melders** en **Per ruimte**. Bij beschikbare klimaatmetingen zie je **Per melder**, **Per ruimte** en **Klimaat**. Bij **Alarmgroepen** kun je op dezelfde plek naar **Telefoons** en terug.
- Bij **Melders** en **Logboek** staan de zoekbalk en filters boven de resultaten. Kies **Filters wissen** bij het aantal resultaten om de volledige lijst terug te zien.
- **Melders → Per ruimte** en **Woning** gebruiken dezelfde kamerkaarten per verdieping. Tik op een kamer voor de melders of de klimaatmetingen en op een meetwaarde voor de grafiek. Kamers zonder verdieping staan onderaan.
- Kies **Compact** voor een lijst of **Kaarten** voor tegels. Met de ster zet je een kamer vooraan op haar verdieping. Kamers met een melder die aandacht vraagt of een lopende klimaatregel gaan voor. De weergave en sterren blijven per account en installatie in deze browser bewaard als lokale opslag beschikbaar is.
- Met het pijltje klap je een rustige verdieping tijdelijk dicht. Bij een probleem met een melder of een actieve of wachtende klimaatregel op een zichtbare meting gaat ze weer open. Bij een actief alarm toont **Woning** eerst het incident.
- Tik op **Buitentemperatuur** om de afzonderlijke waarden achter het bereik te zien. AlarmMesh herkent buitenmetingen en technische temperaturen aan hun naam of entiteits-ID. Open **Technische metingen** of **Meer metingen** voor de overige waarden. Open **Klimaat** op Woning of via **Melders → Klimaat**. De schakelaar **Op Woning** toont of verbergt een meting voor iedereen. Sensoren en regels blijven werken. Als Binnenklimaat al een snelkoppeling op Woning is, staat de knop niet nogmaals bij de verdiepingen.
- **Instellingen** zet telefoons en standaardontvangers bij elkaar. De overige taken staan daarnaast of eronder op een smal scherm. Via **Mijn alarminstellingen** bekijk je je eigen overzicht.
- **Snel zoeken** vind je bij het vergrootglas bovenaan. Zoek op een taak, ruimte, melder, groep of gekozen telefoon. Typ bijvoorbeeld de naam van een telefoon en kies het alarm waarvoor je het geluid wilt testen. Zoeken en openen wijzigen niets.
- **Woning** toont de actuele meldingen. Bij één ruimte of als alle melders nog zonder ruimte zijn, kun je de eerste vijf metingen direct openen. Via **Alle ruimtes** vind je de hele lijst. Tik bij rust op een verdieping voor alle melders daar of op een ruimte voor de metingen. Ontbreekt een verdieping, wijs die dan in Home Assistant aan de ruimte toe. *Zonder verdieping* blijft beschikbaar zolang die indeling ontbreekt.
- **Bij alarm** staat elk incident bovenaan. Tik op de melding voor de bron, plaats, tijd, meldingen en acties. Een tweede alarm is apart te openen. Verderop in een lange lijst toont de knop bovenaan het aantal actieve alarmen, de alarmsoort en de ruimte. Tik erop om het incident te openen. Verschijnt er een alarm tijdens het aanpassen van een groep, tik dan op **Incidentdetails**. Met **Verder met bewerken** keer je terug naar je keuzes. Controleer ze opnieuw voordat je opslaat. Het onderbroken formulier blijft alleen in dit venster en bij hetzelfde account beschikbaar.
- Kies **Melders → Melder toevoegen → Veiligheidsmelders** en open **Configureren** in Home Assistant. Kies je toestel of voeg een eigen alarmingang toe. Zoek in AlarmMesh op naam, ruimte of verdieping. Met **Groepering** kies je verdieping, ruimte of alarmsoort. Kies **Geen** voor één lijst. Open een melder om te zien wat die ondersteunt. Via **Tekst op telefoon** pas je de eigen woorden aan.
- **Alarmgroepen** toont per kaart de melders, telefoons en acties. Tik op een onderdeel om het te wijzigen. Met de pijl omlaag of **Route** bekijk je de volledige route. **Alarmgroepen → Nieuwe groep** biedt de alarmsoorten van de gekozen melders. Geef de groep een naam en kies melders en telefoons. Kies alleen gewenste acties. Controleer de route vóór het bewaren. Bij rook is de telefoonlijst gedeeld. Wie acties mag starten en welke sirenes meeklinken zijn aparte keuzes. De sectieknoppen bovenaan springen naar de juiste keuze. De zoekopdracht beperkt ook *Kies getoonde*. Een actie of sirene wordt nooit door zo’n bulkkeuze geactiveerd.
- **Woning → Telefoons** toont de keuzes **Per alarm** en **Per telefoon**. Tik bij een alarm op een telefoon of bij een telefoon op een alarm. Daar pas je de ontvanger, het geluid en de prioriteit aan. **Ontvangers** opent de hele lijst. Alleen kijken schakelt niets in. De voorbeelden volgen de actuele privacykeuze. Zie de [telefoongids](phone-alerts.md).
- **[Woning → Stille oefening](#je-alarmroute-oefenen)** laat zien wie een melding zou krijgen en wat er bij uitval overblijft.
- **Logboek** toont de 100 recentste gebeurtenissen. Tik onderaan op **Oudere gebeurtenissen** of bovenaan op **Nieuwere gebeurtenissen**. Zoeken en filteren werkt over de hele bewaarde geschiedenis. De aparte lijst met rookmeldingen en sireneopdrachten verschijnt als je die openklapt.
- **Woning → Onderhoud** bundelt verbinding, batterij en testinformatie. Open een melder voor de details. Met **Meldingen op telefoon** kies je wie onderhoudsberichten ontvangt. Open **Herinneringen** en kies een rookmelder om een herinnering in te stellen of te wijzigen. Je kunt ook rechtstreeks op een waarschuwing op Woning tikken. Bij het tandwiel vind je toestelondersteuning en de installatiehulp met diagnose.

## Find a task

Open **Settings → Colour theme and motion** and tap a preview to apply **Aurora** (default), **Dune & Pine**, **Graphite & Gold** or **Classic** (the original teal palette). Home Assistant controls light and dark mode. Alarm and warning colours and labels stay consistent.

The panel, dashboard cards and phone incident view share the choice for your Home Assistant account in this browser or app. To opt in across devices, open **Settings → Arrange Home → Save and sync**. On the other device choose **Load account theme**. The layout stays local. If storage is blocked, the choice lasts while the panel stays open. It leaves your layout and alarm rules unchanged.

Use **Skip to content** to reach the heading from the keyboard. When there is no active alarm, open a detector to inspect its configured route. Select a group for its members or a destination for its settings. Active incidents take priority.

The administration panel follows the width available beside the Home Assistant sidebar. On small panels use the bottom bar. **Groups** opens **Alarm groups**. The gear opens **Settings**. See the [household card](household-alarms.md) for a shared status display.

- **Quick search** opens from the magnifying glass in the header. Search for tasks, rooms, detectors, groups or selected phones. Type a phone name and choose its alarm to jump to the sound controls. Use **Test sound** to review one test before saving. On Android **Try voice** speaks a separate sample using the device's text-to-speech settings. A critical test may be loud even in silent mode.
- **Home** shows live alarms first. Tap an alarm to open that incident. When quiet, select a floor for a filtered detector list or a room for its readings. In a single room or a home without area assignments, open the first five readings directly. Use **All rooms** for the full list. If an alarm arrives while you scroll through a long list, the button at the top shows the count, type and location. Select it to open the incident.
- Choose **Detectors → Add detector → Safety detectors** and open **Configure** in Home Assistant. Select a supported detector or assign a custom alarm input. Use **Grouping** to group by floor, room or alarm type. Choose **None** for a single list. Open the detector to inspect its capabilities and settings.
- **Alarm groups → New group** starts with the available alarm types. Choose detectors, recipients and any supported actions. Review the route and save. On an existing card, select the section you want to edit. Use the down arrow or **Route** to see the full list of detectors, recipients and actions. Bulk selection applies only to matching inputs or recipients. It leaves sirens and valves untouched.
- **Home → Phones** shows recipients **By alarm** or **By phone**. Select a phone within an alarm or an alarm within a phone to change the recipient, sound and priority. **Recipients** opens the full list. Opening an unselected phone leaves it unchecked. The iPhone and Android examples use the selected settings. An example sends nothing.
- **Home → Silent practice** shows what a detector would trigger. Select a detector if there is more than one. The **Logbook** keeps up to 100 previews locally for 90 days. If storage is blocked, they last only for this visit. In **Whole-home check → Silent drills**, review changed routes and the last preview per detector. You can clear the history and opt in to an on-screen reminder after 30 days.
- **Home → Maintenance** puts battery, fault, connectivity and test information together. Expand a detector for details. **Settings** also links to device support.
- **Logbook** shows the newest 100 events first, grouped by date. Use **Older events** and **Newer events** to move through the results. Search and filters cover the full retained history. The separate smoke and sounder history loads when expanded and counts starts across the entire selected period, even when only one page is visible. A request accepted by Home Assistant does not confirm delivery to a phone or the physical result of a command.
- **Incident details** opens an alarm during group editing. **Continue editing** returns to the interrupted form in this panel for the same account. Review any changed choices. Closing the panel or signing out ends the in-memory interruption.

Under **Settings → Colour theme and motion**, **Automatic** follows your system. **Reduced** removes animation and starts the walkthrough in manual mode. **Off** also removes transitions. Motion preferences stay on this device.

### What happens if a device goes offline?

Go to **Home → Silent practice → Whole home**. These previews send no commands. **Simulate an outage** removes one or more destinations in the preview. The table counts detectors with at least one route to a phone, siren or valve. **Route** opens the original configuration. **Back** restores your selection.

- **Dependencies** highlights reliance on one phone, unreachable destinations, conflicting preferences and missing test records. A test request cannot prove delivery.
- **Why this alert?** shows how groups and defaults affect the selected phone, including urgency and sound or Android channel. Open it from a detector to compare its recipients.
- **Two alarms** lets you pair different alarm types or practise two leaks. Clear either one first. A shared siren or valve may still be needed by the other incident. Each incident has its own phone requests.
- **Water valves** shows linked detectors and the latest reported position separately from previous closure reports. Recovery never reopens a valve. You can also reach this view from **Alarm groups**.

**Practise changed route** opens the detector again. New drill entries use local comparison values to distinguish replacements, sound or volume, priority, sirens, valves and extra actions. These values omit recipient names and message text. Older drills retain their previous comparison.

## Read the panel at a glance

When the home is quiet and more than one alarm type is present, the status bar shows the number of sources per type. Expand it for details. The single-room preview keeps all uncertain readings visible. Logbook date badges count matching events on the visible page.

After twelve seconds without an initial snapshot, you can retry or continue waiting. The last reading shown during disconnection is historical. Retrying only requests current data.

- Each state shows a symbol and a word, not only a colour: **Alarm**, **Fault** (for example an unreachable detector), **Unknown** and **Restored**. Leak and water-level readings use their own words and never mention smoke.
- **Home** shows the current situation and its main action first. On a wide panel, the shortcuts sit beside it and multiple floors have their own columns below. A single floor uses the available width for its rooms. On a phone, they follow one another. Each floor card says how many readings need attention.
- With several active alarms, the title counts them. Each alarm card names the alarm type, place, detector, start time and the phones for which Home Assistant accepted an alert request. Open a card for its incident. Other active incidents stay beside it on a wide panel and directly below the alarm on a phone.
- **Detectors** lets you switch between the full list and rooms. Use **More filters** to narrow the results and **Clear filters** beside the count to see the full list again.
- Each **Alarm groups** card lists its detectors and phones. **Change** beside a list opens that part of the group editor. Smoke groups share one phone list, so **Change** next to their phones opens the phone notification settings.
- On a phone, dialogs open at full width and follow the visible area when the on-screen keyboard opens. Every group editor keeps **Cancel** and **Review group** at the bottom, so the last choice and the save step stay reachable.

## Record what works on a detector

Open **Detectors**, select a smoke detector and choose **What works on my device?**. Other detector types have the same button in their details. Choose a function and record your own observation separately from what you saw in Home Assistant. You can mark a simulator run explicitly. **Save locally** keeps the report in this installation. Open **Preview of what you can share** to see the exact fields before copying. Each saved report also has its own preview and delete option. Device names, room names, local identifiers and exact times stay out of the copy. A report records your experience without changing detector settings.

## Follow an alarm by floor

**Silent practice** flags unavailable detectors, missing entities and unknown
readings in the picker. A configured receiver that cannot participate because
its reading is unavailable appears on the map even before playback, without
an active arrow. Expand **Why would these actions stay off?** for the underlying
checks. Practice uses Home Assistant's latest readings and sends no commands.

**Start request sent** means Home Assistant processed the request. **Activation
confirmed** requires matching feedback for that specific start. A late match
is labelled separately. Missing or unrelated feedback leaves activation
unconfirmed. A reported state cannot establish that the siren was audible.
The map keeps the start result visible when a later stop is recorded.

For a guided smoke drill choose **Home → Silent practice → Step by step**. Choose **Full route** to start with the list. Other kinds open directly on the route. Switch between **Home** and **List** at any step. Open a room to inspect the detector. You can pause, go back or finish manually.

Open **What if something goes offline?** and select a detector, phone, siren or valve. **Reset outages** or closing the drill clears these choices. They only affect this preview. A second detector of the same kind lets you follow shared routes and simulate recovery one source at a time. Two leak incidents can share a close request and still send separate phone notifications.

Select a phone to read its example and see the route, urgency, sound or channel where available. Private alerts keep personal text out of the example. For a water incident, the timeline separates the request from recorded position feedback. An active incident can also show the latest percentage from the matching position source. Recovery leaves the valve alone.

**Whole-home check → Silent drills** distinguishes opened, viewed and completed previews. A single-source walkthrough completed without a simulated outage provides the comparison baseline. Until then, the latest opening is used. A change in the number of phones, sirens or valves appears beside the detector. Optional 30-day reminders are local. A completed walkthrough cannot confirm device operation.

Open an incident from the overview or from its phone alert to follow the recorded route. Start requests, siren feedback and phone notification results come from that incident's records. The phone result shows what Home Assistant processed. Older incidents can have incomplete route history.

Floors come from the current Home Assistant area assignments. Detectors in areas without a floor appear under **Unassigned floor**. Phones appear together below the floors.

## Open and choose sources

After configuring AlarmMesh, administrators see **AlarmMesh** in the HA sidebar
at `/alarmmesh`. The panel uses your existing HA session and profile language
(Dutch/English), light/dark HA theme and local packaged assets. Other users keep
their normal access to the two overview entities; the management panel is admin-only.

Choose **Detectors → Add detector** to open AlarmMesh's existing integration
page, then **Configure**. This is the original entity selector and backend
validation. Saving changed options reloads the integration. Cancelling or invalid
input leaves the saved selection unchanged. No second source selection is stored.

**Add custom alarm input** is only for detectors that no regular list offers.
When you choose an entity that a regular list already accepts, for example the
alarm entity of a Nous E12 CO detector, the wizard says so and names the list:
*Carbon monoxide (CO) detectors* under **Configure**. It uses the same check as
that list and links to the AlarmMesh integration page. Your alarm type and
entity stay selected. A detector AlarmMesh already follows is reported as such.
A battery, test or measurement entity of a supported device points to the
device's alarm entity in the regular list. A measurement or diagnostic entity on
another device is refused with an explanation. Real candidates, such as a float
switch on a dry contact, continue as before.

**Handalarm** is bedoeld voor een noodknop met een alarm- en herstelstand.
Bij een bewegingsmelder (PIR), aanwezigheidsmelder of deur- of raamcontact
legt de wizard bij de bron uit waarom die niet geschikt is. Kies een andere
bron. De alarmsoort en de ingevulde naam blijven behouden. Voor CO₂ en
fijnstof ga je naar **Melders → Binnenklimaat**.

**Manual alarm** is for a call button with distinct alarm and reset states.
When you submit the source, the wizard explains why a motion, presence,
door or window sensor cannot act as a call button. Change the source in place.
The alarm type and optional name stay filled in. For CO₂ and particulate
readings, open **Detectors → Indoor climate**.

## Text on phone

Open **Detectors**, select a detector and fill in **Text on phone**. Smoke
detectors show the field in their detail view; CO, water and other readings have
a **Text on phone** button on their card. The live preview shows the alert the
phone receives for an active alarm from that detector, including the effect of
**Hide names and rooms**. See [phone alerts](phone-alerts.md#eigen-tekst-en-privacy).

## Panel screens

For more on the Logbook, see [activity, optional check reminders, detector
filters and group copies](activity-reminders.md).

The [maintenance guide](maintenance-tools.md) covers reminders, previews and diagnostic reports. Automatic maintenance notifications are off by default.

- **Home** starts with **Add detector** and device support when no detector is selected.
  Choose **Get started** to review one detector. The detector count opens the list of detectors.
  Open a floor to see its detectors or choose a room to inspect individual readings.
  **Readings by alarm type** shows the available measurements. Active incidents and
  detectors needing attention link directly to their details.
- **Detectors** lists only selected sources. Search is immediately available;
  additional filters are under **More filters**. The **Route** shortcut opens a practice view while there is no alarm.
  Each detector row also shows its available battery percentage, including zero,
  or an explicit unknown/low-battery indication. Values are not inferred from smoke status.
  Technical details are collapsed in the detector dialog; duplicate names in the
  same area include their source ID so they remain distinguishable. Open a row for the real HA state,
  source entity, assigned area, known device/model/manufacturer and groups. The
  Home Assistant button opens HA's entity information. No model, battery level or
  radio-contact time is guessed. Available cached diagnostics are shown when HA exposes them; missing data stays unavailable.
- **Detectors → By room** uses HA assignments, with entity assignment before device assignment.
  Only areas containing selected sources appear; others are under **No area**.
  Change assignments in HA, not in a second AlarmMesh room registry.
- **Groups** lets administrators create, rename, edit memberships and delete an
  organizational group. A detector can belong to several groups. Deleting asks
  for confirmation and does not delete any source. Smoke groups may be empty.
  A new group starts with its name and members. Use the section shortcuts
  to choose which detectors
  start actions, which sound together and which existing scripts run.
  **Sound together** is optional and off by default. Choose exact controls, review
  the source-to-target preview and acknowledge its limits before saving. The
  [linking guide](linked-sounding.md) lists profiles and stopping restrictions.

**Settings** shows the current choices for phone notifications, detectors, groups and maintenance. Group settings include optional actions.
**Set up phone alerts** opens the phone form with separate iPhone/Android controls,
permission help, save and test steps. Saving sends nothing. **Prepare test
notification** previews the request; only separate confirmation sends it.
Saving a recipient while automatic alerts are off does not enable delivery.
Device support and the catalog are on the settings page. Installation help includes diagnostics.

**Incidents** starts with the current alarm status, then previously observed
incidents and requests. **Maintenance** and **Logbook** summarize what is known;
their detailed evidence limits remain under an expandable explanation. Battery
information, a request receipt or a handled reminder never proves physical safety.
For temporary loss of a detector, use **Check connection**. **Replace detector**
is a separate, confirmed process; it never inherits permission to sound automatically.
See the [five-minute walkthrough and review](plain-language-review.md).

Names are trimmed, nonempty and at most 64 characters. A group can contain at
most 256 distinct references; at most 100 groups are stored. If another browser
saved first, the stale form is rejected: close it and reopen before reviewing
and saving again. No background overwrite happens. Unsaved form input is retained
while ordinary status pushes arrive. Escape or Close exits a dialog.

## Understand incomplete information

The smoke summary gives priority to reported smoke, even when another detector is unavailable. Home shows concurrent incidents of other kinds alongside it.
Only explicit usable off reports from every selected source mean **No smoke
reported**. Unknown, unavailable or missing information without active smoke
means **Smoke status indeterminate**, never silently off.

Source completeness is separate: complete / incomplete / not configured.
Complete describes current usable HA values, not a heartbeat, recent radio
message or detector health. Self-test behavior is not proof of smoke detection.
The panel shows current reports only, without invented events/history.

Removing a source from AlarmMesh options leaves its group references visible as
**No longer selected**. A renamed source is not followed automatically. Edit the
group to remove stale references or select the intended new source through the
existing integration options first. A temporarily missing selected source stays
selected and can recover under the same ID. Groups are never silently deleted.

Groups persist through HA restart and entry reload, in versioned HA storage
separate from options. Explicit deletion of the AlarmMesh configuration removes
its group storage. Keep a suitable HA backup before deleting wanted configuration.
Connection loss or unloaded integration hides the current status; reconnect
loads fresh backend data. It does not reuse an old green result as current truth.

## Local simulation and evidence

For the new linked-sounding controls use the separate **Linking** mode on port
**8129**, documented in the [linking guide](linked-sounding.md#reproduce-the-simulation).
The existing 8128 environment and the historical observations below are separate.

With PowerShell 7 and Docker, from the repository root:

```powershell
pwsh -NoProfile -File ./dev/panel-ui.ps1 -Action Start
pwsh -NoProfile -File ./dev/panel-ui.ps1 -Action Status
pwsh -NoProfile -File ./dev/panel-ui.ps1 -Action Stop
```

The default new instance uses exact HA **2026.11.1**, loopback port **8128** and a
read-only integration mount. Start first checks the port/configuration and writes
owned resource metadata to ignored `config/panel-ui/current-run.json`. Existing
instances are verified before use; stop preserves configuration/account/groups.
No installer/backup environment is reused. The ordinary bridge permits outbound
traffic and is not a LAN-egress firewall; no real device, account or MQTT is configured.

Open **http://127.0.0.1:8128/**, complete local test onboarding, add AlarmMesh with
**MVP Smoke A+B**, then choose **AlarmMesh** in the sidebar or open
**http://127.0.0.1:8128/alarmmesh**. The separate **Overview** simulation dashboard
contains four helpers for simulated smoke/unreachability. They do not operate
devices. Use only those helpers for acceptance and finish with all four off.

The current prepared instance is already onboarded and configured. Open the
panel directly; do not repeat onboarding. It has A+B, one assigned HA room and
one unassigned source, plus a saved two-member **Simulatiegroep**, with all helpers
off. Its actual UI/restart results and local phone/tablet screenshots are in the
central matrix below. The commands above also document a new clean setup.

The [central acceptance matrix](acceptance-matrix.md) distinguishes automated
checks, actual UI observations and unperformed items. Earlier hosted CI covers
the old committed payload, not this new local interface. Physical smoke detection,
real connection failure and production restart remain separate unperformed acceptance.


<a id="device-support-in-the-current-working-tree"></a>

## Device support

**Compatibility** searches the offline catalog by brand/model and filters provider
and function; it never discovers/selects/enables devices. **Detectors** separates
smoke reporting from sounder availability, with activation-only labels where no
safe stop is established. Details show available battery/fault/test/firmware
values; missing values stay unavailable. Value-change timestamps are not recent
radio contact. Requirements and troubleshooting IDs are folded away.

Target assignment shows only checked group members while retaining unsaved
choices when checking/unchecking a member. Non-controllable detectors can remain
smoke sources. Exact confirmation, actual control validation and existing source
selection rules remain in force. Read the [device guide](device-compatibility.md)
for model/provider conditions, reproducible evidence and the separate review URL.

<a id="guided-setup-and-group-troubleshooting-local-development"></a>

## Guided setup and group troubleshooting

Use **Home → Get started** for any alarm type. For the smoke checklist, open **Settings → Installation and technical help → Set up and check**. In Dutch use **Instellingen → Installatie en technische hulp → Instellen en controleren**.
The guide has five task entries: detectors, HA rooms, groups and actions, phone
alerts, and problem review. Groups have one destination, with separate server-derived
assessments for linked sounding and scripts inside that entry. No backend state
is merged or enabled by this presentation. Configured means saved/current metadata, not physically tested.
Optional-off and unsupported are distinct from attention needed. You can skip
steps, navigate away and return; saved configuration determines progress. There
is no second progress store or finish button that enables actions.

Open a group for a **Configuration check / Configuratiecontrole**. It distinguishes
disabled linking, no assigned sounders, stale source references, unavailable or
active smoke reports, changed mappings, model prerequisites, activation-only
limits and recorded request failures. Buttons open the existing detector details
or group form; there is no test, retry, mute or automatic enable action. Edits
still require the original validation and explicit confirmation before saving.

The check reads current pushed data and updates an open group detail. Existing
unsaved edit forms remain untouched. Losing the connection closes the detail and
clears current checks. Matching assignments do not prove that a device will sound
or that smoke detection/radio communication is healthy. Disabling a group does
not stop a sounder that is already active.

### Maintenance

[Onderhoudsmeldingen instellen](maintenance-tools.md#onderhoudsmeldingen-instellen) · [Maintenance phone messages](maintenance-tools.md#maintenance-phone-messages)

Choose a weekly summary, alerts for missing phone routes, replacement reminders or extended detector outage monitoring.
These options remain off until selected. Review the waiting time, dates and recipients before confirming.

Open **Maintenance / Onderhoud** from Home or Settings. Expand **Phone alerts**
to review maintenance notifications. Under **Check reminders**, choose a smoke
detector to create a reminder or open an existing one to change it. Viewing
these settings does not start a self-test or send a notification.

**Configuration to
review** lists missing sources/rooms, changed sounder mappings, missing scripts
and saved phone recipients, with a button to the existing editor or detector
details. Disabled options stay off; a stale saved assignment remains visible
until you explicitly replace/remove it. A saved phone recipient can be removed
in its form; cancelling discards that draft.

**Device reports** lists battery percentage, binary low-battery/fault indications,
source/control availability and the retained self-test request. The links must
belong to the same device/provider/configuration; unrelated entities are never
matched by their names. Missing, invalid and unsupported values remain Unknown.
At or below **20%** is a maintenance threshold. The display changes no smoke
status or incident rule. In this local build, separately enabled
[maintenance messages](maintenance-tools.md) can use that same threshold;
they default off. Off means no problem
reported in the available value, not that a detector is healthy. HA timestamps
do not establish radio contact. The retained self-test request, activity and
explicit device result remain distinct; absence of a result never means success.

### Incident details

Incident details show current smoke sources and rooms, involved groups and
sources still awaiting explicit no-smoke values. Request summaries separate
sounder, phone and script requests from device self-test results. Recorded start
and confirmed recovery times come from the existing bounded ledger; source
arrival order and individual command times are not recorded and are not invented.
An old recovery receipt is not current smoke truth. No new history is stored and
the existing retention period is unchanged. HA acceptance never confirms physical
sound, delivery or external script effects.

The [usability review](usability-review.md) records the published baseline's visual
checks. The new maintenance/example/diagnosis screens have separate
[current evidence and outstanding visual checks](maintenance-tools.md#local-review-and-evidence).


<a id="incident-features-in-the-current-working-tree"></a>

## Incident features

**Settings** now contains Companion recipients, per-recipient toggles, previews and
separately confirmed test notifications. The compatibility catalog is accessible
there. **Groups** adds explicit incident origins and ordered existing HA scripts
for start/recovery, with exact configuration confirmation. **Incidents** separates
current smoke, sounder requests, deliveries, scripts and device-test outcomes.
Detector details offer a built-in test only for an actual reviewed control.

Read the [incident guide and current evidence](incident-features.md) for supported
models, limits, receipt retention and the separate simulation on port 8131.
New automation defaults off. The existing guided setup/configuration checks above
remain; a read-only navigation button never performs an action. Background pushes
preserve forms; disconnect removes current status and disables submission while
retaining configuration drafts. Visual acceptance of these new screens is open.

Saved assignments that become unavailable or change identity are now retained and
marked in the editor. Choose a current control explicitly to replace one, or
remove it deliberately. Script ordering has Up/Down controls with contextual
keyboard labels. A confirmation locks the reviewed choices until Back/Cancel;
disconnect disables execution without losing the draft. Self-test confirmations
follow only their own request's activity/result. Incident details also show groups
and sources still awaiting explicit no-smoke values. See the
[finishing review](finish-review.md) for current evidence and open visual checks.

<a id="matter-and-local-drafts--current-unpublished-review"></a>

## Matter and local drafts

Matter smoke entities can join the existing source selection and mixed-provider
groups. Detector details show endpoint functions, honest transport information,
separate CO/interconnect information and optional explicit HA self-test requests.
There is no reviewed Matter sounder, stop or mute action. A completed request is
not a passed physical test. Follow [Matter setup, model matrix and limitations](matter-support.md)
and [current automated/visual evidence](matter-review.md).

The main configuration forms can keep an unsent local draft through a full browser
reload. Continue or discard it explicitly; it expires after two hours and never
restores confirmation. If identities changed, discard and reopen; if another
browser saved first, the original revision is still rejected. Private browser
storage may not retain drafts. See the guide for exact fields and privacy limits.

<a id="alarm-route-and-guided-source-recovery-local-review"></a>

## Alarm route and guided source recovery

In **Detectors > detector details > View alarm route**, inspect all associated
groups at once. Shared sounder targets show one eligible request and each group's
reason. Phone recipients follow their global incident rules; scripts retain each
group's start/recovery order. Opening, refreshing and closing perform reads only.
The same route is reachable from the group's existing action example.

**Maintenance > Recover source** distinguishes temporary unavailability, a missing
entity and changed identity. Temporary outages need provider investigation, not
replacement. Recovery uses explicit separate saved steps because HA options and
groups have no shared transaction:

1. Disable affected group linking/scripts and global incident notifications.
2. In the existing HA source options add the replacement, retaining the old source.
3. Reopen recovery, choose the already selected replacement and explicitly choose
   memberships. Review old/new source and groups, then confirm.
4. Review origins, controls, scripts and notifications separately. The replacement
   inherits no origin permission or sounder binding. Remove the old source through
   HA options only when appropriate. History/reminders are never reassigned.

The group step saves all chosen memberships atomically. Failed writes leave groups
unchanged; stale or repeated submissions conflict. Active affected smoke, any
running self-test, a changed identity or missing/non-clear candidate blocks it.
Reload/reopen derives progress from stored options and groups. If the acknowledgement
is lost, refresh to see saved state; never assume a failed connection rolled back a save.
Closing the guide or removing a source is not proof of smoke clearance. Existing
independent groups remain unchanged. Replacing an identity under the same entity ID
continues to use its existing identity review, available in detector details.

The self-test dialog's **Refresh data** fetches a fresh authenticated snapshot,
rechecks whether the test is available and clears the previous acknowledgement.
It never sends a test request. Only the dialog's own request ID can display a result.
These are software controls, not physical-device validation.

## Local usability review

See the [morning review](morning-review.md) for the five-minute simulator tour,
before/after evidence, actual browser coverage and automated validation. No physical
smoke detection, phone delivery or sounder output was tested in this UI review.

<a id="clearer-sound-roles-and-phone-routes-local-development"></a>

## Clearer sound roles and phone routes

The group choice **Do not sound along / Niet laten meeklinken** leaves smoke
reporting intact and does not disable the detector's own smoke alarm. The other
choice explicitly allows supported remote sound when another detector reports
smoke. Existing confirmation, capability checks and default-off behavior remain.
Provider-specific stop limitations are available under Technical information.

Both the single-detector route and My alarm settings use phone cards. Selected
phones appear first, including unavailable selections and their reason. Unselected
phones are collapsed under a counted list. Critical profiles and sound settings
remain visible; readiness is not a claim of receipt or audible delivery.
See the [local clarity review](clarity-review.md) for evidence and limits.

## Aan de slag / Get started

**Nederlands** — Kies **Woning → Aan de slag** of open de gids via **Instellingen**. Je kunt starten met één melder. De gids toont de actuele keuzes en opent de bestaande formulieren. Verdergaan of afronden slaat zelf niets op.

1. **Melder**. Zoek op naam of ruimte. Kies voor een nieuwe melder de alarmsoort en volg de aanwijzingen voor **AlarmMesh → Configureren** in Home Assistant. Controleer de bestaande selectie voor je bevestigt. Ga daarna terug naar **Woning → Verder instellen** en kies de juiste melder. Zie je die knop niet, gebruik dan **Aan de slag**.
2. **Telefoons**. Rookmelders delen één lijst. Voor de andere alarmsoorten gelden de standaardtelefoons zolang de melder geen groep heeft. Een groepslijst vervangt de standaardkeuze, ook wanneer de groep leeg is. Een bewaarde keuze met meldingen uit betekent niet dat er een bericht vertrekt.
3. **Groep**. Je mag deze stap overslaan. Bij een nieuwe groep is je melder alvast gekozen. Controleer de groep en de ontvangers vóór je opslaat. Koppeling en klimaatacties blijven standaard uit.
4. **Oefenen**. Bekijk de route voor één melder of open de woningcontrole. Beide voorbeelden zijn stil. Ze bewijzen geen fysieke werking of ontvangst.

Bij de overstap naar Home Assistant onthoudt de gids alleen de alarmsoort en de starttijd in het huidige tabblad, per gebruiker en installatie. De terugkeerknop is maximaal één uur geldig. Als de browser opslag blokkeert, kun je de gids gewoon opnieuw openen. Binnenklimaat blijft apart van veiligheidsmelders.

**English** — Choose **Home → Get started** or open the guide from **Settings**. One detector is enough. The guide reads existing choices and opens the usual editors. Moving between steps or finishing does not save settings.

1. **Detector**. Search by name or area. To add a detector, choose its type and follow the instructions for **AlarmMesh → Configure** in Home Assistant. Check existing selections before confirming. Return to **Home → Continue setup** and choose the detector. If the shortcut is missing, use **Get started**.
2. **Phones**. Smoke detectors share one list. Other detector types use defaults until assigned to a group. Group recipients replace defaults, even when the group has no recipients. A saved phone with notifications off will not receive the alert.
3. **Group**. This step is optional. A new group starts with the chosen detector selected. Review the recipients and actions before saving. Linking and automatic climate actions remain off by default.
4. **Practise**. Preview the detector route or open the whole-home check. Neither preview sends commands or proves delivery or physical operation.

When switching to Home Assistant, the guide remembers only the alarm type and start time in the current tab, scoped to the user and installation. The return shortcut expires after one hour. If storage is blocked, reopen the guide. Indoor climate stays separate from safety detectors.

## Woningcontrole / Whole-home check

**Nederlands** — Open **Onderhoud → Woningcontrole**. Bij meerdere melders kan dat ook via **Woning → Stille oefening → Hele woning**. Met één melder opent de oefening eerst diens route. De woningcontrole is ook bereikbaar via **Mijn alarminstellingen**.

- De tellers tonen melders met een bruikbare status, melders met minstens één beschikbare telefoonroute, unieke inzetbare sirenes en lage batterijen onder de melders met batterijgegevens. Een gedeelde sirene telt één keer. Een ontbrekend batterijgegeven telt niet als volle batterij.
- Kies **Aandacht** voor onder meer een onbereikbare melder, lage batterij of geblokkeerde bestemming. **Geen telefoon gekozen** is een aparte selectie. Bewust uitgeschakelde meldingen zijn geen storing.
- Zoek op melder, ruimte of telefoon. Klap een melder open voor de betrokken groepen, ontvangers en acties. Open de melder, de telefooninstellingen of een groep om iets na te kijken. Terug brengt je naar de selectie.
- Elke melder wordt afzonderlijk bekeken. Een gesloten gemelde kraan krijgt geen nieuwe sluitopdracht in het voorbeeld. Een aangenomen dichtstand geldt niet als bevestiging. Een herstelactie staat apart van een actie bij alarm.

De controle gebruikt de beschikbare gegevens in Home Assistant. Ze stuurt geen berichten of opdrachten en bevestigt geen radioverbinding, bezorging, geluid of fysieke kraanstand. Een actief alarm krijgt voorrang. Klimaatregels blijven apart.

**English** — Open **Maintenance → Whole-home check**. With multiple detectors you can also use **Home → Silent practice → Whole home**. With one detector, practice opens its individual route first. You can also use **My alarm settings**.

- The counters show detectors reporting a usable state, detectors with an eligible phone route, distinct eligible sirens and low batteries among detectors with battery data. Shared sirens count once. Missing battery data does not count as a full battery.
- **Attention** highlights unavailable detectors, low batteries and blocked destinations. **No phone selected** is a separate filter. Deliberately disabled notifications are not faults.
- Search for a detector, area or recipient. Expand a detector to review groups, phones, sirens and actions. Open the detector, phone settings or a group to review the setup. Back returns to the selection.
- Each detector is considered separately. A valve reported closed needs no further close request in the preview. An assumed position is unconfirmed. Recovery actions are labelled separately.

The check uses available Home Assistant data. It sends no messages or commands and cannot confirm radio contact, delivery, sound or physical valve position. A live alarm takes precedence. Climate rules remain separate.

## Family drill, incident links and dashboard card

Open **Home → Silent practice** or **Detectors → a detector → What happens if smoke is reported?**. The drill reads the configured routes. Choose **Full route** to see the sounders, phones and actions together, or **Step by step** to follow the highlights. Skipped receivers have no signal line. Open a destination for its groups and limitations. On a live smoke report the drill closes and the incident screen takes priority.

Smoke alerts carry the incident's relative HA URL in both mobile notification fields. Opening it requires the usual panel permissions. Incident observations follow the activity history limit of 30 days and 1,000 entries. A missing reference opens an explanation. [Companion notification links](https://companion.home-assistant.io/docs/notifications/notifications-basic/#opening-a-url)

In a UI-managed dashboard, register `/alarmmesh-assets/dashboard.js?v=0.2.0-beta.23` once as a **JavaScript module** under **Settings → Dashboards → Resources** (advanced mode). Then **Edit dashboard → Add card → AlarmMesh**. For a manual card, use `type: custom:alarmmesh-family-card`. In YAML-managed dashboards declare the same URL under `lovelace.resources` with `type: module`. The card uses the panel's administrator permissions. [Home Assistant custom dashboard cards](https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/)

For maintenance, open **Detectors → a detector → Record maintenance**. Choose a date and the type of entry. After a lost reply, use **Check saved entry**. The journal retains the latest 500 entries per integration and binds each to the registered detector identity. The [five-minute family tour and local evidence](family-review.md) cover all four tasks.

## Woningcontrole en wijzigingen / Home checks and changes

**Onderhoud → Woningcontrole** groepeert ontbrekende gegevens, onbereikbare bestemmingen en keuzes zonder telefoon. Tik op een melder of groep om de relevante instelling te openen. **Bewust zonder telefoon** onthoudt je keuze in deze browser voor deze gebruiker. Je kunt ze intrekken. Bij een gewijzigde route vraagt AlarmMesh opnieuw aandacht. Deze keuze wijzigt geen meldingen en verbergt geen storing. Een actief alarm krijgt voorrang.

**Melders** toont de ingestelde route per melder. Tik op de groep of bestemming om die aan te passen. Met **Stille oefening** controleer je de actuele gegevens zonder iets te versturen. **Alarmgroepen** vergelijkt de bestemmingen vóór en na bewaren of verwijderen. Bekijk ook de waarschuwing als de laatste telefoon wegvalt of de prioriteit daalt. Overlappende groepen tellen mee. Een watermelder buiten alle groepen gebruikt de standaardtelefoons. Een groep met een lege telefoonlijst overschrijft die standaard. Rookmeldingen gebruiken de gedeelde instellingen.

**Binnenklimaat → Metingen indelen** heeft twee delen.

- In **Voor iedereen** kies je wat alle gebruikers in Woning zien. Filter op ruimte en kies bijvoorbeeld alleen temperatuur, luchtvochtigheid of CO₂. Kijk het aantal na voor je bevestigt. Alle gefilterde pagina’s tellen mee tot 1000 metingen. Entiteiten, metingen en regels blijven ongewijzigd.
- In **Mijn indeling** zet je favorieten met de ster vooraan en rangschik je binnen elke ruimte met de pijlen. Waarschuwingen blijven voorrang krijgen. Open een sensornaam voor een korte naam. Open **Indeling herstellen** en kies **Persoonlijke indeling herstellen**. Dit wist namen, favorieten en volgorde. De gedeelde zichtbaarheid blijft behouden.

De persoonlijke indeling staat eerst alleen in je browser. Klap **Synchronisatie uit · Alleen dit toestel** open. **Synchroniseren met mijn account** laadt je bestaande indeling uit AlarmMesh in Home Assistant. Bij het eerste gebruik wordt je lokale indeling opgeslagen. Kies op elk ander toestel afzonderlijk voor synchronisatie. Open het paneel opnieuw of kies **Accountindeling herladen** om andere wijzigingen te zien. Bij een conflict blijft de al bewaarde versie behouden. **Sync stoppen** behoudt je plaatselijke kopie. Wil je de accountindeling wissen, herstel die dan vóór je de synchronisatie stopt.

**24 uur** laadt op aanvraag een korte grafiek. **Grafiek** opent de uitgebreide geschiedenis. Een richtingspijl gebruikt drie stijgende of dalende waarden uit dit paneelbezoek, over minstens één minuut binnen een kwartier.

**Onderhoud → Waterkraan controleren** toont voor herkende FrankEver FK-BV05-toestellen de hoofdschakelaar, positiemeting en opgeslagen kraanactie. De anonieme diagnose bevat geen namen of apparaat-ID’s. De fysieke stand blijft afzonderlijk te controleren.

**Logboek → Meer filters** combineert verdieping, ruimte en alarmsoort op basis van beschikbare gegevens. Per pagina zie je maximaal 100 gebeurtenissen. Open het incident voor de volgorde en de tijd sinds de eerste melding. Bij ontbrekende tijdstippen blijft de tijd onbekend. Een aanvaarde opdracht bevestigt geen ontvangst op een telefoon. **Anonieme tijdlijn kopiëren** gebruikt alleen de alarmsoort, relatieve tijden en vaste omschrijvingen.

### Home checks and personal layouts

**Maintenance → Whole-home check** groups problems and phone suggestions. Select the affected item to review it. **Intentionally no phone** records a reversible preference for this browser and user. A changed route brings the suggestion back. Alerts and faults remain unaffected. Live incidents take priority.

**Detectors** shows each configured route. Select a group or destination to edit it. A silent drill reviews the current route without sending commands. **Alarm groups** compares destinations, sounds and priorities before saving or deleting. Look for last-phone and lower-priority warnings. Overlapping groups count. An ungrouped leak detector uses default phones. An empty group phone list overrides the defaults. Smoke alerts use shared settings.

**Indoor climate → Arrange readings → For everyone** controls which readings appear on Home for all AlarmMesh users. Choose a room or metric and check the count before confirming. The change covers all filtered pages, up to 1,000 readings. Entities, measurements and rules keep working.

Use **My layout** to star favourites and move readings within each room. Warnings have priority. Open the sensor name to set a short label. Expand **Reset layout**. **Reset personal layout** clears names, favourites and order while preserving shared visibility. **24 hours** loads a small chart on demand. **Chart** opens the full history. A trend arrow uses three consecutive rises or falls observed during the current session over at least one minute within fifteen minutes.

Layouts are local by default. Expand **Sync off · This device only**. **Sync with my account** loads the existing layout from AlarmMesh in Home Assistant or saves your local layout on first use. Opt in separately on each device. Reopen the panel or reload the account layout to see changes. Conflicting writes are rejected. Stopping sync keeps a local copy. To clear the account layout, reset it before stopping sync.

**Maintenance → Check water valve** shows the recognised FrankEver FK-BV05 main switch, position reading and saved action. Copy anonymous diagnostics without device names or IDs. Verify the physical position separately.

**Logbook → More filters** combines floor, room and alarm type where metadata is available. Pages hold up to 100 events. An incident shows elapsed times where recorded. Acceptance by Home Assistant does not confirm phone delivery. **Copy anonymous timeline** includes only the type, relative times and fixed descriptions.

## Waterkraan sluiten / Close water valve

**Alarmgroepen → Nieuwe groep → Nieuwe waterlekgroep → Waterkraan sluiten**.
Kies de lekmelders en vink alleen de juiste waterkraan aan. Controleer per melder
welke kranen en telefoons reageren, ook in andere groepen. Sla daarna op.
Laat de lijst leeg om de actie uit te laten. Gebruik **Stille oefening** voor
een voorbeeld zonder opdrachten. De lijst bevat bereikbare, geregistreerde
Home Assistant-waterkranen die sluiten ondersteunen. De oorspronkelijke
apparaatklasse en actuele rapportage moeten beide water aangeven. Een
andere naam of een handmatig aangepaste klasse volstaat niet. Vergelijk
naam, ruimte indien bekend en entiteits-ID met je hoofdkraan.

Gelijktijdige lekkages delen één sluitopdracht tot de laatste betrokken
melder droog is. In **Logboek** betekent **Sluitopdracht verstuurd** dat
Home Assistant de opdracht aanvaardde. **Sluiten bevestigd** vereist binnen
één minuut een gemelde gesloten stand. **Sluiten mislukt** wijst op een
ongeldig doel of een fout. **Sluiten onbevestigd** verschijnt bij uitblijvend
antwoord, verbindingsverlies of een onderbroken controle. Controleer de
kraan zelf. Ook na een herstart wordt de opdracht niet herhaald.

**Alarm groups → New group → New water leak group → Close water valve**.
Select leak detectors and tick the intended water valve. Review each route,
including overlapping groups, before saving. An empty selection leaves this
action off. Silent practice previews the route without dispatch. Native
Home Assistant valves must be registered for water and support closing. A name or class
override alone cannot qualify a valve. Check the name, area if available
and entity ID. Simultaneous leaks share one request until all involved
detectors report dry.

**Logboek / Logbook** shows a sent request separately from a closed state
reported within one minute. A rejected or unavailable target shows **Close
failed**. A timeout, lost connection or interrupted wait shows **Closure
unconfirmed**. Check the actual position. A valve error does not block phone
alerts. There is no automatic retry after restart or automatic opening on dry.
Controleer de fysieke stand zelf. Bij droogmelding opent AlarmMesh de kraan nooit.

### FrankEver FK-BV05 · experimenteel / experimental

Open **Waterkraan controleren** in de waterlekgroep. Voor dit profiel moeten de hoofdschakelaar en de positiemeting in procenten bij hetzelfde toestel en dezelfde MQTT-integratie horen. Het standaardonderwerp is `zigbee2mqtt`. Een ontbrekende meting of afwijkende registratie kan de keuze verhinderen. Gebruik geen willekeurige schakelaar als vervanging. De actie staat standaard uit. AlarmMesh vraagt uitsluitend sluiten aan. Alleen een uitgeschakelde hoofdschakelaar en een nieuwe melding van 0% na de opdracht gelden samen als bevestiging. Controleer de echte stand zelf.

Open **Check water valve** in the leak group. This opt-in profile requires the same device, MQTT config entry and standard Zigbee2MQTT discovery IDs for the main switch and percentage position. The [device definition](https://www.zigbee2mqtt.io/devices/FK-BV05.html) distinguishes the measured `position` from the requested `threshold`. Unrelated switches are excluded. Only a close request is sent. Confirmation requires both off and a new 0% report after dispatch within the feedback window. A previous zero is insufficient. Verify the physical position independently. Tested with simulated entities only.

## Hitte en rook / Heat and smoke

**Alarmgroepen → Nieuwe groep → Nieuwe hittegroep**. Kies onder
**Hittemelders die het alarm starten** de bronnen en onder **Sirenes die
meeklinken** de bedienbare rookmelders. Kies de telefoons voor hitte en
controleer per melder de route met **Controleer groep → Groep bewaren**.
Bij een bestaande groep opent **Sirenes die meeklinken** meteen die keuze.
Laat de sirenelijst leeg voor alleen de normale hittemelding. **Stille
oefening** toont de verwachte route zonder opdrachten of meldingen.

Omgekeerd kan een rookgroep een hittemelder met een ondersteund sireneprofiel
laten meeklinken. Open **Samen laten afgaan** op de rookgroep. Kies de
rookbronnen bij **Melders die het groepsincident mogen starten**. Vink
**Samen afgaan inschakelen** en de gewenste sirenes aan, controleer de
verbindingen en bevestig. De gedeelde rooktelefoons blijven apart ingesteld.

**Alarm groups → New group → New heat group**. Choose **Heat detectors that
start the alarm**, then **Sirens that sound together** and the phones for
heat alerts. Use **Review group → Save group**. On a smoke group, select
**Sound together** to include a heat detector with a supported siren control.
Check the smoke origins and target list before confirming. The shared smoke
phone list is unchanged. Empty siren lists leave linking off.

A heat incident keeps its own name, alarm type, phone text and incident link.
An active smoke or heat source keeps a shared siren in use. Automatic stop
requires a profile that supports it, a start attributed to this running
instance and clear reports from all involved detectors. After restart the
integration does not take ownership of an existing sound. A start-only
device may time out on its own or keep sounding. Verify actual behavior on
the device. A command in the logbook cannot confirm audible sound.

### Lokale proefopstelling / Local simulator

In the Incidents simulator, open **Settings → Devices & services → AlarmMesh
→ Configure**. Keep the existing selections. Include **Wasruimte (hitte)**
under heat detectors, **Wasmachine Water leak** under leak detectors and
**SIMULATED A - HS1SA-E-PLUS** under smoke detectors. Use **Hoofdkraan (sim)**
for water and **SIMULATED A** for the heat group. A custom name such as **Hal**
takes precedence in the group editor for `binary_sensor.catalog_a_smoke`. Only the simulated phones
receive test requests. The mock Develco HESZB-120 exposes a separate siren
for the reverse path. Its Zigbee2MQTT alarm input is called `smoke` even
though it represents heat.

For a new simulator, use the Incidents mode in `dev/panel-ui.ps1`. On an
existing installation the selector can be called **Configure** or
**Configureren**. Use **Developer tools → Actions → alarmmesh_simulation.set_detector**
only in this local simulator. Choose `binary_sensor.wasruimte_smoke` or
`binary_sensor.wasmachine_water_leak` and state `on`, then `off` to clear.
Inspect **Logbook**. The valve remains closed after recovery.


## Woning indelen en toestellen vervangen

- **Instellingen → Woning indelen** toont direct een voorbeeld. Kies Compact, Standaard of Ruim. Verplaats verdiepingen met de pijltjes, markeer kamers met de ster en kies tot drie snelkoppelingen. Een actief alarm houdt voorrang.
- **Woningcontrole → Volgende stappen** bundelt ontbrekende telefoons, oudere telefoontests, onderhoud en eerdere onbevestigde kraanopdrachten. Een oudere test zegt niets over de huidige bereikbaarheid. Stille oefeningen bewaren in deze browser de bronverwijzing, de soort, het tijdstip en een vergelijkingsgetal voor de route. De datum is het moment waarop je het voorbeeld opende.
- **Instellingen → Telefoon of melder vervangen** werkt per onderdeel. Registreer een telefoon eerst in de Companion-app. Kies bij een nieuw type telefoon opnieuw het passende profiel. Voeg een nieuwe melder van dezelfde alarmsoort eerst toe via Configureren. Controleer en bevestig elke wijziging afzonderlijk. Rookgroepen gebruiken het bestaande herstelproces. Controleer bij hitte en water welke sirenes of kranen de groep mag aansturen. Kijk de route van beide melders na, ook de standaardtelefoons voor een melder zonder groep. Verwijder daarna pas het oude toestel in Configureren. Historiek en testbewijs horen bij het oorspronkelijke toestel.
- Open een incident en bekijk **Bij alarm · verwacht en vastgelegd**. Het privérapport kan namen en technische verwijzingen bevatten. Deel bij voorkeur de anonieme vergelijking. Een aanvaarde opdracht bewijst geen ontvangst of fysieke werking. Bij oudere of verlopen gegevens kan bewijs ontbreken.
- **Binnenklimaat → Grafiek** toont 24 uur, 7 of 30 dagen op aanvraag. Klap **Dagcijfers en kamers vergelijken** uit voor een tweede sensor van dezelfde meetsoort en eenheid. Het gemiddelde telt beschikbare meetpunten even zwaar. De bewaarde periode hangt af van Recorder. De eerste en laatste dag kunnen onvolledig zijn. Een verborgen meting kan nog steeds een regel hebben. Een waarschuwing voor overlappende uren wijzigt geen regels.

## Arrange Home and replace devices

- **Settings → Arrange Home** provides a live preview. Choose Compact, Standard or Spacious, move floors, star rooms and select up to three shortcuts. Active alarms take priority.
- **Whole-home check → Next steps** collects missing phones, older phone tests, maintenance and past unconfirmed valve requests. An older test does not establish current reachability. Local drill entries contain a detector reference, type, preview time and a route comparison value.
- **Settings → Replace a phone or detector** reviews one change at a time. Register a replacement phone in the Companion app first. Review incompatible profiles manually. Select a replacement detector of the same kind in Configure before starting. Check each group, including any sirens and valves. Smoke groups use the existing recovery flow. Check both routes and ungrouped defaults before deselecting the old detector. Existing incidents and test evidence stay with the original device.
- In an incident, open **On alarm · expected and recorded**. Private reports can contain names and identifiers. Prefer the anonymous comparison for support. Accepted requests do not confirm physical operation or receipt. Earlier or expired records may lack evidence.
- **Indoor climate → Chart** offers 24 hours, 7 or 30 days on demand. Expand **Daily values and room comparison** and choose a sensor of the same metric and unit. Averages weight recorded samples equally. Recorder retention limits available history and boundary days can be partial. Hidden readings can still have enabled rules. Overlap warnings never change rules.
