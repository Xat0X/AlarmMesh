# AlarmMesh 0.1.3-beta.26 · Laatste UX-beoordeling

De vergelijking start bij de eerste lokale bèta 26, commit `f07c7a8`. De kleuren, de woningillustratie, het verdiepingenoverzicht en de vier mobiele tabs blijven behouden. De [eerdere ontwerpstudie](beta26-ux-review.md) vergelijkt die eerste kandidaat met bèta 25.

## Wat je ziet

Open na de lokale proef `config/beta26/refine/index.html`. Kies een scherm, breedte, taal en thema. De voor- en nabeelden gebruiken dezelfde gesimuleerde woning. Klik op een afbeelding voor het originele formaat. De galerie bevat ook een aparte reeks uit de lokale Home Assistant-installatie.

| Nederlands, licht thema | Eerste bèta 26 | Verfijning | Verschil |
|---|---:|---:|---:|
| Per alarm, 390 × 844 | 2.944 px | 1.594 px | 46% korter |
| Per telefoon, 390 × 844 | 2.161 px | 1.328 px | 39% korter |
| Drie groepen, 390 × 844 | 1.791 px | 1.128 px | 37% korter |
| 32 groepen, 390 × 844 | 19.218 px | 8.514 px | 56% korter |
| Volledig zichtbare kaarten bij 32 groepen, 390 × 844 | 0 | 2 | 2 extra |
| Volledig zichtbare kaarten bij 32 groepen, 1.366 × 940 | 2 | 5 | 3 extra |
| Volledig zichtbare kaarten bij 32 groepen, 1.920 × 1.080 | 4 | 6 | 2 extra |
| Breedte van de lijst zonder ruimtetoewijzing, 1.920 × 1.080 | 1.800 px | 498 px | Naast de status |

De hoogtes zijn de volledige scrollbare inhoud van de pagina, inclusief het zichtbare deel. De kaarten tellen alleen mee als ze helemaal in beeld staan boven de onderste navigatie. De gezinswoning heeft vijftien melders en twee telefoons. De grote woning heeft negentig melders en 32 groepen. In de [eerdere proef](beta26-ux-review.md) was de telefoonlijst van bèta 25 op 390 px 1.782 px hoog.

## Drie gebruikssituaties

### Een gezinslid ziet een probleem

Bij een storing staat de naam van de melder met de plaats en de eerstvolgende handeling boven de technische uitleg. Gelijknamige melders op de gezinskaart krijgen waar mogelijk hun ruimte erbij. De kaart gebruikt alleen gegevens die dit account mag lezen.

Op een breed scherm gebruikt één verdieping meerdere kolommen voor de ruimtes. Bij één ruimte of ontbrekende ruimtetoewijzing staan tot vijf melders direct naast de woningstatus. **Meer metingen** geeft toegang tot de overige melders. Op 390 px wordt Woning zonder ruimtetoewijzing daardoor langer, van 894 naar 1.156 px. De eerste vijf metingen zijn meteen te openen.

### Een beheerder controleert veel groepen

- **Woning → Telefoons → Per alarm** toont de telefoons bij elk alarm. Tik op een telefoon. In **Per telefoon** tik je op een alarm. Beide openen de ontvanger en het profiel. Ook een nog niet gekozen telefoon is bereikbaar. Het selectievakje blijft dan leeg.
- **Aan**, **Overgenomen**, **Uit**, **Ongebruikt** en **Niet gekozen** maken de keuze herkenbaar. De [telefoongids](phone-alerts.md) legt het verschil tussen een lijst en een overgenomen geluidsprofiel uit. Een gekozen telefoon zegt niets over de feitelijke aflevering.
- **Alarmgroepen** toont de naam, toestand, melders, ontvangers en acties per kaart. Tik op een onderdeel voor bewerking. De pijl of **Route** toont de details. Uitgeklapte routes blijven bij een statusupdate open. De controle vóór bewaren blijft volledig beschikbaar.

| Vanaf de genoemde weergave tot het openen van de keuze | Eerst | Nu |
|---|---:|---:|
| Nog niet gekozen ontvanger bereiken vanuit Per telefoon | 2 via Per alarm en de lijst | 1 op het alarm |
| Bestaand profiel openen vanuit Per alarm | 1 | 1 |
| Leden of telefoons van een groep wijzigen | 1 | 1 |
| Alle namen van groepsleden op de kaart bekijken | Direct zichtbaar | 1 om uit te klappen |
| Eerste vijf metingen openen bij één ruimte | 2 via de ruimte | 1 op de meting |

Dit telt het openen, zonder scrollen, wijzigingen of de bevestiging. De extra tik voor alle namen houdt de directe bewerkingsacties zichtbaar.

### Een alarm onderbreekt een andere taak

De knop bovenaan toont het aantal actieve alarmen, de alarmsoort en de plaats wanneer de normale melding uit beeld is. De knop opent het passende incident. Tijdens bewerken blijft de waarschuwing in het venster beschikbaar. Het incident kan worden bekeken zonder het concept te verliezen. De alarmtekst op de melderkaart heeft ook tijdens een actief alarm contrast met de achtergrond.

De mobiele navigatie heeft een eigen rij. In de eerste versie overlapte de navigatiebalk een bediening op 82 van de 228 vergeleken mobiele schermen. Na de wijziging gebeurde dat op geen enkel van die schermen. Het formulier volgt de zichtbare hoogte van het scherm. Bij toetsenbordbediening schuift het gefocuste veld zo nodig in beeld, ook als het alarm extra plaats inneemt. Verdwijnt een oefenknop, dan blijft de bijbehorende melder zichtbaar onder de alarmbalk. Wanneer je zelf van een veld wegscrolt, trekt een gewone statusupdate je er niet naar terug.

## Controle en grenzen

De [ontwikkelhandleiding](development.md#beta-26-visual-regression-tests) beschrijft de reproduceerbare browserproeven. De eindmatrix bevat 48 schermen op tien breedtes van 320 tot 3.440 px in Nederlands en Engels en in beide thema’s. De extra proeven controleren 200% zoom, grotere tekst, de Home Assistant-zijbalk en breedtes rond de omslagpunten. De proef brengt bedieningen binnen het mobiele scrollgebied in beeld en controleert waar een aanraking zou landen. Bij een vaste formulierbalk mag inhoud tijdens scrollen uit beeld lopen. De bediening moet bij focus en na scrollen bereikbaar blijven.

De onafhankelijke beoordeling gebruikt drie scenario’s in de simulator. Er is geen gebruikersonderzoek met proefpersonen uitgevoerd. De toegankelijkheidsboom van Chromium en een verkleind venster benaderen schermlezen en een geopend schermtoetsenbord. De aankondigingen, het toetsenbord en de veilige schermranden vragen nog een proef op fysieke telefoons. De kleurmeting slaat onder meer verloopachtergronden over. De proef geeft geen volledige WCAG-beoordeling.

Koppeling en automatische kraansluiting blijven standaard uit. Alle apparaten en telefoons zijn gesimuleerd. De lokale beoordeling doet geen uitspraak over fysieke aansturing of aflevering.
