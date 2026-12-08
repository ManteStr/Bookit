# BookIT – VILNIUS TECH bibliotekų darbo kambarių rezervacijos sistema

BookIT leidžia VILNIUS TECH studentams ir darbuotojams peržiūrėti bibliotekų darbo kambarius (žemėlapyje, kalendoriuje, sąraše), juos rezervuoti, atšaukti rezervacijas ir gauti pranešimus el. paštu. Bibliotekos darbuotojas (administratorius) valdo kambarius, bibliotekas, vartotojus ir rezervacijas.

Autorės: Auksė Puzinevskaitė, Mantė Striogaitė.

## Naudotos technologijos

| Dalis | Technologija |
|---|---|
| Naršyklės sąsaja | React 19, Vite, react-router-dom |
| Serverio dalis (API) | PHP 8.x (PDO, sesijos) |
| Duomenų bazė | MariaDB / MySQL (`db_bookit`) |
| Laiškai | PHPMailer per Gmail SMTP |
| Vietinis serveris | XAMPP (Apache + MySQL) |

## Reikalinga programinė įranga (Windows)
1. **XAMPP** su PHP 8.1 ar naujesne versija (https://www.apachefriends.org)
2. **Node.js** 20.19 ar naujesnė versija (https://nodejs.org, LTS)
3. **Composer** (https://getcomposer.org/download/ – diegimo metu nurodykite PHP kelią `C:\xampp\php\php.exe`)
4. Žiniatinklio naršyklė (Chrome, Edge ar Firefox)

Diegimo metu reikalingas internetas (bibliotekoms parsisiųsti).

## Diegimas žingsniais

Komandos vykdomos **PowerShell** lange.

### 1. Išpakuokite projektą

Projekto aplankas **turi vadintis `bookit`** ir būti čia: `C:\xampp\htdocs\bookit`.
Jo viduje turi matytis aplankai `api`, `config`, `database`, `frontend`.

### 2. Paleiskite XAMPP

XAMPP Control Panel prie **Apache** ir **MySQL** paspauskite `Start`. Abu turi tapti žali.

### 3. Įjunkite PHP `zip` plėtinį (jei reikės)

Jei `composer install` pasako, kad trūksta `zip` plėtinio: atidarykite `C:\xampp\php\php.ini`, raskite `;extension=zip` ir ištrinkite `;` eilutės pradžioje. Tą patį padarykite su `;extension=openssl`. Išsaugokite failą.

### 4. Importuokite paruoštą duomenų bazę

Šiame projekto archyve pateiktas **pilnas aktualios duomenų bazės eksportas**:

`database_export/db_bookit.sql`

1. Naršyklėje atidarykite `http://localhost/phpmyadmin`.
2. Pasirinkite **New** ir sukurkite duomenų bazę pavadinimu `db_bookit` (kodavimas `utf8mb4_general_ci`).
3. Pasirinkite sukurtą `db_bookit` duomenų bazę ir atidarykite **Import**.
4. Pasirinkite failą `database_export/db_bookit.sql`.
5. Spauskite **Go** ir palaukite, kol importas bus baigtas.

**Svarbu:** šis eksportas jau turi lenteles, naujausius rezervacijų ir pranešimų prenumeratų laukus bei eksportavimo metu buvusius duomenis. Importavus šį failą, papildomai neimportuokite `database/db_bookit.sql` ir nevykdykite `database/02_pakeitimai.sql`–`database/06_el_pasto.sql` migracijų – jos skirtos senesnės pradinės schemos atnaujinimui, o ne pilnam eksportui.

Aplanke `database/` palikti pradinės schemos ir pakeitimų SQL failai projekto struktūrai bei pakeitimų istorijai. Naujam diegimui naudokite tik `database_export/db_bookit.sql`.

### 5. Sukonfigūruokite nustatymus

Aplanke `config` yra failas `config.example.php`. Nukopijuokite jį į `config.php` (jei `config.php` jau yra, tiesiog jį atnaujinkite) ir užpildykite.

**Duomenų bazė** (XAMPP numatytieji nustatymai, paprastai nieko keisti nereikia):

| Nustatymas | Reikšmė |
|---|---|
| `host` | `127.0.0.1` |
| `port` | `3306` |
| `name` | `db_bookit` |
| `user` | `root` |
| `pass` | tuščia |

**El. paštas** (laiškai apie rezervacijas siunčiami per Gmail):

| Nustatymas | Reikšmė |
|---|---|
| `enabled` | `true` |
| `host` | `smtp.gmail.com` |
| `port` | `587` |
| `username` | Gmail adresas, iš kurio siunčiami laiškai |
| `password` | Gmail **programos slaptažodis** (App Password), ne įprastas slaptažodis |
| `from_email` | tas pats Gmail adresas |
| `from_name` | `BookIT` |
| `frontend_url` | `http://localhost:5173` |

Gmail programos slaptažodį galima sukurti taip: Google paskyra → Sauga → įjunkite dviejų žingsnių patvirtinimą → „Programų slaptažodžiai“ → sukurkite naują pavadinimu „BookIT“ → 16 simbolių kodą įrašykite į `password`.

> **Svarbu:** be teisingų el. pašto nustatymų rezervacijos kūrimas gali nepavykti (rodoma „Serverio klaida“), nes sistema bando išsiųsti patvirtinimo laišką.

### 6. Įdiekite PHP bibliotekas

```
cd C:\xampp\htdocs\bookit
composer install
```

Sukuriamas aplankas `vendor` su PHPMailer biblioteka. Jei aplankas `vendor` jau yra, šį žingsnį galima praleisti.

### 7. Įdiekite sąsajos paketus

```
cd C:\xampp\htdocs\bookit\frontend
npm install
```

Gali užtrukti kelias minutes. Įspėjimai (`warn`, `vulnerability`) nėra klaidos, `npm audit fix` leisti nereikia.

### 8. Sukurkite administratorių

Administratorius negali užsiregistruoti pats (viešoje registracijoje kuriami tik paprasti vartotojai), todėl jis kuriamas komandų eilutėje:

```
cd C:\xampp\htdocs\bookit
C:\xampp\php\php.exe api\tools\create_admin.php adminas@vilniustech.lt Vardas Pavarde
```

Programa paprašys slaptažodžio (bent 8 simboliai; rašant simboliai nesimato). El. paštas turi baigtis `@vilniustech.lt` arba `@stud.vilniustech.lt`, kitaip prisijungti nepavyks.

### 9. Paleiskite sistemą

```
cd C:\xampp\htdocs\bookit\frontend
npm run dev
```

Atidarykite naršyklėje **http://localhost:5173/** ir prisijunkite. Langas su `npm run dev` turi likti atviras. Sustabdyti galima `Ctrl + C`.

Serverio dalies patikra: `http://localhost/bookit/api/index.php?r=ping` turi rodyti `"ok": true` ir `"db": true`.

## Naudojimas

- **Studentas:** registruojasi su `@stud.vilniustech.lt` (ar `@vilniustech.lt`) el. paštu, pasirenka biblioteką ir kambarį (žemėlapyje, kalendoriuje arba sąraše), rezervuoja ir patvirtina rezervaciją, gali užsiprenumeruoti pranešimą apie atsilaisvinusį kambarį.
- **Administratorius:** po prisijungimo antraštėje matoma nuoroda „Administravimas“ (kambariai, bibliotekos, vartotojai, rezervacijos). Daugiau administratorių galima paskirti skiltyje Vartotojai.

Išsamūs aprašai: dokumentuose „Sistemos administratoriaus vadovas“ ir „Vartotojo vadovas“.

## Dažniausios problemos

| Problema | Sprendimas |
|---|---|
| `composer` ar `npm` komanda nerasta | Įdiekite programą ir atidarykite **naują** PowerShell langą |
| `npm run dev` rašo, kad nerastas `package.json` | Komandą reikia leisti aplanke `frontend`, ne šakniniame |
| Composer: „zip extension missing“ | Įjunkite `extension=zip` faile `php.ini` (3 žingsnis) |
| Svetainė neatsidaro / API klaida | Patikrinkite, ar XAMPP Apache ir MySQL žali, o aplankas vadinasi `bookit` |
| Rezervuojant „Serverio klaida“ | Patikrinkite `config/config.php` el. pašto dalį ir `C:\xampp\apache\logs\error.log` |
| Prisijungiant „Paskyra nerasta“ | Naudokite el. paštą su `@vilniustech.lt` / `@stud.vilniustech.lt` domenu ir įsitikinkite, kad duomenų bazė importuota |
| Nerodomas žemėlapis ar kambario išdėstymas | Patikrinkite SVG failus `frontend/public/maps/` |

## Projekto struktūra

```
bookit/
├── api/          serverio dalis (PHP): maršrutai, bendros funkcijos, laiškai
├── config/       nustatymai (config.example.php – pavyzdys, config.php – tikri nustatymai)
├── database/     SQL failai (importuojami numerių tvarka)
├── frontend/     React sąsaja (Vite); žemėlapiai – frontend/public/maps
├── vendor/       PHP bibliotekos (sukuriamos komanda composer install)
└── composer.json PHP priklausomybės (PHPMailer)
```