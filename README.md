# Missing Piece

Een Nederlandstalige garderobe-app die aankopen rangschikt op de sterke, onderscheidende outfits die ze toevoegen. Bij de gehoste app worden de garderobe, voorkeuren en feedback bij het account bewaard. De lokale ontwikkelversie gebruikt browseropslag.

## Lokaal draaien

Start `python3 -m http.server 4173 --directory dist` en open http://localhost:4173. Gebruik `npm test` voor de aanbevelings-, winkel- en accounttests. Maak de deploybare Worker met `npm run build`. De app heeft geen pakketafhankelijkheden.

## Advieslogica

1. De gebruiker voegt een complete basis toe. Dat kan een bovenstuk, broek of rok en schoenen zijn, of een jurk, jumpsuit of set met schoenen. Foto's helpen bij het herkennen van items in het overzicht. Het advies gebruikt de kledingkenmerken die de gebruiker invoert.
2. De motor respecteert de gekozen kledingcollectie, het maximumbudget en uitgesloten materialen bij kandidaat-aankopen. De richtprijzen zijn catalogusschattingen. Het gekozen seizoen bepaalt de gewenste warmte en lagen. De gelegenheid bepaalt de passende formaliteit.
3. De stijloordelen zijn terug te voeren op kleur, silhouet, materiaal, formaliteit en opgegeven stijlvoorkeur. Eerst wordt vastgesteld welke outfits de gebruiker al kan maken. Een nieuwe look weegt zwaarder dan een kleine verbetering en een subtiele toevoeging door een accessoire krijgt minder gewicht.
4. De lijst wordt één plek tegelijk berekend. Na elke keuze telt het aanbevolen item mee voor de volgende posities. De voorbeelden op de kaart gebruiken alleen de echte garderobe en het kandidaat-item. De kaart vermeldt beide maatstaven.
5. Bij afwijzing verdwijnt het item. De reden verlaagt ook de kans op vergelijkbare suggesties. Afwijzingen blijven voor de garderobe actief totdat de gebruiker ze terugdraait. De voorbeeldgarderobe bewaart haar eigen voorkeuren en feedback.

Het [outfit-handboek](outfit-handboek.md) beschrijft de beoordelingscriteria. Bij iedere aanvraag maakt OpenAI nieuwe kledingvoorstellen met het handboek als systeeminstructie. Budget, materiaal en collectie worden na modeloutput gecontroleerd. De outfitgenerator beoordeelt combinaties met de echte garderobe en rangschikt ze op outfitwinst, stijl, seizoen, feedback en eventuele trends. De motor accepteert gedateerde trendsignalen uit `dist/trends.json`, met maximaal zes procent bonus voor een relevante suggestie. De trendbijlage start leeg en een automatische gegevensbron is nog niet aangesloten.

## Account en productfoto's

De gehoste versie gebruikt de bestaande Sites-inlog. Gebruikers die bij ChatGPT met Google inloggen, kiezen dat in die inlogflow. De server leidt de opslaglocatie af uit de vertrouwde, Sites-specifieke identiteit. De app kan bij een leeg account op verzoek de oudere garderobe uit dezelfde browser importeren. Schrijfverzoeken gebruiken een revisievoorwaarde om gelijktijdige wijzigingen niet stilzwijgend te overschrijven.

De AI-adviezen komen niet uit de voorbeeldcatalogus. De app genereert een foto bij een nieuwe uitvoering en laat een beeldmodel die langs de gekozen kleur, snit en details leggen. Een goedgekeurde foto wordt hergebruikt aan de hand van de genormaliseerde ontwerpkenmerken. De foto blijft een weergave van het advies, geen productfoto van een merk.

Bij het openen van een AI-aanbeveling zoekt OpenAI naar de exacte uitvoering. De server toont alleen directe productpagina's met citeerbaar bewijs, een verifieerbare SKU, een prijs in euro en overeenkomende kledingdetails. Positieve en lege zoekresultaten worden tijdelijk hergebruikt. Een winkel is de bron voor actuele prijs en voorraad per maat.

Stel OpenAI in met een Sites-secret genaamd `OPENAI_API_KEY` of via het afgeschermde eenmalige installatieformulier. Er staat geen API-sleutel in de broncode. De productfoto's en resultaten zijn pas live te testen zodra een geldige OpenAI-sleutel is ingesteld.

## Materiaalherkenning

Bij **Hoe oogt het materiaal? → Weet ik niet** kan een ingelogde gebruiker een close-up maken of uploaden. De browser verkleint de foto tot maximaal 768 pixels op de langste zijde en verstuurt een JPEG naar `POST /api/ai/material-look`. Missing Piece bewaart deze analysefoto niet in de garderobe of in Blob-opslag.

De server controleert inlogstatus, herkomst, bestandsgrootte en JPEG-markeringen. Hij gebruikt dezelfde materiaalopties als de kledingwizard en stuurt per optie zichtbare herkenningspunten mee naar de OpenAI Responses API. GPT-5 mini beoordeelt het beeld. Het antwoord bevat één toegestane optie met een korte zichtbare aanwijzing, of geen resultaat bij twijfel. De gebruiker bevestigt het voorstel of kiest zelf. De vezelsamenstelling op het waslabel blijft een aparte invoer.

Gebruik op Vercel **Settings → Environment Variables** om `OPENAI_API_KEY` toe te voegen aan **Production** en start daarna een nieuwe deployment. Zonder sleutel blijft handmatige invoer beschikbaar. De integratietests simuleren de OpenAI-respons. Voor een controle met het echte model log je in en upload je een scherpe close-up van bijvoorbeeld corduroy.

## Deployen op Vercel

1. Importeer deze repository. De instellingen uit `vercel.json` publiceren `dist` en sturen de API-aanvragen naar `api/runtime.js`. De browser hoeft zelf geen build te draaien.
2. Verbind een **privé** Vercel Blob-store met het project. De backend gebruikt `BLOB_READ_WRITE_TOKEN` om garderobes per account en gecontroleerde kledingfoto's op te slaan.
3. Maak in Google Cloud een OAuth-client van het type **Web application**. Registreer de exacte callback `https://<jouw-vercel-domein>/api/auth/callback` en zet `GOOGLE_CLIENT_ID` en `GOOGLE_CLIENT_SECRET` in Vercel. Gebruik het echte productiedomein voor `APP_ORIGIN`. Voor een andere previewhost is een overeenkomstige callback en omgevingsconfiguratie nodig.
4. Zet `AUTH_SESSION_SECRET` op een onafhankelijke willekeurige waarde van minstens 32 tekens. Voeg ook `OPENAI_API_KEY` toe als servervariabele. Met `AI_ALLOWED_EMAILS` kun je optioneel bepalen welke geverifieerde Google-accounts de betaalde AI-functies kunnen gebruiken.
5. Redeploy en test achtereenvolgens **Doorgaan met Google**, een garderobe opslaan, **Maak AI-advies** en **Bekijk foto en winkels**. Eerdere gegevens uit de browser kunnen bij een leeg account worden geïmporteerd. De private opslag van ChatGPT Sites staat los van deze Vercel Blob-store.

Het Vercel-project bewaart alle sleutels aan de serverkant. Gebruik het installatieformulier van ChatGPT Sites alleen als je die afzonderlijke hosting gebruikt. GitHub Pages kan alleen het statische deel weergeven.

De berekening van de ranglijst draait in een webworker. De formele dresscode geldt ook voor bovenlagen. `npm test` test de seizoenslogica, accountisolatie, Google OAuth, opslagconflicten, AI-instructies en fotocaching met lokale testproviders.
