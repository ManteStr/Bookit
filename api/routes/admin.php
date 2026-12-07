<?php
declare(strict_types=1);

/**
 * Administratoriaus maršrutai. KIEKVIENAS jų pirmiausia kviečia require_admin(),
 * todėl paprastas vartotojas ar svečias gauna 401/403.
 *
 *   GET  admin/rooms              - visi kambariai (ir paslėpti) + bibliotekos + įrangos sąrašas
 *   POST admin/rooms/save         - naujas arba redaguojamas kambarys
 *   GET  admin/libraries          - bibliotekos
 *   POST admin/libraries/save     - nauja arba redaguojama biblioteka
 *   POST admin/libraries/map      - bibliotekos žemėlapio SVG įkėlimas
 *   GET  admin/users              - vartotojai
 *   POST admin/users/update       - rolė / blokavimas
 *   POST admin/users/create       - VIP svečio paskyros sukūrimas
 */

// ---------- Bendros pagalbinės funkcijos ----------

/** Sveikas skaičius iš JSON laukų (priima ir "5" tekstą) arba klaida. */
function admin_int(array $body, string $key, string $label, int $min, int $max): int
{
    $value = $body[$key] ?? null;
    if (is_string($value) && preg_match('/^-?\d+$/', trim($value)) === 1) {
        $value = (int) trim($value);
    }
    if (!is_int($value) || $value < $min || $value > $max) {
        json_error("{$label}: įveskite sveiką skaičių nuo {$min} iki {$max}.", 400, $key);
    }
    return $value;
}

/** Tekstas nuo 1 (arba 0) iki $max simbolių arba klaida. */
function admin_text(array $body, string $key, string $label, int $max, bool $required = true): string
{
    $value = body_string($body, $key);
    if ($required && $value === '') {
        json_error("{$label}: šis laukas privalomas.", 400, $key);
    }
    if (mb_strlen($value) > $max) {
        json_error("{$label}: daugiausia {$max} simbolių.", 400, $key);
    }
    return $value;
}

// ---------- Kambariai ----------

/** Visi kambariai (ir paslėpti) su įranga; bibliotekos ir įrangos sąrašai formai. */
function route_admin_rooms_list(): never
{
    require_admin();
    $pdo = getDbConnection();

    $libraries = [];
    foreach ($pdo->query('SELECT bibliotekos_id, pavadinimas FROM bibliotekos ORDER BY bibliotekos_id') as $row) {
        $libraries[] = ['id' => (int) $row['bibliotekos_id'], 'pavadinimas' => $row['pavadinimas']];
    }

    $equipment = [];
    foreach ($pdo->query('SELECT irangos_id, pavadinimas FROM iranga ORDER BY irangos_id') as $row) {
        $equipment[] = ['id' => (int) $row['irangos_id'], 'pavadinimas' => $row['pavadinimas']];
    }

    $byRoom = [];
    foreach ($pdo->query('SELECT kambario_id, irangos_id, kiekis FROM kambario_iranga') as $row) {
        $byRoom[(int) $row['kambario_id']][] = ['id' => (int) $row['irangos_id'], 'kiekis' => (int) $row['kiekis']];
    }

    $rooms = [];
    $stmt = $pdo->query(
        'SELECT kambario_id, bibliotekos_id, pavadinimas, kambario_nr, aukstas, talpa, stalu_sk, kedziu_sk,
                nuotraukos_url, etikete_puse, busena
           FROM kambariai ORDER BY bibliotekos_id, kambario_id'
    );
    foreach ($stmt as $row) {
        $id = (int) $row['kambario_id'];
        $rooms[] = [
            'id'             => $id,
            'bibliotekos_id' => (int) $row['bibliotekos_id'],
            'pavadinimas'    => $row['pavadinimas'],
            'nr'             => $row['kambario_nr'],
            'aukstas'        => (int) $row['aukstas'],
            'talpa'          => (int) $row['talpa'],
            'stalu_sk'       => (int) $row['stalu_sk'],
            'kedziu_sk'      => (int) $row['kedziu_sk'],
            'nuotrauka'      => (string) $row['nuotraukos_url'],
            'etikete_puse'   => $row['etikete_puse'] === 'kaire' ? 'kaire' : 'desine',
            'busena'         => $row['busena'] === 'aktyvus' ? 'aktyvus' : 'neaktyvus',
            'iranga'         => $byRoom[$id] ?? [],
        ];
    }

    json_response(['ok' => true, 'kambariai' => $rooms, 'bibliotekos' => $libraries, 'iranga' => $equipment]);
}

