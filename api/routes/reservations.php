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
                r.busena, r.pastaba, r.vartotojo_id, v.vardas, v.pavarde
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
    if ($start < '08:00' || $end > '16:00' || (substr($start, 3, 2) % 15) !== 0 || (substr($end, 3, 2) % 15) !== 0) {
        json_error('Rezervuoti galima nuo 08:00 iki 16:00, 15 minučių intervalais.');
    }
    if ($date < date('Y-m-d')) {
        json_error('Negalima rezervuoti praėjusios datos.');
    }
    if (mb_strlen($note) > 100) {
        json_error('Pastaba gali būti iki 100 simbolių.');
    }

    $pdo = getDbConnection();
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

        // Existing schema has no note column; keep the form note out of the DB until schema is extended.
        $insert = $pdo->prepare(
            "INSERT INTO rezervacijos (vartotojo_id, kambario_id, data, pradzios_laikas, pabaigos_laikas, busena, sukurimo_data, pastaba)
             VALUES (?, ?, ?, ?, ?, 'patvirtinta', NOW(), ?)"
        );
        $insert->execute([$user['id'], $roomId, $date, $start . ':00', $end . ':00', $note !== '' ? $note : null]);
        $id = (int) $pdo->lastInsertId();
        $pdo->commit();
        json_response(['ok' => true, 'reservation_id' => $id, 'message' => 'Rezervacija sėkmingai sukurta.'], 201);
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

    $stmt = getDbConnection()->prepare(
        "UPDATE rezervacijos SET busena = 'atsaukta'
          WHERE rezervacijos_id = ? AND vartotojo_id = ?
            AND LOWER(busena) NOT IN ('atsaukta', 'atšaukta', 'cancelled', 'canceled')"
    );
    $stmt->execute([$id, $user['id']]);
    if ($stmt->rowCount() !== 1) {
        json_error('Rezervacija nerasta arba jos atšaukti negalite.', 404);
    }
    json_response(['ok' => true, 'message' => 'Rezervacija atšaukta.']);
}


/** Prisijungusio vartotojo rezervacijos (praeities ir ateities). */
function route_reservations_mine(): never
{
    $user = require_login();
    $stmt = getDbConnection()->prepare(
        'SELECT r.rezervacijos_id, r.data, r.pradzios_laikas, r.pabaigos_laikas,
                r.pastaba, r.busena, r.sukurimo_data,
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
            'kambarys'        => $row['kambario_pavadinimas'],
            'kambario_nr'     => $row['kambario_nr'],
            'biblioteka'      => $row['bibliotekos_pavadinimas'],
        ];
    }

    json_response(['ok' => true, 'rezervacijos' => $reservations]);
}
