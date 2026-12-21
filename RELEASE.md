# Disk Tools by Paker 0.2.23

- PS-003: diagnostyka możliwości TRIM i ustawień systemowych dla wybranego woluminu, oddzielny stan nieznany/nieobsługiwany.
- Ręczna, potwierdzana optymalizacja przez systemowy ReTrim (Windows NTFS) lub fstrim (Linux ext4/XFS, bezpośrednio podłączony SSD), z ponowną kontrolą tożsamości i blokadą nieznanych konfiguracji.
- Brak automatycznej zmiany ustawień, formatowania, operacji na surowych dyskach lub automatycznego testu zapisu. Brak TRIM nie przesądza o przyczynie wolnego dysku.
- Ograniczenia: niejednoznaczne/lokalizowane wyniki systemowe, nośniki wymienne, RAID, LVM, szyfrowane/pośrednie i niepotwierdzone konfiguracje są blokowane. TRIM może utrudnić odzyskanie wcześniej skasowanych danych.
- Testy izolowane i natywne tylko do odczytu; brak pomiaru TRIM na fizycznym SSD.
