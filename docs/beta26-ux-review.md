# AlarmMesh 0.1.3-beta.26 · Beoordeling van het ontwerp

> Dit is de oorspronkelijke vergelijking van bèta 25 met de eerste lokale bèta 26 (`f07c7a8`). De [laatste UX-beoordeling](beta26-ux-refinement.md) bevat de nieuwe bediening, metingen en resterende beperkingen. Volg voor de actuele stappen de [gebruikersgids](panel.md).

De lokale kandidaat vertrekt van bèta 25, commit `4b0bae3`. De [gebruikersgids](panel.md) beschrijft de bediening. Open na deze proef lokaal `config/beta26/index.html` in een browser. Kies een scherm, breedte, taal en thema. De pijlen wisselen van scherm. Via de afbeelding open je de oorspronkelijke PNG. De galerij bevat ook de drie ontwerpen en een rondgang in de Home Assistant-simulator.

## Waar gebruikers tijd verloren

- Op een telefoon namen de status en snelkoppelingen bijna het volledige eerste scherm in. Nu staan onder de samenvatting drie directe acties. De eerste verdieping begint bij 390 px rond 429 px vanaf de bovenkant, voorheen rond 770 px. De naam van een verdieping opent de gefilterde lijst. Een ruimte opent haar metingen. Ontbrekende toewijzingen blijven zichtbaar.
- De stappen voor rook, hitte en water verschilden sterk. Iedere groep toont nu de weg van melder via telefoons naar acties. Open één onderdeel, zoek of filter en controleer de gevolgen per melder. De gedeelde rooklijst blijft herkenbaar. Meerdere leden of telefoons kiezen verandert geen kraan- of sirenekeuze. Een vervangen doel vraagt opnieuw controle.
- Om te zien wat één telefoon ontvangt moest je groepen nalopen. **Per telefoon** bundelt de routes. **Per alarm** toont standaardinstellingen, uitzonderingen en de rechtstreekse ingang naar **Geluid**. Het voorbeeld volgt de privacykeuze en de beschikbare telefooninstellingen. Een voorbeeld doet geen verzendpoging.
- Een alarm onderbrak het werk in een formulier. Via **Incidentdetails** kun je nu de bron, verstreken tijd, andere incidenten en opdrachtresultaten bekijken. **Verder met bewerken** brengt je terug. Een verlopen controle blijft ongeldig. Concepten blijven alleen in het geopende paneel en bij hetzelfde account beschikbaar.
- Onderhoud herhaalde technische informatie per toestel. Batterij, bereikbaarheid en storingen krijgen voorrang. Details staan per melder ingeklapt. Het Logboek ordent gebeurtenissen per datum. De laatste twintig stille oefeningen staan alleen tijdens het bezoek in het Logboek.
- Een telefoonlink en de gezinskaart hebben een andere doelgroep dan het beheerpaneel. De telefoonlink blijft beperkt tot het betreffende incident en de bestaande rechten. Op de gezinskaart onderscheidt ook de toegankelijke knopnaam de alarmen. Alle drie gebruiken dezelfde herkenbare typografie, iconen en statuswoorden.

## Drie ontwerpen

Voor de implementatie zijn van elke richting een wireframe en een uitgewerkt prototype gemaakt op 390 en 1250 px. Onderstaande beoordeling op vijf punten is een ontwerpafweging. Er is geen gebruikersonderzoek met gezinsleden uitgevoerd.

| Criterium | A · Woning | B · Taken | C · Actueel |
|---|---:|---:|---:|
| Gebruiksgemak | 5 | 4 | 4 |
| Vindbaarheid | 4 | 5 | 3 |
| Snelheid van bediening | 4 | 5 | 5 |
| Leesbaarheid | 5 | 4 | 4 |
| Visuele kwaliteit | 5 | 4 | 4 |
| Mobiel | 5 | 4 | 5 |
| Gelijktijdige incidenten | 3 | 2 | 5 |
| Grote woningen | 4 | 3 | 5 |
| Onderhoudbaarheid | 4 | 5 | 3 |

**A** geeft een vast oriëntatiepunt per verdieping. **B** maakt dagelijkse taken vindbaar, maar zes knoppen verdringen de kamers. **C** helpt bij meerdere alarmen en heeft minder houvast in rust. De gekozen combinatie toont A met drie vaste acties uit B en schakelt bij alarm over op de prioriteitenlijst van C. De mobiele navigatie blijft onderin. De breedte van het paneel bepaalt het aantal kolommen. Lange formulieren houden een begrensde breedte en een bereikbare controleknop. Bij smalle panelen blijft de hele beschikbare breedte bruikbaar.

