# Missing Piece

Een Nederlandstalige garderobe-app die aankopen rangschikt op de sterke, onderscheidende outfits die ze toevoegen. De browser bewaart je garderobe, voorkeuren en feedback op dit apparaat.

## Lokaal draaien

Start `python3 -m http.server 4173 --directory dist` en open http://localhost:4173. Gebruik `npm test` voor de aanbevelingstests. De app heeft geen pakketafhankelijkheden.

## Advieslogica

1. De gebruiker voegt een complete basis toe. Dat kan een bovenstuk, broek of rok en schoenen zijn, of een jurk, jumpsuit of set met schoenen. Foto's helpen bij het herkennen van items in het overzicht. Het advies gebruikt de kledingkenmerken die de gebruiker invoert.
2. De motor respecteert het maximumbudget en uitgesloten materialen bij kandidaat-aankopen. De richtprijzen zijn catalogusschattingen. De geselecteerde seizoenen, het klimaat, binnen- of buitengebruik en de gelegenheden bepalen of een volledige outfit meetelt.
3. De stijloordelen zijn terug te voeren op kleur, silhouet, materiaal, formaliteit en opgegeven stijlvoorkeur. Eerst wordt vastgesteld welke outfits de gebruiker al kan maken. Een nieuwe look weegt zwaarder dan een kleine verbetering en een subtiele toevoeging door een accessoire krijgt minder gewicht.
4. De lijst wordt één plek tegelijk berekend. Na elke keuze telt het aanbevolen item mee voor de volgende posities. De voorbeelden op de kaart gebruiken alleen de echte garderobe en het kandidaat-item. De kaart vermeldt beide maatstaven.
5. Bij afwijzing verdwijnt het item. De reden verlaagt ook de kans op vergelijkbare suggesties. Afwijzingen blijven in deze browser actief totdat de gebruiker ze terugdraait. De voorbeeldgarderobe bewaart haar eigen voorkeuren en feedback.

Het [outfit-handboek](outfit-handboek.md) beschrijft de beoordelingscriteria. Deze versie draait volledig lokaal met een regelgebaseerde outfitgenerator en een voorkeursscore die uit afwijzingen leert. Een extern taalmodel en fotoherkenning zijn niet gekoppeld. De motor accepteert gedateerde trendsignalen uit `dist/trends.json`, met maximaal zes procent bonus voor een relevante suggestie. De trendbijlage start leeg en een automatische gegevensbron is nog niet aangesloten.