function route_admin_rooms_save(): never
{
    require_admin();
    $body = read_json_body();
    $pdo = getDbConnection();

    $id          = isset($body['id']) && is_int($body['id']) ? $body['id'] : null;
    $libraryId   = admin_int($body, 'bibliotekos_id', 'Biblioteka', 1, 2147483647);
    $name        = admin_text($body, 'pavadinimas', 'Pavadinimas', 50);
    $nr          = admin_text($body, 'nr', 'Kambario numeris', 20);
    $floor       = admin_int($body, 'aukstas', 'Aukštas', -5, 50);
    $capacity    = admin_int($body, 'talpa', 'Talpa', 1, 200);
    $tables      = admin_int($body, 'stalu_sk', 'Stalų skaičius', 0, 200);
    $chairs      = admin_int($body, 'kedziu_sk', 'Kėdžių skaičius', 0, 200);
    $photo       = admin_text($body, 'nuotrauka', 'Nuotrauka', 255, false);
    $side        = ($body['etikete_puse'] ?? '') === 'kaire' ? 'kaire' : 'desine';
    $status      = ($body['busena'] ?? '') === 'aktyvus' ? 'aktyvus' : 'neaktyvus';

    // Nuotrauka: tuščia, pilnas https:// adresas arba failo vardas/kelias (be tarpų ir keistų simbolių).
    if ($photo !== '' && preg_match('#^(https?://[^\s"<>]+|/?[A-Za-z0-9._\-/]+)$#', $photo) !== 1) {
        json_error('Nuotrauka: įveskite https:// adresą arba failo vardą (be tarpų).', 400, 'nuotrauka');
    }

    // Biblioteka egzistuoja?
    $stmt = $pdo->prepare('SELECT 1 FROM bibliotekos WHERE bibliotekos_id = ?');
    $stmt->execute([$libraryId]);
    if ($stmt->fetchColumn() === false) {
        json_error('Tokios bibliotekos nėra.', 400, 'bibliotekos_id');
    }

    // Numeris toje bibliotekoje turi būti unikalus.
    $stmt = $pdo->prepare('SELECT kambario_id FROM kambariai WHERE bibliotekos_id = ? AND kambario_nr = ?');
    $stmt->execute([$libraryId, $nr]);
    $existing = $stmt->fetchColumn();
    if ($existing !== false && (int) $existing !== $id) {
        json_error('Šioje bibliotekoje jau yra kambarys su tokiu numeriu.', 409, 'nr');
    }

    // Įranga: [{id, kiekis}], kiekis >= 1.
    $equipment = [];
    $rawEquipment = $body['iranga'] ?? [];
    if (!is_array($rawEquipment)) {
        json_error('Neteisingi įrangos duomenys.', 400, 'iranga');
    }
    foreach ($rawEquipment as $item) {
        if (!is_array($item) || !is_int($item['id'] ?? null) || !is_int($item['kiekis'] ?? null)) {
            json_error('Neteisingi įrangos duomenys.', 400, 'iranga');
        }
        if ($item['kiekis'] < 1 || $item['kiekis'] > 99) {
            json_error('Įrangos kiekis turi būti nuo 1 iki 99.', 400, 'iranga');
        }
        $equipment[$item['id']] = $item['kiekis'];
    }
    if ($equipment) {
        $in = implode(',', array_fill(0, count($equipment), '?'));
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM iranga WHERE irangos_id IN ($in)");
        $stmt->execute(array_keys($equipment));
        if ((int) $stmt->fetchColumn() !== count($equipment)) {
            json_error('Pasirinkta neegzistuojanti įranga.', 400, 'iranga');
        }
    }

    $pdo->beginTransaction();
    try {
        if ($id === null) {
            $stmt = $pdo->prepare(
                'INSERT INTO kambariai (bibliotekos_id, pavadinimas, kambario_nr, aukstas, talpa, stalu_sk, kedziu_sk,
                                        busena, nuotraukos_url, etikete_puse)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([$libraryId, $name, $nr, $floor, $capacity, $tables, $chairs, $status, $photo, $side]);
            $id = (int) $pdo->lastInsertId();
        } else {
            $stmt = $pdo->prepare(
                'UPDATE kambariai SET bibliotekos_id = ?, pavadinimas = ?, kambario_nr = ?, aukstas = ?, talpa = ?,
                        stalu_sk = ?, kedziu_sk = ?, busena = ?, nuotraukos_url = ?, etikete_puse = ?
                  WHERE kambario_id = ?'
            );
            $stmt->execute([$libraryId, $name, $nr, $floor, $capacity, $tables, $chairs, $status, $photo, $side, $id]);
            $check = $pdo->prepare('SELECT 1 FROM kambariai WHERE kambario_id = ?');
            $check->execute([$id]);
            if ($check->fetchColumn() === false) {
                $pdo->rollBack();
                json_error('Kambarys nerastas.', 404);
            }
        }

        $pdo->prepare('DELETE FROM kambario_iranga WHERE kambario_id = ?')->execute([$id]);
        $insert = $pdo->prepare('INSERT INTO kambario_iranga (kambario_id, irangos_id, kiekis) VALUES (?, ?, ?)');
        foreach ($equipment as $equipmentId => $qty) {
            $insert->execute([$id, $equipmentId, $qty]);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    json_response(['ok' => true, 'id' => $id]);
}

// ---------- Bibliotekos ----------

function route_admin_libraries_list(): never
{
    require_admin();
    $libraries = [];
    $stmt = getDbConnection()->query(
        'SELECT bibliotekos_id, pavadinimas, adresas, aukstas, zemelapio_url FROM bibliotekos ORDER BY bibliotekos_id'
    );
    foreach ($stmt as $row) {
        $libraries[] = [
            'id'          => (int) $row['bibliotekos_id'],
            'pavadinimas' => $row['pavadinimas'],
            'adresas'     => $row['adresas'],
            'aukstas'     => $row['aukstas'],
            'zemelapis'   => (string) $row['zemelapio_url'],
        ];
    }
    json_response(['ok' => true, 'bibliotekos' => $libraries]);
}

function route_admin_libraries_save(): never
{
    require_admin();
    $body = read_json_body();
    $pdo = getDbConnection();

    $id      = isset($body['id']) && is_int($body['id']) ? $body['id'] : null;
    $name    = admin_text($body, 'pavadinimas', 'Pavadinimas', 100);
    $address = admin_text($body, 'adresas', 'Adresas', 150);
    $floor   = admin_text($body, 'aukstas', 'Aukštas', 150);

    if ($id === null) {
        $stmt = $pdo->prepare('INSERT INTO bibliotekos (pavadinimas, adresas, aukstas, zemelapio_url) VALUES (?, ?, ?, ?)');
        $stmt->execute([$name, $address, $floor, '']);
        $id = (int) $pdo->lastInsertId();
    } else {
        $stmt = $pdo->prepare('UPDATE bibliotekos SET pavadinimas = ?, adresas = ?, aukstas = ? WHERE bibliotekos_id = ?');
        $stmt->execute([$name, $address, $floor, $id]);
        $check = $pdo->prepare('SELECT 1 FROM bibliotekos WHERE bibliotekos_id = ?');
        $check->execute([$id]);
        if ($check->fetchColumn() === false) {
            json_error('Biblioteka nerasta.', 404);
        }
    }
    json_response(['ok' => true, 'id' => $id]);
}

/**
 * Bibliotekos žemėlapio SVG įkėlimas. Siunčiama kaip multipart/form-data, todėl
 * (vietoj JSON Content-Type) CSRF apsaugai reikalaujama antraštės X-Requested-With: BookIT.
 */
function route_admin_libraries_map(): never
{
    require_admin();
    if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'BookIT') {
        json_error('Netinkama užklausa.', 403);
    }

    $libraryId = (int) ($_POST['bibliotekos_id'] ?? 0);
    $pdo = getDbConnection();
    $stmt = $pdo->prepare('SELECT 1 FROM bibliotekos WHERE bibliotekos_id = ?');
    $stmt->execute([$libraryId]);
    if ($libraryId < 1 || $stmt->fetchColumn() === false) {
        json_error('Biblioteka nerasta.', 404);
    }

    $file = $_FILES['failas'] ?? null;
    if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
        json_error('Nepavyko gauti failo. Pasirinkite SVG failą (iki 2 MB).', 400);
    }
    if ($file['size'] > 2 * 1024 * 1024) {
        json_error('Failas per didelis (daugiausia 2 MB).', 400);
    }
    if (strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION)) !== 'svg') {
        json_error('Leidžiami tik .svg failai.', 400);
    }

    $content = (string) file_get_contents($file['tmp_name']);
    if (stripos($content, '<!ENTITY') !== false) {
        json_error('SVG faile negalimos esybių (ENTITY) deklaracijos.', 400);
    }
    $previous = libxml_use_internal_errors(true);
    $dom = new DOMDocument();
    $loaded = $dom->loadXML($content, LIBXML_NONET);
    libxml_clear_errors();
    libxml_use_internal_errors($previous);
    if (!$loaded || $dom->documentElement === null || strtolower($dom->documentElement->nodeName) !== 'svg') {
        json_error('Tai nėra tinkamas SVG failas.', 400);
    }
    // Saugumas: jokių scenarijų.
    $xpath = new DOMXPath($dom);
    if ($xpath->query('//*[local-name()="script" or local-name()="foreignObject"] | //@*[starts-with(local-name(), "on")]')->length > 0) {
        json_error('SVG faile negali būti scenarijų (script) ar įvykių (onclick ir pan.).', 400);
    }

    $dir = dirname(__DIR__, 2) . '/frontend/public/maps';
    if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
        json_error('Nepavyko sukurti aplanko žemėlapiams.', 500);
    }
    $fileName = 'biblioteka-' . $libraryId . '.svg';
    if (file_put_contents($dir . '/' . $fileName, $content) === false) {
        json_error('Nepavyko išsaugoti failo.', 500);
    }

    // ?v=... priverčia naršyklę užkrauti naują versiją, o ne senąją iš talpyklos.
    $url = '/maps/' . $fileName . '?v=' . time();
    $pdo->prepare('UPDATE bibliotekos SET zemelapio_url = ? WHERE bibliotekos_id = ?')->execute([$url, $libraryId]);

    json_response(['ok' => true, 'zemelapis' => $url]);
}

