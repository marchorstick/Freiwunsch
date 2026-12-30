# Freiwunsch einrichten

Du brauchst den Mac und etwa 15 Minuten.

## 1. Telegram-Bot
Du kannst den Bot vom Babyphone weiterverwenden. Für einen neuen: in Telegram **@BotFather** öffnen, `/newbot` senden, Namen vergeben. Du erhältst einen Token. Behandle ihn wie ein Passwort.

## 2. GitHub
1. Neues Repository anlegen, z. B. `freiwunsch`, Einstellung **Private**.
2. Auf «uploading an existing file» klicken.
3. Den **Inhalt** des entpackten Ordners hineinziehen (`public`, `netlify`, `package.json`, `package-lock.json`, `netlify.toml`), nicht den Ordner selbst.
4. «Commit changes».

## 3. Netlify
1. Neues Projekt aus GitHub importieren und `freiwunsch` wählen. Build-Einstellungen so lassen.
2. Vor dem Deploy zwei Umgebungsvariablen (Environment variables) anlegen:
   - `APP_CODE`: dein selbst gewähltes Passwort für die App, mindestens 8 Zeichen, besser 15 oder mehr
   - `TELEGRAM_BOT_TOKEN`: der Token aus Schritt 1
3. Deploy starten. Trägst du die Variablen erst später ein, danach einmal neu deployen.

## 4. iPhone
1. Netlify-Adresse in Safari öffnen, Teilen, «Zum Home-Bildschirm».
2. App vom Home-Bildschirm öffnen und mit deinem `APP_CODE` anmelden.
3. Einstellungen: beide iCloud-Links eintragen und speichern.
   Link holen: Kalender-App, unten «Kalender», (i) neben dem Kalender, «Öffentlicher Kalender» einschalten, «Link teilen».
   Achtung: Wer diesen Link kennt, kann den Kalender lesen.
4. Deinem Bot in Telegram «Hallo» schreiben, dann «Telegram verbinden» tippen und den Namen prüfen.
5. «Testnachricht senden».

## Wenn etwas nicht klappt
- **Kalender lädt nicht:** Ist «Öffentlicher Kalender» noch eingeschaltet?
- **Telegram findet nichts:** Bot nochmals anschreiben und gleich danach verbinden.
- **Keine Nachricht am 8., 9. oder 22.:** In Netlify unter Functions das Protokoll von `reminder` ansehen.

## Feste Termine ändern
Weihnachten und die Geburtstage stehen in `netlify/lib/fixed.mjs`.

## Neue Version einspielen
Im gleichen GitHub-Repository «Add file», «Upload files», den Inhalt des neuen Ordners hineinziehen, «Commit changes». Netlify übernimmt es automatisch, Code und Einstellungen bleiben.

## Regeln ändern
Alle Fristen stehen oben in `public/logic.js` in der Zeile `RULES`. Die Sendezeiten (08:45 und 10:00) stehen in `netlify/functions/reminder.mjs` und für die Anzeige in `public/logic.js`.