Het ontwerp bouwt voort op de [gebiedsindeling van Home Assistant](https://www.home-assistant.io/dashboards/dashboards/), [adaptieve navigatie van Material](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns), [lijsten met details op grote schermen](https://developer.android.com/develop/adaptive-apps/guides/list-detail) en [Apple HIG over onderbrekingen](https://developer.apple.com/design/human-interface-guidelines/alerts). Voor waarschuwingen en bediening zijn [alarmstatussen bij Nest](https://support.google.com/googlehome/answer/9249081) en [WCAG 2.2](https://www.w3.org/TR/WCAG22/) gebruikt als referenties.

## Klikken van startpunt tot bediening

Een navigatiestap opent een pagina, een venster of een ingeklapt onderdeel. Het startpunt is **Woning**, behalve waar anders vermeld. Een getal telt tikken op de route bij een bestaande gezinswoning met meerdere alarmsoorten. Een veld invullen of selecteren telt als één inhoudelijke keuze. Verplichte controles en bevestigingen staan apart. Scrollen en optioneel zoeken tellen niet mee.

| Taak | Bèta 25 | Bèta 26 | Daarna of bijzonderheid |
|---|---:|---:|---|
| Actief incident openen | 1 | 1 | Andere actieve incidenten blijven te kiezen |
| Telefoons openen | 1 | 1 | Geen wijziging nodig |
| Stille oefening starten | 1 | 1 | Bij meer dan één bron nog één keuze |
| Probleemmelder vanuit de waarschuwing | 1 bij rook, anders vaak de ruimte | 1 | Directe details |
| Groepsleden vanaf de groepskaart | 1 | 1 | Leden kiezen, controleren, bewaren |
| Telefoons vanaf de groepskaart | 1 | 1 | Ontvanger kiezen, daarna controle passend bij de route |
| Geluid van een gekozen telefoon | 3 | 2 | Geluid en eventueel volume kiezen, bevestiging per profiel |
| Routes van één telefoon samen | Geen aparte weergave | 2 | Telefoons → Per telefoon |
| Persoonlijke tekst vanaf Melders | 1 | 1 | Tekst invoeren en bewaren |
| Batterijproblemen bekijken | 1 | 1 | Direct vanuit de waarschuwing of via Onderhoud |
| Melder toevoegen tot de integratiepagina | 2 | 2 | Daarna Configureren in Home Assistant |
| Toestelondersteuning openen | 3 | 2 | Instellingen → ondersteunde toestellen |
| Starters van een bestaande rookgroep | 3 | 2 | Eén keuze, controle en bewaren bij uitgeschakelde acties |
| Nieuwe rookgroep met afwijkende starters en gekoppelde melder | 5 | 4 | Zeven keuzes en drie controle- en bevestigingsstappen in de proef |
| Kraan of sirene in bestaande water- of hittegroep | 2 | 2 | Eén keuze, controle en bewaren |
| Nieuwe water- of hittegroep met telefoon en doel | 2 | 2 | Vijf keuzes inclusief alarmsoort, controle en bewaren |

## Visuele controle

Naast de bestaande screenshots van bèta 25 is de oorspronkelijke code met dezelfde gegevens als de kandidaat gedraaid. De vergelijkingen gebruiken een gesimuleerde woning met verdiepingen. De aparte Home Assistant-rondgang gebruikt de lokale installatie zonder toegewezen verdiepingen. De galerij onderscheidt deze twee situaties.

| Hoeveelheid inhoud op 390 px, Nederlands en licht | Bèta 25 in px | Bèta 26 in px |
|---|---:|---:|
| Woning | 1.980 | 1.748 |
| Melders | 2.734 | 2.274 |
| Alarmgroepen | 2.353 | 1.791 |
| Waterlekgroep | 1.899 | 1.439 |
| Hittegroep | 2.214 | 1.733 |
| Onderhoud | 5.806 | 1.984 |
| Actieve alarmen | 1.303 | 1.033 |
| Telefoons per alarm | 1.782 | 2.944 |
| Logboek | 1.134 | 1.176 |

De meting gebruikt de hoogte van de scrollbare inhoud, inclusief het zichtbare deel. De lijst **Per alarm** is langer doordat de profielen en de directe geluidsknop nu per route zichtbaar zijn. Zoeken en **Per telefoon** (2.161 px) beperken het aantal te doorzoeken regels. Het Logboek gebruikt extra ruimte voor zoeken en datering.

1. De eerste ronde omvatte 440 schermen. Op acht brede schermen bedekte de actieve samenvatting een bediening. De indeling is gecorrigeerd. De formuliertitel en sluitknop zijn bij elkaar gezet, Onderhoud is ingekort en de lijst in het Logboek heeft minder randen. Na het kiezen van een iOS-stem verdween de volumeregel in Chromium. De profielweergave en de regressieproef zijn aangepast.
2. De tweede ronde omvatte 528 schermen. Bij de visuele beoordeling vielen vooral een te geruststellende batterijstatus, de eerste installatie en te weinig onderscheid tussen kranen op. De waarschuwing kreeg een eigen accent met tekst en icoon, de introductie werd ingekort en de kraan toont herkenbare naam en entiteit. Een nieuwe controle koppelt de samenvatting aan hetzelfde doel. Bij elke ronde zijn representatieve screenshots naast bèta 25 bekeken.

## Eindcontrole en grenzen

| Controle | Resultaat |
|---|---|
| Backend, frontend, Ruff en hassfest | 874 Python-tests en 208 frontendtests geslaagd. Lint en opmaak in orde. Eén geldige integratie. |
| Chromium, Nederlands en Engels, licht en donker | 40 schermen × 10 breedtes × 4 combinaties. Alle 1.600 schermcontroles geslaagd. 36 schermen hebben ook een vergelijkbaar beeld uit bèta 25. |
| Andere vensterinstellingen | 352 controles bij nagebootste 200% zoom, 352 met 200% basislettergrootte en 440 met een zijbalk van 240 px geslaagd. |
| Bediening | 256 controles geslaagd, inclusief toetsenbord, alle zeven stille oefeningen, verlies en herstel van verbinding, rechtenverlies, incidentlink, concepten, privacy en alarm tijdens bewerken. |
| Aanvullende browserproeven | 344 bestaande scherm- en interactiecontroles inclusief telefoonlinks, 144 groepsmetingen en 80 metingen van telefoonprofielen geslaagd. |
| Volledige Home Assistant-interface | Op 390, 768 en 1366 px ook de controlepagina's voor water en hitte doorlopen. Geen nieuwe keuzes opgeslagen. Profielen en groepen teruggelezen. Melder toevoegen opent de integratiepagina. |
| Grote woning | 90 melders, 30 groepen, lange namen en ontbrekende toewijzingen. Bij 20 identieke statusupdates per combinatie bleef het hoofdscherm behouden. Geen extra lay-outberekeningen of toename van de gemeten JavaScript-heap na opruimen in deze korte proef. |

De geteste breedtes zijn 320, 390, 430, 720, 768, 1024, 1366, 1920, 2560 en 3440 px. De schermproef vond geen horizontale overloop, afgekapt label, blijvende overlap of onbereikbare knop. In 118 beelden liep scrollbare inhoud aanvankelijk onder de vaste balk door. Na scrollen waren de betrokken knoppen met de aanwijzer bereikbaar. De knopcontrole hanteert 44 × 44 CSS-pixels met afrondingstolerantie.

Bij 115.352 meetbare tekstfragmenten vond de proef geen contrastfouten. Bij 1.120 fragmenten met onder meer verlopende achtergronden kon de meting de achtergrond niet betrouwbaar bepalen. Beelden zijn steekproefsgewijs visueel beoordeeld. Dit is geen volledige WCAG-beoordeling. Een schermlezer, schermtoetsenbord, veilige schermranden en systeemmeldingen op fysieke iPhones en Android-toestellen vragen aparte praktijktests. Hetzelfde geldt voor bezorging, geluid, sirenes en fysieke klepstand.

Alle gegevens en opdrachten in de proef zijn gesimuleerd. De bestaande opslag, autorisatie en alarmverwerking zijn behouden. Het paneel en de optionele dashboardmodule gebruiken `?v=beta26`. Zie [ontwikkelinstructies](development.md#beta-26-visual-regression-tests) voor de reproduceerbare proeven. De lokale galerij, concepten en meetgegevens staan buiten het pakket.