// ---------- Vartotojai ----------

function route_admin_users_list(): never
{
    $me = require_admin();
    $users = [];
    $stmt = getDbConnection()->query(
        'SELECT v.vartotojo_id, v.vardas, v.pavarde, v.el_pastas, v.uzblokuotas, v.reg_data, r.pavadinimas AS role
           FROM vartotojai v JOIN roles r ON r.role_id = v.role_id
          ORDER BY v.vartotojo_id'
    );
    foreach ($stmt as $row) {
        $users[] = [
            'id'          => (int) $row['vartotojo_id'],
            'vardas'      => $row['vardas'],
            'pavarde'     => $row['pavarde'],
            'el_pastas'   => $row['el_pastas'],
            'role'        => $row['role'],
            'uzblokuotas' => (int) $row['uzblokuotas'] === 1,
            'reg_data'    => $row['reg_data'],
        ];
    }
    json_response(['ok' => true, 'vartotojai' => $users, 'me' => $me['id']]);
}

function route_admin_users_update(): never
{
    $me = require_admin();
    $body = read_json_body();
    $pdo = getDbConnection();

    $id = $body['id'] ?? null;
    if (!is_int($id)) {
        json_error('Trūksta vartotojo.', 400);
    }
    if ($id === $me['id']) {
        json_error('Savo paskyros rolės ar blokavimo keisti negalima.', 400);
    }

    $stmt = $pdo->prepare('SELECT 1 FROM vartotojai WHERE vartotojo_id = ?');
    $stmt->execute([$id]);
    if ($stmt->fetchColumn() === false) {
        json_error('Vartotojas nerastas.', 404);
    }

    if (array_key_exists('role', $body)) {
        $role = is_string($body['role']) ? $body['role'] : '';
        if (!in_array($role, [ROLE_ADMIN, ROLE_USER, ROLE_GUEST], true)) {
            json_error('Neteisinga rolė.', 400, 'role');
        }
        $stmt = $pdo->prepare('SELECT role_id FROM roles WHERE pavadinimas = ?');
        $stmt->execute([$role]);
        $roleId = $stmt->fetchColumn();
        if ($roleId === false) {
            json_error('Šios rolės nėra duomenų bazėje.', 500);
        }
        $pdo->prepare('UPDATE vartotojai SET role_id = ? WHERE vartotojo_id = ?')->execute([(int) $roleId, $id]);
    }

    if (array_key_exists('uzblokuotas', $body)) {
        if (!is_bool($body['uzblokuotas'])) {
            json_error('Neteisinga reikšmė.', 400, 'uzblokuotas');
        }
        $pdo->prepare('UPDATE vartotojai SET uzblokuotas = ? WHERE vartotojo_id = ?')
            ->execute([$body['uzblokuotas'] ? 1 : 0, $id]);
    }

    json_response(['ok' => true]);
}

