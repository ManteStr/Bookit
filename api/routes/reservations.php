<?php
declare(strict_types=1);

/**
 * GET  reservations?room_id=1&from=YYYY-MM-DD&to=YYYY-MM-DD
 * POST reservations/create  { room_id, date, start, end, note? }
 * POST reservations/cancel  { reservation_id }
 */
function reservation_valid_date(string $value): bool
{
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    return $date !== false && $date->format('Y-m-d') === $value;
}

function reservation_valid_time(string $value): bool
{
    return preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $value) === 1;
}

function route_reservations_list(): never
{
    bookit_expire_pending_reservations(getDbConnection());
    $roomId = filter_input(INPUT_GET, 'room_id', FILTER_VALIDATE_INT);
    $from = is_string($_GET['from'] ?? null) ? $_GET['from'] : '';
    $to = is_string($_GET['to'] ?? null) ? $_GET['to'] : '';

    if (!$roomId || !reservation_valid_date($from) || !reservation_valid_date($to) || $to < $from) {
        json_error('Nurodykite tinkamą kambarį ir datų intervalą.');
    }
    $fromDate = new DateTimeImmutable($from);
    $toDate = new DateTimeImmutable($to);
    if ($toDate->diff($fromDate)->days > 60) {
        json_error('Vienu metu galima peržiūrėti ne ilgesnį kaip 60 dienų intervalą.');
    }

    $stmt = getDbConnection()->prepare(
        "SELECT r.rezervacijos_id, r.kambario_id, r.data, r.pradzios_laikas, r.pabaigos_laikas,
                r.busena, r.pastaba, r.galioja_iki, r.vartotojo_id, v.vardas, v.pavarde
           FROM rezervacijos r
           JOIN vartotojai v ON v.vartotojo_id = r.vartotojo_id
          WHERE r.kambario_id = ? AND r.data BETWEEN ? AND ?
            AND LOWER(r.busena) NOT IN ('atsaukta', 'atšaukta', 'cancelled', 'canceled')
          ORDER BY r.data, r.pradzios_laikas"
    );
    $stmt->execute([$roomId, $from, $to]);
    $user = current_user();
    $items = [];
    foreach ($stmt->fetchAll() as $row) {
        $items[] = [
            'id' => (int) $row['rezervacijos_id'],
            'roomId' => (int) $row['kambario_id'],
            'date' => $row['data'],
            'start' => substr((string) $row['pradzios_laikas'], 0, 5),
            'end' => substr((string) $row['pabaigos_laikas'], 0, 5),
            'title' => 'Rezervuota',
            'status' => $row['busena'],
            'note' => $row['pastaba'] ?? '',
            'expiresAt' => $row['galioja_iki'] ?? null,
            'isMine' => $user !== null && (int) $row['vartotojo_id'] === $user['id'],
        ];
    }
    json_response(['ok' => true, 'reservations' => $items]);
}

