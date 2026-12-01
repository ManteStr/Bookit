# BookIT el. pašto nustatymas (Gmail + PHPMailer)

## 1. PHPMailer įdiegimas

Atidarykite CMD projekto šakniniame aplanke (ten, kur yra `composer.json`) ir paleiskite:

```bash
composer install
```

Jei `composer` komanda neatpažįstama, įdiekite Composer for Windows ir perkraukite CMD. `vendor/` aplankas į Git nekeliamas.

## 2. Vietinė Gmail konfigūracija

1. Nukopijuokite `config/config.example.php` į `config/config.php` (jei `config.php` jau turite, jo neperrašykite – į esamą masyvą pridėkite `mail` skiltį iš pavyzdžio).
2. `mail.username` ir `mail.from_email` palikite `mante.str101@gmail.com`.
3. Į `mail.password` įrašykite Google App Password, pašalindami tarpus. Tai turi būti 16 ženklų App Password, ne įprastas Gmail slaptažodis.
4. `mail.frontend_url` nustatykite pagal savo frontend adresą. Vite paprastai `http://localhost:5173`, Apache build gali būti kitas.
5. Niekada neįkelkite `config/config.php` į Git. Jis jau įtrauktas į `.gitignore`.

## 3. Duomenų bazė

PhpMyAdmin pasirinkite `db_bookit` → Import ir paleiskite `database/06_el_pasto.sql`. Ši migracija skirta po `02_pakeitimai.sql`. Jei dar nepaleidote `02_pakeitimai.sql`, pirmiausia paleiskite jį.

## 4. Patvirtinimų galiojimo pabaiga

Nepatvirtintos rezervacijos galioja 5 valandas. API jas išvalo kuriant naują rezervaciją arba tikrinant patvirtinimo nuorodą. Kad jos atsilaisvintų automatiškai net jei niekas neatidaro BookIT, Windows Task Scheduler sukurkite užduotį kas 5–10 min. paleisti:

```text
C:\xampp\php\php.exe C:\xampp\htdocs\bookit\api\tools\expire_reservations.php
```

Pakeiskite kelią, jei projektas laikomas kitur.

## 5. Kas veikia

- Rezervacijos sukūrimas įrašo būseną `nepatvirtinta` ir laiko intervalą iki 5 val.
- Patvirtinimo laiške pateikiama vienkartinė nuoroda. Duomenų bazėje saugomas tik žetono SHA-256 maišos kodas.
- `reservations/confirm` patvirtina rezervaciją ir pakeičia būseną į `rezervuota`.
- `reservations/subscribe` užregistruoja laukimo pranešimą. Atšaukus rezervaciją arba jai pasibaigus, siunčiamas laiškas prenumeratoriams, kurių laiko intervalas persidengia.

## 6. Svarbu

Gmail gali taikyti siuntimo limitus. Tai tinkama demonstraciniam universiteto projektui, bet ne didelio masto paslaugai. Jei Gmail atsisako siųsti, patikrinkite `xampp/apache/logs/error.log`.