/** VIP svečio (ne universiteto el. paštas) paskyra. Slaptažodį administratorius perduoda pats. */
function route_admin_users_create(): never
{
    require_admin();
    $body = read_json_body();
    $pdo = getDbConnection();

    $namePattern = "/^[\\p{L}][\\p{L}\\p{M}\\s'’.-]*$/u";
    $vardas   = admin_text($body, 'vardas', 'Vardas', 50);
    $pavarde  = admin_text($body, 'pavarde', 'Pavardė', 50);
    $email    = mb_strtolower(admin_text($body, 'el_pastas', 'El. paštas', 100));
    $password = is_string($body['slaptazodis'] ?? null) ? $body['slaptazodis'] : '';

    if (preg_match($namePattern, $vardas) !== 1) {
        json_error('Vardas gali būti sudarytas tik iš raidžių.', 400, 'vardas');
    }
    if (preg_match($namePattern, $pavarde) !== 1) {
        json_error('Pavardė gali būti sudaryta tik iš raidžių.', 400, 'pavarde');
    }
    if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        json_error('Neteisingas el. pašto adreso formatas.', 400, 'el_pastas');
    }
    if (mb_strlen($password) < MIN_PASSWORD_LENGTH) {
        json_error('Slaptažodį turi sudaryti bent ' . MIN_PASSWORD_LENGTH . ' simboliai.', 400, 'slaptazodis');
    }
    if (strlen($password) > MAX_PASSWORD_BYTES) {
        json_error('Slaptažodis per ilgas (daugiausia ' . MAX_PASSWORD_BYTES . ' baitai).', 400, 'slaptazodis');
    }

    $stmt = $pdo->prepare('SELECT 1 FROM vartotojai WHERE el_pastas = ?');
    $stmt->execute([$email]);
    if ($stmt->fetchColumn() !== false) {
        json_error('Paskyra su šiuo el. paštu jau egzistuoja.', 409, 'el_pastas');
    }

    $stmt = $pdo->prepare('SELECT role_id FROM roles WHERE pavadinimas = ?');
    $stmt->execute([ROLE_GUEST]);
    $roleId = $stmt->fetchColumn();
    if ($roleId === false) {
        json_error('Rolės „' . ROLE_GUEST . '“ nėra duomenų bazėje.', 500);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO vartotojai (vardas, pavarde, el_pastas, slaptazodzio_hash, role_id, reg_data) VALUES (?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([$vardas, $pavarde, $email, password_hash($password, PASSWORD_DEFAULT), (int) $roleId, date('Y-m-d')]);

    json_response(['ok' => true, 'id' => (int) $pdo->lastInsertId()], 201);
}


// ---------- Rezervacijos ----------

/** Visų rezervacijų sąrašas administratoriaus lentelei. */
function route_admin_reservations_list(): never
{
    require_admin();
    $pdo = getDbConnection();
    $stmt = $pdo->query(
        'SELECT r.rezervacijos_id, r.data, r.pradzios_laikas, r.pabaigos_laikas,
                r.pastaba, r.busena, r.sukurimo_data,
                v.vardas, v.pavarde, v.el_pastas,
                k.pavadinimas AS kambario_pavadinimas, k.kambario_nr,
                b.pavadinimas AS bibliotekos_pavadinimas
           FROM rezervacijos r
           JOIN vartotojai v ON v.vartotojo_id = r.vartotojo_id
           JOIN kambariai k ON k.kambario_id = r.kambario_id
           JOIN bibliotekos b ON b.bibliotekos_id = k.bibliotekos_id
          ORDER BY r.data DESC, r.pradzios_laikas DESC, r.rezervacijos_id DESC'
    );

    $reservations = [];
    foreach ($stmt as $row) {
        $reservations[] = [
            'id'                 => (int) $row['rezervacijos_id'],
            'data'               => $row['data'],
            'pradzios_laikas'    => $row['pradzios_laikas'],
            'pabaigos_laikas'    => $row['pabaigos_laikas'],
            'pastaba'            => $row['pastaba'],
            'busena'             => $row['busena'],
            'sukurimo_data'      => $row['sukurimo_data'],
            'vardas'             => $row['vardas'],
            'pavarde'            => $row['pavarde'],
            'el_pastas'          => $row['el_pastas'],
            'kambarys'           => $row['kambario_pavadinimas'],
            'kambario_nr'        => $row['kambario_nr'],
            'biblioteka'         => $row['bibliotekos_pavadinimas'],
        ];
    }

    json_response(['ok' => true, 'rezervacijos' => $reservations, 'reservations' => $reservations]);
}


/** Administratorius gali atšaukti bet kurio vartotojo rezervaciją. */
function route_admin_reservations_cancel(): never
{
    require_admin();
    $body = read_json_body();
    $id = filter_var($body['reservation_id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) json_error('Nurodykite rezervaciją.');
    $reason = trim(body_string($body, 'priezastis'));
    if (mb_strlen($reason) < 3) json_error('Nurodykite atšaukimo priežastį (bent 3 simboliai).');
    if (mb_strlen($reason) > 255) json_error('Atšaukimo priežastis per ilga.');

    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        "SELECT kambario_id, data, pradzios_laikas, pabaigos_laikas, busena
           FROM rezervacijos WHERE rezervacijos_id = ? LIMIT 1"
    );
    $stmt->execute([$id]);
    $reservation = $stmt->fetch();
    if (!$reservation) json_error('Rezervacija nerasta.', 404);

    if (in_array(mb_strtolower((string)$reservation['busena']), ['atsaukta', 'atšaukta', 'cancelled', 'canceled'], true)) {
        json_error('Ši rezervacija jau atšaukta.', 409);
    }

    $update = $pdo->prepare(
        "UPDATE rezervacijos
            SET busena = 'atsaukta', patvirtinimo_zetonas = NULL, galioja_iki = NULL
          WHERE rezervacijos_id = ?"
    );
    $update->execute([$id]);

    if ($update->rowCount() === 1) {
        bookit_notify_freed_slot(
            $pdo,
            (int)$reservation['kambario_id'],
            (string)$reservation['data'],
            (string)$reservation['pradzios_laikas'],
            (string)$reservation['pabaigos_laikas']
        );
    }

    json_response(['ok' => true, 'message' => 'Rezervacija atšaukta.']);
}