function route_reservations_create(): never
{
    $user = require_login();
    $body = read_json_body();
    $roomId = filter_var($body['room_id'] ?? null, FILTER_VALIDATE_INT);
    $date = body_string($body, 'date');
    $start = body_string($body, 'start');
    $end = body_string($body, 'end');
    $note = body_string($body, 'note');

    if (!$roomId || !reservation_valid_date($date)) {
        json_error('Pasirinkite tinkamą kambarį ir datą.');
    }
    if (!reservation_valid_time($start) || !reservation_valid_time($end) || $end <= $start) {
        json_error('Patikrinkite rezervacijos pradžios ir pabaigos laiką.');
    }
    if (
    $start < '08:00' ||
    $end > '16:00' ||
    ((int) substr($start, 3, 2) % 15) !== 0 ||
    ((int) substr($end, 3, 2) % 15) !== 0
) {
        json_error('Rezervuoti galima nuo 08:00 iki 16:00, 15 minučių intervalais.');
    }
    if ($date < date('Y-m-d')) {
        json_error('Negalima rezervuoti praėjusios datos.');
    }
    if (mb_strlen($note) > 100) {
        json_error('Pastaba gali būti iki 100 simbolių.');
    }

    $pdo = getDbConnection();
    bookit_expire_pending_reservations($pdo);
    try {
        $pdo->beginTransaction();
        // Lock the room row so two simultaneous requests cannot both pass the overlap check.
        $roomStmt = $pdo->prepare("SELECT kambario_id FROM kambariai WHERE kambario_id = ? AND busena = 'aktyvus' FOR UPDATE");
        $roomStmt->execute([$roomId]);
        if (!$roomStmt->fetchColumn()) {
            $pdo->rollBack();
            json_error('Pasirinktas kambarys nerastas arba neaktyvus.', 404);
        }

        $overlap = $pdo->prepare(
            "SELECT rezervacijos_id FROM rezervacijos
              WHERE kambario_id = ? AND data = ?
                AND LOWER(busena) NOT IN ('atsaukta', 'atšaukta', 'cancelled', 'canceled')
                AND pradzios_laikas < ? AND pabaigos_laikas > ?
              LIMIT 1"
        );
        $overlap->execute([$roomId, $date, $end . ':00', $start . ':00']);
        if ($overlap->fetchColumn()) {
            $pdo->rollBack();
            json_error('Šis kambarys tuo laiku jau rezervuotas. Pasirinkite kitą laiką.', 409);
        }

        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $insert = $pdo->prepare(
            "INSERT INTO rezervacijos (vartotojo_id, kambario_id, data, pradzios_laikas, pabaigos_laikas, busena, sukurimo_data, pastaba, patvirtinimo_zetonas, galioja_iki)
             VALUES (?, ?, ?, ?, ?, 'nepatvirtinta', NOW(), ?, ?, DATE_ADD(NOW(), INTERVAL 5 HOUR))"
        );
        $insert->execute([$user['id'], $roomId, $date, $start . ':00', $end . ':00', $note !== '' ? $note : null, $tokenHash]);
        $id = (int) $pdo->lastInsertId();
        $details = $pdo->prepare('SELECT v.el_pastas, v.vardas, k.pavadinimas AS kambarys, k.kambario_nr, b.pavadinimas AS biblioteka FROM vartotojai v JOIN kambariai k ON k.kambario_id = ? JOIN bibliotekos b ON b.bibliotekos_id = k.bibliotekos_id WHERE v.vartotojo_id = ?');
        $details->execute([$roomId, $user['id']]);
        $recipient = $details->fetch();
        if (!$recipient) throw new RuntimeException('Nepavyko gauti rezervacijos el. pašto duomenų.');
        $confirmUrl = bookit_frontend_url() . '/patvirtinti?zetonas=' . rawurlencode($token);
        $safeName = htmlspecialchars((string)$recipient['vardas'], ENT_QUOTES, 'UTF-8');
        $safeRoom = htmlspecialchars((string)$recipient['kambarys'] . ' ' . (string)$recipient['kambario_nr'], ENT_QUOTES, 'UTF-8');
        $safeDate = htmlspecialchars($date, ENT_QUOTES, 'UTF-8');
        $safeTime = htmlspecialchars($start . '–' . $end, ENT_QUOTES, 'UTF-8');
        $html = '<p>Sveiki, ' . $safeName . '!</p><p>Gavome jūsų BookIT rezervacijos prašymą:</p><p><strong>' . $safeRoom . '</strong><br>' . $safeDate . ', ' . $safeTime . '</p><p>Rezervacija bus laikoma 5 valandas. Patvirtinkite ją paspaudę žemiau:</p><p><a href="' . htmlspecialchars($confirmUrl, ENT_QUOTES, 'UTF-8') . '">Patvirtinti rezervaciją</a></p>';
        bookit_send_email((string)$recipient['el_pastas'], (string)$recipient['vardas'], 'BookIT – patvirtinkite rezervaciją', $html, 'Patvirtinkite BookIT rezervaciją per 5 valandas: ' . $confirmUrl);

        // The user no longer needs notifications for a time they have just booked.
        $clearSubscriptions = $pdo->prepare(
            "DELETE FROM pranesimu_prenumeratos
              WHERE vartotojo_id = ? AND kambario_id = ? AND data = ? AND statusas = 'aktyvi'
                AND pradzios_laikas < ? AND pabaigos_laikas > ?"
        );
        $clearSubscriptions->execute([$user['id'], $roomId, $date, $end . ':00', $start . ':00']);
        $pdo->commit();
        json_response(['ok' => true, 'reservation_id' => $id, 'message' => 'Rezervacijos patvirtinimo nuoroda išsiųsta el. paštu.'], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}

function route_reservations_cancel(): never
{
    $user = require_login();
    $body = read_json_body();
    $id = filter_var($body['reservation_id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) json_error('Nurodykite rezervaciją.');

    $pdo = getDbConnection();
    $slotStmt = $pdo->prepare(
        "SELECT kambario_id, data, pradzios_laikas, pabaigos_laikas,
                (TIMESTAMP(data, pabaigos_laikas) > NOW()) AS dar_nepasibaige
           FROM rezervacijos
          WHERE rezervacijos_id = ? AND vartotojo_id = ?
            AND LOWER(busena) NOT IN ('atsaukta', 'atšaukta', 'cancelled', 'canceled')"
    );
    $slotStmt->execute([$id, $user['id']]);
    $slot = $slotStmt->fetch();
    if (!$slot) json_error('Rezervacija nerasta arba jos atšaukti negalite.', 404);
    if ((int) $slot['dar_nepasibaige'] !== 1) {
        json_error('Pasibaigusios rezervacijos atšaukti nebegalima.', 409);
    }

    // Pakartotinis laiko patikrinimas UPDATE užklausoje apsaugo nuo lenktynės,
    // jei rezervacijos pabaigos laikas praeina tarp SELECT ir UPDATE.
    $stmt = $pdo->prepare(
        "UPDATE rezervacijos
            SET busena = 'atsaukta', patvirtinimo_zetonas = NULL
          WHERE rezervacijos_id = ? AND vartotojo_id = ?
            AND TIMESTAMP(data, pabaigos_laikas) > NOW()
            AND LOWER(busena) NOT IN ('atsaukta', 'atšaukta', 'cancelled', 'canceled')"
    );
    $stmt->execute([$id, $user['id']]);
    if ($stmt->rowCount() !== 1) {
        json_error('Rezervacija jau pasibaigė arba buvo atšaukta.', 409);
    }
    bookit_notify_freed_slot($pdo, (int)$slot['kambario_id'], (string)$slot['data'], (string)$slot['pradzios_laikas'], (string)$slot['pabaigos_laikas']);
    json_response(['ok' => true, 'message' => 'Rezervacija atšaukta.']);
}


/** Pašalina pasibaigusias ir paties vartotojo jau užimtas laukimo prenumeratas. */
function reservation_cleanup_user_subscriptions(PDO $pdo, int $userId): void
{
    $pdo->prepare(
        "DELETE FROM pranesimu_prenumeratos
          WHERE vartotojo_id = ? AND statusas = 'aktyvi'
            AND TIMESTAMP(data, pabaigos_laikas) <= NOW()"
    )->execute([$userId]);

    $pdo->prepare(
        "DELETE p FROM pranesimu_prenumeratos p
          INNER JOIN rezervacijos r ON r.vartotojo_id = p.vartotojo_id
            AND r.kambario_id = p.kambario_id AND r.data = p.data
            AND r.pradzios_laikas < p.pabaigos_laikas
            AND r.pabaigos_laikas > p.pradzios_laikas
         WHERE p.vartotojo_id = ? AND p.statusas = 'aktyvi'
           AND LOWER(r.busena) NOT IN ('atsaukta', 'atšaukta', 'cancelled', 'canceled')"
    )->execute([$userId]);
}

/** Grąžina aktyvias laukimo prenumeratas su kambario ir laiko informacija. */
function reservation_user_subscriptions(PDO $pdo, int $userId): array
{
    reservation_cleanup_user_subscriptions($pdo, $userId);
    $stmt = $pdo->prepare(
        "SELECT p.prenumeratos_id, p.data, p.pradzios_laikas, p.pabaigos_laikas,
                k.pavadinimas AS kambario_pavadinimas, k.kambario_nr
           FROM pranesimu_prenumeratos p
           JOIN kambariai k ON k.kambario_id = p.kambario_id
          WHERE p.vartotojo_id = ? AND p.statusas = 'aktyvi'
            AND TIMESTAMP(p.data, p.pabaigos_laikas) > NOW()
          ORDER BY p.data, p.pradzios_laikas"
    );
    $stmt->execute([$userId]);
    $subscriptions = [];
    foreach ($stmt as $row) {
        $subscriptions[] = [
            'id' => (int) $row['prenumeratos_id'],
            'data' => $row['data'],
            'nuo' => substr((string) $row['pradzios_laikas'], 0, 5),
            'iki' => substr((string) $row['pabaigos_laikas'], 0, 5),
            'kambarys' => [
                'pavadinimas' => $row['kambario_pavadinimas'],
                'nr' => $row['kambario_nr'],
            ],
        ];
    }
    return $subscriptions;
}

/** Atskirai grąžina prisijungusio vartotojo laukimo pranešimų prenumeratas. */
function route_reservations_subscriptions(): never
{
    $user = require_login();
    $subscriptions = reservation_user_subscriptions(getDbConnection(), (int) $user['id']);
    json_response(['ok' => true, 'prenumeratos' => $subscriptions]);
}

/** Prisijungusio vartotojo rezervacijos (praeities ir ateities). */
function route_reservations_mine(): never
{
    $user = require_login();
    $stmt = getDbConnection()->prepare(
        'SELECT r.rezervacijos_id, r.data, r.pradzios_laikas, r.pabaigos_laikas,
                r.pastaba, r.busena, r.sukurimo_data, r.galioja_iki,
                k.pavadinimas AS kambario_pavadinimas, k.kambario_nr,
                b.pavadinimas AS bibliotekos_pavadinimas
           FROM rezervacijos r
           JOIN kambariai k ON k.kambario_id = r.kambario_id
           JOIN bibliotekos b ON b.bibliotekos_id = k.bibliotekos_id
          WHERE r.vartotojo_id = ?
          ORDER BY r.data DESC, r.pradzios_laikas DESC, r.rezervacijos_id DESC'
    );
    $stmt->execute([$user['id']]);

    $reservations = [];
    foreach ($stmt as $row) {
        $reservations[] = [
            'id'              => (int) $row['rezervacijos_id'],
            'data'            => $row['data'],
            'pradzios_laikas' => $row['pradzios_laikas'],
            'pabaigos_laikas' => $row['pabaigos_laikas'],
            'pastaba'         => $row['pastaba'],
            'busena'          => $row['busena'],
            'sukurimo_data'   => $row['sukurimo_data'],
            'galioja_iki'     => $row['galioja_iki'],
            'kambarys'        => $row['kambario_pavadinimas'],
            'kambario_nr'     => $row['kambario_nr'],
            'biblioteka'      => $row['bibliotekos_pavadinimas'],
        ];
    }

    $subscriptions = reservation_user_subscriptions(getDbConnection(), (int) $user['id']);

    json_response([
        'ok' => true,
        // Keep both keys for compatibility: the Lithuanian API key and
        // the English key consumed by MyReservationsPage.jsx.
        'reservations' => $reservations,
        'rezervacijos' => $reservations,
        'prenumeratos' => $subscriptions,
    ]);
}


/** Patvirtina rezervaciją pagal vienkartinį el. paštu gautą žetoną. */
function route_reservations_confirm(): never
{
    $body = read_json_body();
    $token = body_string($body, 'zetonas');
    if (!preg_match('/^[a-f0-9]{64}$/', $token)) json_error('Neteisingas patvirtinimo kodas.');
    $pdo = getDbConnection();
    bookit_expire_pending_reservations($pdo);
    $stmt = $pdo->prepare("SELECT r.rezervacijos_id, r.kambario_id, r.data, r.pradzios_laikas, r.pabaigos_laikas, r.busena, k.pavadinimas AS kambarys, k.kambario_nr FROM rezervacijos r JOIN kambariai k ON k.kambario_id = r.kambario_id WHERE r.patvirtinimo_zetonas = ? LIMIT 1");
    $stmt->execute([hash('sha256', $token)]);
    $row = $stmt->fetch();
    if (!$row) json_error('Patvirtinimo nuoroda neteisinga arba jau panaudota.', 404);
    if ($row['busena'] === 'rezervuota') json_response(['ok' => true, 'jau_patvirtinta' => true, 'kambarys' => $row['kambarys'] . ' ' . $row['kambario_nr'], 'data' => $row['data'], 'nuo' => substr($row['pradzios_laikas'],0,5), 'iki' => substr($row['pabaigos_laikas'],0,5)]);
    if ($row['busena'] !== 'nepatvirtinta') json_error('Šios rezervacijos patvirtinti nebegalima.');
    $update = $pdo->prepare("UPDATE rezervacijos SET busena = 'rezervuota', galioja_iki = NULL WHERE rezervacijos_id = ? AND busena = 'nepatvirtinta' AND galioja_iki >= NOW()");
    $update->execute([(int)$row['rezervacijos_id']]);
    if ($update->rowCount() !== 1) json_error('Patvirtinimo laikas baigėsi. Sukurkite naują rezervaciją.', 410);
    json_response(['ok' => true, 'jau_patvirtinta' => false, 'kambarys' => $row['kambarys'] . ' ' . $row['kambario_nr'], 'data' => $row['data'], 'nuo' => substr($row['pradzios_laikas'],0,5), 'iki' => substr($row['pabaigos_laikas'],0,5)]);
}

/** Užregistruoja el. pašto prenumeratą konkrečiam kambario laiko intervalui. */
function route_reservations_subscribe(): never
{
    $user = require_login();
    $body = read_json_body();
    $roomId = filter_var($body['room_id'] ?? null, FILTER_VALIDATE_INT);
    $date = body_string($body, 'date');
    $start = body_string($body, 'start');
    $end = body_string($body, 'end');
    if (!$roomId || !reservation_valid_date($date) || !reservation_valid_time($start) || !reservation_valid_time($end) || $end <= $start) json_error('Patikrinkite pasirinktą kambarį, datą ir laiką.');
    $pdo = getDbConnection();
    $room = $pdo->prepare('SELECT 1 FROM kambariai WHERE kambario_id = ? AND busena = \'aktyvus\'');
    $room->execute([$roomId]);
    if (!$room->fetchColumn()) json_error('Pasirinktas kambarys nerastas arba neaktyvus.', 404);
    $check = $pdo->prepare("SELECT 1 FROM pranesimu_prenumeratos WHERE vartotojo_id = ? AND kambario_id = ? AND data = ? AND pradzios_laikas = ? AND pabaigos_laikas = ? AND statusas = 'aktyvi'");
    $check->execute([$user['id'], $roomId, $date, $start . ':00', $end . ':00']);
    if (!$check->fetchColumn()) {
        $insert = $pdo->prepare("INSERT INTO pranesimu_prenumeratos (vartotojo_id, kambario_id, data, pradzios_laikas, pabaigos_laikas, statusas) VALUES (?, ?, ?, ?, ?, 'aktyvi')");
        $insert->execute([$user['id'], $roomId, $date, $start . ':00', $end . ':00']);
    }
    json_response(['ok' => true, 'message' => 'Pranešime el. paštu, jei šis laikas atsilaisvins.'], 201);
}


/** Pašalina prisijungusio vartotojo laukimo pranešimo prenumeratą. */
function route_reservations_unsubscribe(): never
{
    $user = require_login();
    $body = read_json_body();
    $id = filter_var($body['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) json_error('Nurodykite pranešimo prenumeratą.');

    $stmt = getDbConnection()->prepare(
        "DELETE FROM pranesimu_prenumeratos WHERE prenumeratos_id = ? AND vartotojo_id = ? AND statusas = 'aktyvi'"
    );
    $stmt->execute([$id, $user['id']]);
    if ($stmt->rowCount() !== 1) json_error('Pranešimo prenumerata nerasta arba jau pašalinta.', 404);

    json_response(['ok' => true, 'message' => 'Pranešimo prenumerata pašalinta.']);
}
