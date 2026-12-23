# Disk Tools by Paker 0.2.28

Naprawiony błąd „Nie udało się odczytać listy dysków”. Program nie czeka już na najwolniejszą odpowiedź Windows: pokazuje dyski od razu, a szczegóły dodaje, gdy przyjdą. Jeśli usługa Windows nie odpowiada wcale, listę podaje dołączony smartctl.

Fixed the “Could not read the disk list” error. The program no longer waits for the slowest Windows answer, and falls back to the bundled smartctl when the Windows service does not respond.
