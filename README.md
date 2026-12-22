# Disk Tools by Paker – sprawdzi każdy dysk

[English](README.en.md)

Darmowy program (GPL v3) do Windows i Linuksa, bez konta.

- **Stan dysku**: SMART (godziny pracy, firmware, błędy, temperatura, zużycie), ocena 0–100 po polsku, historia zmian.
- **Pendrive i karty**: test prawdziwej pojemności (szybki i pełny), test stabilności, producent kontrolera po VID/PID, wykrywanie podróbek.
- **Prędkość**: SEQ 1 MiB / 128 KiB, losowe 4K (Q1, Q32), pliki od 4 KiB do 256 MiB.
- **Bufor SLC**: krzywa zapisu, rozmiar bufora, prędkość po jego wyczerpaniu.
- **Skan powierzchni**: tylko odczyt, mapa opóźnień jak w HDD Tune.
- **Raport**: HTML i CSV.

## Ograniczenia
- Test pojemności zapisuje dane w wolnym miejscu woluminu (pliki są usuwane). Szybki test nie jest dowodem, dowodzi tylko pełny.
- Wyniki prędkości mogą być zawyżone przez pamięć podręczną systemu przy małym pliku testowym.
- Producent kości NAND jest podawany tylko, gdy da się go ustalić; inaczej „nieustalono”.
- SMART wymaga uprawnień administratora (w Windows program prosi o nie sam, w Linuksie uruchom przez sudo). Część obudów USB i kontrolerów RAID nie przekazuje SMART.

## Dołączone narzędzia
smartctl (smartmontools, GPL) do odczytu SMART i DiskSpd (Microsoft, MIT) do pomiaru prędkości w Windows. Nic nie trzeba doinstalowywać. Szczegóły: `desktop/vendor/THIRD-PARTY.txt`.

## Rozwój
Najpierw pobierz narzędzia: `tools/fetch-tools.ps1` (Windows) albo `sh tools/fetch-tools.sh` (Linux).
```
cd desktop && npm install && npm test && npm start
```

## Standard

Program trzyma się [standardu programów Paker](https://jkusa87-art.github.io/STANDARD.md): instalator, ikona i animacja, 14 języków, motyw, pasek banerowy.
